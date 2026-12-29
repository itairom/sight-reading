import { audio } from '../audio/engine';
import type { Lesson } from '../game/curriculum';
import { dayKey } from '../game/state';
import { generate } from '../music/generate';
import { hash } from '../music/rng';
import { type Score } from '../music/score';
import { input } from '../input/hub';
import { Aborted, h } from './dom';
import { toast } from './fx';
import { award, type Outcome, results } from './results';
import { Session } from './session';
import { runStep, songFor, sprint, tempoRun, waitSong } from './steps';
import { say, store } from './store';

/** Full-screen layer above the tabs. main.ts provides it. */
export const layer = { show: (_el: HTMLElement) => {}, hide: () => {} };
const colorsOf = (i: number) => { const w = store.inst.worlds[i]!; return { bg: w.bg, ink: w.ink, acc: w.acc }; };
export const currentWorld = () => store.next()?.world ?? store.inst.worlds.length - 1;
const levels = () => store.inst.levels;

async function run(colors: Outcome['colors'], body: (s: Session) => Promise<void>, extra?: Node): Promise<boolean> {
  audio.unlock();
  const s = new Session(colors, () => { layer.hide(); }, extra);
  layer.show(s.el);
  try {
    if (store.input === 'mic' && await input.startMic() !== 'on') toast('אין גישה למיקרופון. אפשר לנגן על המסך');
    if (s.signal.aborted) return false;
    await body(s); return true;
  }
  catch (e) { if (!(e instanceof Aborted)) { layer.hide(); throw e; } return false; }
  finally { s.close(); }
}
const show = (o: Outcome, gain: ReturnType<typeof award>) => layer.show(results(o, gain));
const starsFor = (a: number) => (a >= 0.95 ? 3 : a >= 0.8 ? 2 : 1);

/** The step to continue from, if this lesson was left in the middle during the last two weeks. */
export function resumeOf(l: Lesson) {
  const r = store.s.resume;
  return r?.id === l.id && r.step > 0 && r.step < l.steps.length && Date.now() - r.at < 14 * 864e5 ? r : null;
}
export async function playLesson(l: Lesson, exam = false, restart = false) {
  const colors = colorsOf(l.world), { lessons: LESSONS, worlds: WORLDS } = store.inst;
  // a lesson played ahead of the path is a visit: it keeps its stars but moves neither the path nor the bookmark
  const here = store.next(), was = store.s.lessons[l.id];
  const early = !exam && !!here && LESSONS.indexOf(l) > LESSONS.indexOf(here) && (!was || !!was.early);
  await run(colors, async s => {
    s.labels = (store.id === 'piano' ? l.world === 0 && l.index < 3 : l.guide || l.world === 0) ? 'all' : 'c';
    const steps = exam ? l.steps.filter(x => (x.t === 'song' && x.mode === 'tempo' && !x.hands) || (x.t === 'play' && x.mode === 'tempo')).slice(-1) : l.steps;
    const t = s.tally, back = exam || restart || early ? null : resumeOf(l);
    if (back) { Object.assign(t, { hits: back.hits, total: back.total, maxCombo: back.maxCombo, ms: [...back.ms] }); toast('ממשיכים מהמקום שעצרתם'); }
    for (const [i, st] of steps.entries()) {
      if (back && i < back.step) continue;
      s.progress(i / steps.length);
      await runStep(s, st, f => s.progress((i + f) / steps.length));
      s.progress((i + 1) / steps.length);
      if (!exam && !early && i + 1 < steps.length) { store.s.resume = { id: l.id, step: i + 1, hits: t.hits, total: t.total, maxCombo: t.maxCombo, ms: t.ms.map(Math.round), at: Date.now() }; s.bank(); }
    }
    const acc = t.total ? Math.min(1, t.hits / t.total) : 1, pass = exam ? acc >= 0.75 : acc >= (l.boss ? 0.55 : 0.4);
    const { ms, maxCombo } = t;
    if (!exam && !early) store.s.resume = { id: '', step: 0, hits: 0, total: 0, maxCombo: 0, ms: [], at: Date.now() };
    s.close();
    if (exam) {
      if (pass) store.s.open[l.world + 1] ??= Date.now();
      const g = award(pass ? 25 : 3), next = LESSONS[LESSONS.indexOf(l) + 1];
      return show({ colors, title: pass ? `פרק ${l.world + 2} פתוח` : 'עוד קצת', sub: pass ? 'קפצתם ישר לשם. הפרקים הקודמים נשארים פתוחים לתרגול.' : 'צריך 75% כדי לקפוץ. אפשר לנסות שוב, או להתחיל מהמסלול.', big: `${Math.round(acc * 100)}%`, xp: pass ? 25 : 3, pass, primary: pass && next ? { label: 'לשיעור הראשון', run: () => void playLesson(next) } : { label: 'לנסות שוב', run: () => void playLesson(l, true) }, secondary: { label: 'למסלול', run: layer.hide } }, g);
    }
    const stars = pass ? starsFor(acc) : 0, old = store.s.lessons[l.id];
    const xp = pass ? Math.round((10 + stars * 4 + Math.min(10, Math.floor(maxCombo / 5)) + (l.boss ? 12 : 0)) * (old && old.stars >= stars ? 0.6 : 1)) : 4;
    const d = store.today();
    if (pass) {
      store.s.lessons[l.id] = { stars: Math.max(stars, old?.stars ?? 0), best: Math.max(acc, old?.best ?? 0), n: (old?.n ?? 0) + 1, at: Date.now(), ...(early ? { early: true } : {}) };
      d.lessons++; if (acc >= 0.999 && t.total >= 8) d.perfect++;
      if (l.song) bestSong(l.song, acc);
    }
    const g = award(xp), next = store.next();
    const end = l.boss && !old && pass;
    show({
      colors, stars, accuracy: acc, xp, combo: maxCombo, ms, pass,
      title: !pass ? 'כמעט' : end ? (l.world === WORLDS.length - 1 ? 'סיימתם את המסלול' : `פרק ${l.world + 1} מאחוריכם`) : say(l.title),
      sub: !pass ? l.song ? 'השיר הזה צריך עוד סיבוב. אפשר להאט אותו לפני שמתחילים.' : 'עוד סיבוב אחד וזה יתחיל לשבת. בקטעים בקצב אפשר להאט לפני שמתחילים.' : end ? (l.world === WORLDS.length - 1 ? 'מכאן קוראים כל יום משהו חדש.' : `הבא בתור: ${say(WORLDS[l.world + 1]!.title)}`) : stars === 3 ? 'שלושה כוכבים. אין מה להוסיף.' : stars === 2 ? 'עוד קצת דיוק ויש שלושה כוכבים.' : 'עבר. שווה לחזור אליו מחר.',
      primary: !pass ? { label: 'לנסות שוב', run: () => void playLesson(l) } : next ? { label: `${early ? 'חזרה אל' : 'הבא'}: ${say(next.title)}`, run: () => void playLesson(next) } : { label: 'לתרגול', run: layer.hide },
      secondary: pass && stars < 3 ? { label: 'שוב, לשלושה כוכבים', run: () => void playLesson(l) } : { label: 'למסלול', run: layer.hide },
    }, g);
  });
}

function bestSong(id: string, acc: number) { const o = store.s.songs[id]; if (!o || acc > o.best) store.s.songs[id] = { best: acc, at: Date.now() }; }

/** The lesson of the current instrument that teaches a song. */
export const songLesson = (id: string) => store.inst.lessons.find(l => l.song === id)!;
export async function playSong(id: string, mode: 'wait' | 'tempo', hands: 'r' | 'l' | 'both') {
  const l = songLesson(id), colors = colorsOf(l.world), oct = l.steps.flatMap(x => (x.t === 'song' ? [x.oct] : []))[0];
  await run(colors, async s => {
    const score = songFor(id, oct);
    let acc: number;
    if (mode === 'wait') { await waitSong(s, score, hands); acc = s.tally.total ? s.tally.hits / s.tally.total : 1; }
    else acc = (await tempoRun(s, score, { hands, onProgress: f => s.progress(f) })).accuracy;
    const { ms, maxCombo } = s.tally;
    s.close();
    if (mode === 'tempo' && hands === 'both') bestSong(id, acc);
    const xp = Math.round((mode === 'tempo' ? 12 : 7) * Math.max(0.3, acc)), g = award(xp);
    show({ colors, title: score.title!, sub: score.by ?? '', stars: starsFor(acc), accuracy: acc, xp, combo: maxCombo, ms, primary: { label: 'שוב', run: () => void playSong(id, mode, hands) }, secondary: { label: 'סיום', run: layer.hide } }, g);
  });
}

// ---- the endless ladder
/** Highest reading level the lessons have prepared the player for. */
export const levelCap = () => currentWorld() + 1;
export const readingLevel = () => Math.max(1, Math.min(levels().length, levelCap(), Math.floor(store.s.reading.rating)));
function rate(acc: number, level: number) {
  const r = store.s.reading, by = acc >= 0.92 ? 0.34 : acc >= 0.82 ? 0.2 : acc >= 0.7 ? 0.06 : acc >= 0.5 ? -0.08 : -0.2;
  const next = Math.max(1, Math.min(levels().length + 0.99, Math.max(level, Math.min(r.rating, level + 0.99)) + by));
  store.s.reading = { rating: Math.round(next * 100) / 100, at: Date.now(), hist: [...r.hist, [Date.now(), Math.round(next * 100) / 100] as [number, number]].slice(-200) };
  return by;
}

export async function playEndless() {
  await run(colorsOf(readingLevel() - 1), async s => {
    for (;;) {
      const lv = readingLevel(), { name, spec } = levels()[lv - 1]!, before = store.s.reading.rating;
      s.clear();
      const score = generate(spec, Math.floor(Math.random() * 1e9));
      const st = await tempoRun(s, score, { single: true, title: h('span', {}, h('b', {}, `רמה ${lv}`), ` ${score.title}`), onProgress: f => s.progress(f) });
      rate(st.accuracy, lv);
      const xp = Math.round((4 + lv) * Math.max(0.2, st.accuracy)); store.today().xp += xp;
      const got = store.claimBadges(); store.save();
      const now = readingLevel(), up = now > lv, capped = store.s.reading.rating >= levelCap() + 1 && levelCap() < levels().length;
      s.clear(); s.progress(0);
      const part = (store.s.reading.rating % 1) * 100;
      s.stage.append(h('div', { class: 'ladder' },
        h('div', { class: 'big' }, String(now)), h('h2', {}, up ? `עליתם לרמה ${now}: ${levels()[now - 1]!.name}` : name),
        h('div', { class: 'meter' }, h('i', { style: { width: `${Math.min(100, part)}%` } })),
        h('p', { class: 'soft' }, capped ? `פרק ${levelCap() + 1} במסלול יפתח את רמה ${levelCap() + 1}` : store.s.reading.rating > before ? 'הסולם מתקדם' : store.s.reading.rating < before ? 'ירדנו מעט. הבא יהיה נוח יותר' : 'נשארנו באותו מקום'),
        h('p', {}, h('b', {}, `+${xp} נקודות`), got.length ? ` · הישג: ${got.map(b => b.name).join(', ')}` : '')));
      if (up) audio.sfx('win');
      await s.go('הקטע הבא', s.foot, h('button', { class: 'ghost-b', onclick: () => s.quit() }, 'מספיק להיום'));
    }
  });
}

export function dailyScore(): Score {
  const day = dayKey();
  return generate(levels()[readingLevel() - 1]!.spec, hash(`daily ${day}${store.id === 'piano' ? '' : ` ${store.id}`}`));
}
export async function playDaily() {
  const day = dayKey(), w = currentWorld(), colors = colorsOf(w);
  await run(colors, async s => {
    const score = dailyScore();
    const st = await tempoRun(s, score, { single: true, title: h('span', {}, h('b', {}, 'יצירת היום'), ` ${score.title}`), onProgress: f => s.progress(f) }), maxCombo = s.tally.maxCombo;
    s.close();
    store.s.dailies[day] ??= { score: st.accuracy, at: Date.now() }; store.today().daily = 1;
    rate(st.accuracy, readingLevel());
    const xp = Math.round(10 + 20 * st.accuracy), g = award(xp);
    show({ colors, big: `${Math.round(st.accuracy * 100)}%`, title: score.title!, sub: 'קריאה ראשונה יש רק פעם אחת. מחר תחכה יצירה חדשה.', xp, combo: maxCombo, primary: { label: 'סיום', run: layer.hide }, secondary: { label: 'לסולם האינסופי', run: () => void playEndless() } }, g);
  });
}

export async function playSprint() {
  const colors = { bg: '#ffc914', ink: '#17130a', acc: '#e4005c' }, clock = h('div', { class: 'clock' }, '60');
  await run(colors, async s => {
    s.labels = currentWorld() === 0 ? 'all' : 'c';
    const n = await sprint(s, store.known(), clock), { maxCombo, ms } = s.tally, old = store.s.rush.best, record = n > old;
    s.close();
    const d = store.today(); d.rush = Math.max(d.rush, n);
    if (record) store.s.rush = { best: n, at: Date.now() };
    const xp = Math.min(30, Math.round(n * 0.6) + (record && old ? 5 : 0)), g = award(xp);
    show({ colors, big: String(n), bigLabel: 'תווים', title: record ? 'שיא חדש' : 'נגמר הזמן', sub: record ? (old ? `השיא הקודם היה ${old}.` : 'זה השיא הראשון שלכם. עכשיו יש מה לשבור.') : old - n <= 4 ? `חסרו ${old - n + 1} כדי לשבור את השיא.` : `השיא שלכם: ${old}`, stars: record ? 3 : undefined, xp, combo: maxCombo, ms, primary: { label: 'עוד ספרינט', run: () => void playSprint() }, secondary: { label: 'סיום', run: layer.hide } }, g);
  }, clock);
}

/** The notes that need work most, by accuracy, speed and how long ago they were seen. */
export function weakest(n = 8): string[] {
  return store.known().map(k => ({ k, w: store.need(k) })).sort((a, b) => b.w - a.w).slice(0, n).map(x => x.k);
}
export async function playWeak() {
  const w = weakest(), colors = colorsOf(currentWorld());
  await run(colors, async s => {
    s.labels = 'none';
    const pool = (c: string) => w.filter(k => k.startsWith(c)).map(k => k.slice(2)).join(' ') || undefined;
    await runStep(s, { t: 'read', r: pool('G'), l: pool('F'), n: 24 }, f => s.progress(f));
    const { hits, total, ms, maxCombo } = s.tally, acc = total ? hits / total : 1;
    s.close();
    const xp = Math.round(6 + acc * 8), g = award(xp);
    show({ colors, title: 'התווים העקשנים', sub: 'מה שהיה איטי יחזור בקרוב. מה שזרם יחזור בעוד כמה ימים.', stars: starsFor(acc), accuracy: acc, xp, combo: maxCombo, ms, primary: { label: 'עוד סיבוב', run: () => void playWeak() }, secondary: { label: 'סיום', run: layer.hide } }, g);
  });
}
