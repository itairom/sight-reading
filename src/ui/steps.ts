import { audio, buzz } from '../audio/engine';
import type { Fig, Step } from '../game/curriculum';
import { input, type Press } from '../input/hub';
import { generate, generateRhythm } from '../music/generate';
import { TempoJudge, type TempoStats, WaitMatcher, windowFor } from '../music/judge';
import { keyName, letterName, letterOf, midiOf, mod, type Pitch, parsePitch, pitchId, pitchName, pitches } from '../music/pitch';
import { pick, shuffle, weighted } from '../music/rng';
import { beatTicks, type Ev, isCompound, measureTicks, type Onset, onsetsOf, parseLine, rangeOf, type Score, secPerTick, type TNote, totalTicks } from '../music/score';
import { songScore } from '../music/songs';
import { defer, fill, h, sleep } from './dom';
import { icon } from './icons';
import { type Board, makeBoard } from './boards';
import { valvesOf, valveText } from '../music/instrument';
import { Keyboard } from './keyboard';
import type { Session } from './session';
import { Sheet } from './sheet';
import { say, store } from './store';

const names = () => store.s.settings.names;
/** A convenience for short piano keyboards. On the other instruments the octave is part of the note. */
const anyOctave = () => store.id === 'piano' && store.s.settings.octaveFree;
/** Guitar and trumpet play one line: they get the tune alone, moved to where it lies well. */
export const songFor = (id: string, oct?: number) => songScore(id, { mono: store.id !== 'piano', oct });
const rnd = Math.random;
const written = (s: Score) => onsetsOf(s).flatMap(o => o.notes.map(n => n.pitch));
const seed = () => Math.floor(rnd() * 1e9);
const chordOf = (s: string) => s.split('+').map(parsePitch);
const skillKey = (n: TNote) => `${n.clef}:${pitchId(n.pitch)}`;

/** A row of notes with no rhythm: each entry is one moment, on either staff. */
function row(items: { r?: Pitch[]; l?: Pitch[] }[], fifths = 0, both = false): Score {
  const r: Ev[] = [], l: Ev[] = [];
  for (const i of items) { r.push({ p: i.r ?? [], d: 24 }); l.push({ p: i.l ?? [], d: 24 }); }
  const hasR = items.some(i => i.r), hasL = items.some(i => i.l);
  return { fifths, time: [items.length, 4], bpm: 60, staves: both || (hasR && hasL) ? 'both' : hasR ? 'r' : 'l', clefs: { r: 'G', l: 'F' }, m: [{ r, l }] };
}
function rowFromPools(r?: string, l?: string) {
  return [...(r?.trim().split(/\s+/) ?? []).map(x => ({ r: chordOf(x) })), ...(l?.trim().split(/\s+/) ?? []).map(x => ({ l: chordOf(x) }))] as { r?: Pitch[]; l?: Pitch[] }[];
}
const span = (ps: Pitch[]): [number, number] => { const m = ps.map(midiOf); return [Math.min(...m), Math.max(...m)]; };
function poolRanges(items: { r?: Pitch[]; l?: Pitch[] }[]) {
  const r = items.flatMap(i => i.r ?? []), l = items.flatMap(i => i.l ?? []);
  return [l, r].filter(x => x.length).map(span);
}

function playScore(s: Score, bpm = s.bpm) {
  if (!audio.ctx) return 0;
  const k = secPerTick(s, bpm), t0 = audio.ctx.currentTime + 0.08;
  for (const o of onsetsOf(s)) for (const n of o.notes) audio.play(n.midi, { when: t0 + o.tick * k, dur: n.dur * k * 0.95, vel: 0.6 });
  return totalTicks(s) * k;
}

/** Draw a lesson figure and return how to play it. */
function figure(f: Fig, host: HTMLElement): { play: () => void; stop: () => void } {
  if (f.k === 'keys') {
    const m = pitches(f.mark).map(midiOf), kb = new Keyboard({ ranges: [[midiOf(parsePitch(f.lo)), midiOf(parsePitch(f.hi))]], labels: 'none', names: names() });
    kb.mark(m, x => pitchName(pitches(f.mark).find(p => midiOf(p) === x)!, names()));
    host.append(h('div', { class: 'fig-keys' }, kb.el));
    return { play: () => m.forEach((x, i) => audio.play(x, { when: audio.now() + 0.05 + i * 0.45, dur: 0.8 })), stop: () => kb.destroy() };
  }
  const score: Score = f.k === 'notes' ? row(rowFromPools(f.r, f.l), f.keys ?? 0)
    : f.k === 'rhythm' ? { fifths: 0, time: f.time ?? [4, 4], bpm: f.time?.[1] === 8 ? 52 : 76, staves: 'x', clefs: { r: 'G', l: 'F' }, m: parseLine(f.line).map(r => ({ r, l: [] })) }
    : (() => { const r = f.r ? parseLine(f.r) : null, l = f.l ? parseLine(f.l) : null, bars = (r ?? l)!; return { fifths: f.fifths ?? 0, time: f.time ?? (f.noTime ? [bars[0]!.reduce((a, e) => a + e.d, 0) / 24, 4] : [4, 4]), bpm: 80, staves: r && l ? 'both' : r ? 'r' : 'l', clefs: { r: 'G', l: 'F' }, m: bars.map((_, i) => ({ r: r?.[i] ?? [], l: l?.[i] ?? [] })) } as Score; })();
  const plain = f.k === 'notes' || (f.k === 'score' && f.noTime);
  const sheet = new Sheet(score, { big: true, fit: true, noTime: plain, labels: f.k === 'notes' && f.labels ? names() : undefined });
  sheet.el.classList.add('fig');
  host.append(sheet.el);
  let kb: Board | null = null;
  if (f.k === 'notes' && f.keyboard) {
    const items = rowFromPools(f.r, f.l), ps = items.flatMap(i => [...(i.r ?? []), ...(i.l ?? [])]);
    kb = makeBoard(store.id, { ranges: poolRanges(items), labels: 'none', names: names(), figure: true, notes: ps });
    kb.mark(ps.map(midiOf), m => pitchName(ps.find(p => midiOf(p) === m)!, names()));
    host.append(h('div', { class: 'fig-keys' }, kb.el));
  }
  return {
    play: () => {
      if (f.k === 'rhythm') { const k = secPerTick(score), t0 = audio.now() + 0.08, b = beatTicks(score.time); for (let t = 0; t < totalTicks(score); t += b) audio.click(t0 + t * k, t % measureTicks(score.time) === 0); for (const o of onsetsOf(score)) audio.play(67, { when: t0 + o.tick * k, dur: o.notes[0]!.dur * k * 0.9 }); }
      else playScore(score, plain ? 88 : score.bpm);
    },
    stop: () => { sheet.destroy(); kb?.destroy(); },
  };
}

// ---------------------------------------------------------------- waiting for the player

/** Walk through moments one by one; the music waits. */
async function waitRun(s: Session, sheet: Sheet, onsets: Onset[], o: { blind?: boolean; onStep?: (i: number) => void } = {}) {
  const m = new WaitMatcher(onsets, anyOctave()), d = defer<void>(s.signal);
  let since = performance.now(), slips = 0;
  const poly = onsets.some(x => x.notes.length > 1) || sheet.score.staves === 'both';
  const listen = () => { const c = m.current; if (c) input.expect(m.remaining().map(n => n.midi), poly); };
  const place = () => { if (!o.blind) { sheet.cursor(m.current ?? null); s.keyboard?.target?.(m.remaining().map(n => n.midi)); } listen(); };
  const off = input.on((p: Press) => {
    const cur = m.current;
    if (!cur) return;
    const r = m.press(p.midi);
    if (r.kind === 'dup') return;
    if (r.kind === 'wrong') {
      slips++;
      s.keyboard?.flash(p.midi, 'bad'); sheet.ghost(p.midi, cur);
      if (slips === 1) { s.hit(false, { key: skillKey(m.remaining()[0]!) }); for (const n of m.remaining()) sheet.mark(n.id, 'late'); }
      else { audio.sfx('bad'); buzz(30); }
      if (slips >= 2) { s.keyboard?.hint(m.remaining().map(n => n.midi)); s.say(h('span', { class: 'soft' }, `זה ${m.remaining().map(n => pitchName(n.pitch, names())).join(' ו')}`)); if (o.blind) sheet.show(); }
      return;
    }
    sheet.mark(r.note.id, 'ok'); s.keyboard?.flash(r.note.midi, 'ok');
    if (r.kind === 'advance') {
      const ms = performance.now() - since;
      if (!slips) for (const n of r.onset.notes) s.hit(true, { key: skillKey(n), ms: ms / Math.sqrt(r.onset.notes.length) });
      if (slips >= 2) { s.keyboard?.hint([]); fill(s.prompt); }
      slips = 0; since = performance.now();
      o.onStep?.(m.i);
      if (m.done) { off(); sheet.cursor(null); d.ok(); return; }
      place();
    } else listen();
  });
  s.signal.addEventListener('abort', off, { once: true });
  audio.silent = s.micOn && !store.s.settings.headphones;
  place();
  await d.p;
  audio.silent = false;
}

// ---------------------------------------------------------------- keeping the beat

export interface TempoOpts { bpm?: number; hands?: 'r' | 'l' | 'both'; hide?: boolean; anyKey?: boolean; restart?: boolean; onProgress?: (f: number) => void }

/** One run through the score. Null when the player asked to take it from the top. */
async function tempoOnce(s: Session, sheet: Sheet, bpm: number, o: TempoOpts): Promise<TempoStats | null> {
  const score = sheet.score, hands = o.hands ?? 'both', spt = secPerTick(score, bpm), beat = beatTicks(score.time), len = measureTicks(score.time);
  const mine = onsetsOf(score, hands), perBar = len / beat, countBeats = perBar < 3 ? perBar * 2 : perBar;
  audio.unlock();
  audio.silent = s.micOn && !store.s.settings.headphones;
  await sleep(60, s.signal);
  const real = audio.ctx?.state === 'running', clock = () => (real ? audio.heard() : performance.now() / 1000);
  const t0 = (real ? audio.now() : clock()) + 0.25, start = t0 + countBeats * beat * spt, end = start + totalTicks(score) * spt;
  // everything audible is scheduled up front on the audio clock, so it cannot drift
  if (real) {
    for (let i = 0; i < countBeats; i++) audio.click(t0 + i * beat * spt, i % perBar === 0);
    const comp = isCompound(score.time);
    for (let t = 0; t < totalTicks(score); t += comp ? 12 : beat) {
      const at = start + t * spt, inBar = t % len, b = inBar / beat;
      if (comp) { audio.drum(at, inBar === 0 ? 'kick' : inBar % 36 === 0 ? 'rim' : 'hat'); continue; }
      audio.drum(at, 'hat');
      if (inBar === 0 || (perBar === 4 && b === 2)) audio.drum(at, 'kick');
      else if (perBar === 4 && b % 2) audio.drum(at, 'rim');
    }
    if (hands !== 'both') for (const on of onsetsOf(score, hands === 'r' ? 'l' : 'r')) for (const n of on.notes) audio.play(n.midi, { when: start + on.tick * spt, dur: n.dur * spt * 0.95, vel: 0.36 });
    if (score.staves !== 'both' && score.chords) score.chords.forEach((c, i) => c.forEach(m => audio.play(m - (score.staves === 'l' ? -12 : 0) + (input.transpose % 12), { when: start + i * len * spt, dur: len * spt * 0.92, vel: 0.17, voice: 'epiano' })));
  }
  const judge = new TempoJudge(mine, t => start + t * spt, windowFor(beat * spt), { octaveFree: anyOctave(), anyKey: o.anyKey });
  // a mic instrument whose mic is off is being tapped, and a finger has its own delay
  const via = o.anyKey && store.input === 'mic' && input.mic !== 'on' ? 'touch' : store.input, src = store.id === 'piano' ? via : `${store.id}:${via}`, lag = store.s.lag[src] ?? (via === 'mic' ? 0.04 : 0), poly = score.staves === 'both' || mine.some(x => x.notes.length > 1);
  const count = h('div', { class: 'count' }); s.stage.append(count);
  const d = defer<boolean>(s.signal); // true: from the top
  const redo = o.restart ? h('button', { class: 'restart', onclick: () => d.ok(true) }, 'מההתחלה') : null;
  if (redo) s.prompt.append(redo);
  let again = false, raf = 0, timer = 0, shown = -1, bar = -1, aimed = -1;
  const off = input.on(p => {
    const t = p.t === undefined || !real ? clock() : p.t;
    if (t < start - judge.window) return;
    const r = judge.press(p.midi, t - lag);
    if (r.kind === 'hit') { sheet.mark(r.note.id, Math.abs(r.dt) < judge.window * 0.5 ? 'ok' : 'loose'); s.keyboard?.flash(p.midi, 'ok'); s.combo++; s.hitTempo(true, skillKey(r.note), o.anyKey); }
    else { s.keyboard?.flash(p.midi, 'bad'); s.hitTempo(false); }
  });
  const frame = () => {
    const now = clock(), tick = (now - start) / spt, b = Math.floor((now - t0) / (beat * spt));
    if (now < start) { if (b !== shown && b >= 0 && b < countBeats) { shown = b; fill(count, h('b', {}, String((b % perBar) + 1))); } sheet.playhead(0); }
    else { if (count.isConnected) count.remove(); sheet.playhead(Math.min(tick, totalTicks(score) - 0.01)); }
    s.beat(now >= t0 ? (((now - t0) / (beat * spt)) % 1) : 1, now >= t0 ? mod(Math.floor((now - t0) / (beat * spt)), perBar) : 0);
    for (const n of judge.sweep(now - lag)) { sheet.mark(n.id, 'miss'); if (!o.anyKey) store.skill(skillKey(n), false, 4000); s.combo = 0; s.hitTempo(false, undefined, true); }
    if (o.hide && now >= start) { const m = Math.floor(tick / len); if (m !== bar && m < score.m.length) { bar = m; sheet.hide(m); } }
    const next = mine.find(x => start + x.tick * spt + judge.window > now);
    if (next && next.tick !== aimed && !o.anyKey) { aimed = next.tick; s.keyboard?.target?.(next.notes.map(n => n.midi)); }
    if (input.tracker) { const w = judge.window; input.expect(o.anyKey ? [] : mine.filter(x => Math.abs(start + x.tick * spt - now) < w * 1.3).flatMap(x => x.notes.map(n => n.midi)), poly); }
    o.onProgress?.(Math.max(0, Math.min(1, (now - start) / (end - start))));
    if (now > end + judge.window * 0.6) { d.ok(false); return; }
  };
  const loop = () => { frame(); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  timer = window.setInterval(frame, 50); // keeps judging when the page gets no animation frames
  const away = () => { if (document.hidden) s.quit(); };
  document.addEventListener('visibilitychange', away);
  try { again = await d.p; } finally {
    redo?.remove();
    cancelAnimationFrame(raf); clearInterval(timer); off(); count.remove(); s.beat(1, 0); document.removeEventListener('visibilitychange', away);
    sheet.playhead(null); audio.silent = false; if (again || s.signal.aborted) audio.hush();
  }
  if (again) { s.combo = 0; return null; }
  const st = judge.stats();
  // learn this player's and this device's constant delay, gently
  if (st.hits >= 6) store.s.lag[src] = Math.max(-0.03, Math.min(0.25, lag + st.lag * 0.35));
  return st;
}

const praise = (a: number) => (a >= 0.97 ? 'מושלם' : a >= 0.88 ? 'יפה מאוד' : a >= 0.7 ? 'טוב, זה מתחיל לזרום' : a >= 0.45 ? 'חצי דרך. עוד פעם וזה שם' : 'בקצב הזה זה קשה. נאט קצת');

/** Play a score in time, with a start button before and a verdict after. Counts the best attempt. */
export async function tempoRun(s: Session, score: Score, o: TempoOpts & { single?: boolean; title?: Node | string } = {}): Promise<TempoStats> {
  // Any sound counts in a rhythm exercise, so through speakers the mic would hear the metronome as playing.
  // There the rhythm is tapped instead, and the mic comes back for what follows.
  const tapOnly = !!o.anyKey && s.micOn && !store.s.settings.headphones;
  if (tapOnly) input.stopMic();
  let bpm = Math.round((o.bpm ?? score.bpm) * store.s.settings.speed), best: TempoStats | null = null;
  const sheet = new Sheet(score);
  fill(s.stage, sheet.el);
  const intro = () => s.say(o.title ?? score.title ?? '', h('span', { class: 'soft' }, ` ${score.time[0]}/${score.time[1]}${score.staves === 'x' ? '' : ` · ${keyName(score.fifths, !!score.minor, names())}`}`));
  if (o.anyKey) pad(s, tapOnly);
  else { const r = rangeOf(score); s.keys([...(o.hands !== 'r' && r.l ? [r.l] : []), ...(o.hands !== 'l' && r.r ? [r.r] : [])], written(score)); }
  for (;;) {
    intro();
    const out = h('output', {}, String(bpm)), step = (by: number) => { bpm = Math.max(30, Math.min(160, bpm + by)); out.textContent = String(bpm); };
    const over = h('div', { class: 'over' }); s.stage.append(over);
    await s.go('התחלה', over, h('div', { class: 'bpm', role: 'group', 'aria-label': 'מהירות' }, h('button', { 'aria-label': 'לאט יותר', onclick: () => step(-4) }, '−'), h('span', {}, out, h('small', {}, 'פעימות בדקה')), h('button', { 'aria-label': 'מהר יותר', onclick: () => step(4) }, '+')));
    over.remove();
    // a one-shot piece (today's, the ladder) is read once, so it cannot be started over
    let st: TempoStats | null;
    while (!(st = await tempoOnce(s, sheet, bpm, { ...o, restart: !o.single }))) { sheet.clearMarks(); sheet.show(); sheet.scroll(0); }
    if (!best || st.accuracy > best.accuracy) best = st;
    await sleep(250, s.signal);
    const pct = Math.round(st.accuracy * 100), done = h('div', { class: 'over verdict' },
      h('div', { class: 'big' }, `${pct}%`), h('p', {}, praise(st.accuracy)),
      h('p', { class: 'soft' }, `${st.hits} מתוך ${st.total} בזמן${st.extras ? ` · ${st.extras} מיותרים` : ''}`));
    s.stage.append(done);
    if (st.accuracy >= 0.88) audio.sfx('star', 1);
    if (o.single) { await s.go('המשך', done); break; }
    const d = defer<'next' | 'again'>(s.signal);
    const again = h('button', { class: 'ghost-b', onclick: () => d.ok('again') }, st.accuracy < 0.6 ? 'שוב, לאט יותר' : 'שוב');
    void s.go(best.accuracy >= 0.5 ? 'המשך' : 'להמשיך בכל זאת', done, again).then(() => d.ok('next'), () => {});
    const what = await d.p;
    done.remove(); sheet.clearMarks(); sheet.show(); sheet.scroll(0);
    if (what === 'next') break;
    if (st.accuracy < 0.6) bpm = Math.max(36, Math.round(bpm * 0.82));
  }
  s.tally.hits += best.hits; s.tally.total += Math.round(best.total + best.extras * 0.5);
  if (!o.anyKey) store.today().pieces++;
  sheet.destroy();
  if (tapOnly) {
    await input.startMic();
    if (s.signal.aborted) input.stopMic(); // left while it was starting
  }
  return best;
}
/** Big pad for tapping rhythm; the space bar works too. */
function pad(s: Session, tapOnly = false) {
  const b = h('button', { class: 'pad', onpointerdown: (e: Event) => { e.preventDefault(); b.classList.add('down'); input.press(72, 'touch'); setTimeout(() => { b.classList.remove('down'); input.release(72); }, 110); } }, 'הקישו כאן', h('small', {}, tapOnly ? 'או רווח. המיקרופון כבוי כדי שתשמעו את המטרונום' : store.id === 'piano' ? 'או רווח, או כל קליד' : 'או רווח, או נגנו כל צליל'));
  const key = (e: KeyboardEvent) => { if (e.repeat || e.key === 'Enter' || e.key === 'Escape' || e.metaKey || e.ctrlKey) return; e.preventDefault(); b.classList.add('down'); input.press(72, 'keys'); setTimeout(() => { b.classList.remove('down'); input.release(72); }, 110); };
  addEventListener('keydown', key);
  s.signal.addEventListener('abort', () => removeEventListener('keydown', key), { once: true });
  const mo = new MutationObserver(() => { if (!b.isConnected) { removeEventListener('keydown', key); mo.disconnect(); } });
  mo.observe(s.foot, { childList: true });
  s.foot.append(b); audio.warm([72]);
}

// ---------------------------------------------------------------- the steps of a lesson

type Of<T extends Step['t']> = Extract<Step, { t: T }>;
type Run = (f: number) => void;

async function card(s: Session, st: Of<'card'>) {
  const box = h('div', { class: 'card' }), figBox = h('div', { class: 'card-fig' });
  box.append(h('div', { class: 'card-tx' }, h('h2', {}, say(st.title)), h('p', {}, say(st.text))));
  fill(s.stage, box);
  let fig: ReturnType<typeof figure> | null = null;
  if (st.fig) { box.append(figBox); fig = figure(st.fig, figBox); }
  const hear = fig ? [h('button', { class: 'ghost-b', onclick: () => { audio.unlock(); audio.hush(); fig!.play(); } }, icon('ear'), 'להאזין')] : [];
  try { await s.go('הבנתי', s.foot, ...hear); } finally { fig?.stop(); audio.hush(); }
}

async function find(s: Session, st: Of<'find'>, up: Run) {
  const pool = pitches(st.pool), piano = store.id === 'piano', kb = s.keys([[Math.min(...pool.map(midiOf)), Math.max(piano ? 71 : 0, ...pool.map(midiOf))]], pool);
  audio.silent = s.micOn && !store.s.settings.headphones;
  let prev = -1;
  for (let i = 0; i < st.n; i++) {
    const p = pick(rnd, pool.filter(x => pool.length < 2 || midiOf(x) !== prev)), octave = pool.filter(x => letterOf(x) === letterOf(p)).length > 1;
    prev = midiOf(p);
    fill(s.stage, h('div', { class: 'huge' }, pitchName(p, names())));
    const high = midiOf(p) === Math.max(...pool.map(midiOf));
    s.say(octave ? (high ? (piano ? 'את הגבוה, הימני' : 'את הגבוה') : piano ? 'את הנמוך, השמאלי' : 'את הנמוך') : piano ? 'איפה הוא במקלדת?' : 'נגנו אותו. איפה הוא על הצוואר?');
    input.expect([midiOf(p)], false);
    const d = defer<void>(s.signal); let slips = 0; const t = performance.now();
    const off = input.on(x => {
      if (x.midi === midiOf(p)) { kb.flash(x.midi, 'ok'); if (!slips) s.hit(true, { ms: performance.now() - t }); off(); d.ok(); }
      else { kb.flash(x.midi, 'bad'); if (!slips++) s.hit(false); if (slips > 1) kb.hint([midiOf(p)]); }
    });
    s.signal.addEventListener('abort', off, { once: true });
    await d.p; kb.hint([]); up((i + 1) / st.n);
    await sleep(260, s.signal);
  }
}

async function name(s: Session, st: Of<'name'>, up: Run) {
  const items = rowFromPools(st.r, st.l); let prev: unknown = null;
  audio.silent = s.micOn && !store.s.settings.headphones; // or the app would answer itself
  for (let i = 0; i < st.n; i++) {
    const it = weighted(rnd, items.filter(x => x !== prev || items.length < 2), x => store.need(`${x.r ? 'G' : 'F'}:${pitchId((x.r ?? x.l)![0]!)}`));
    prev = it;
    const p = (it.r ?? it.l)![0]!, right = pitchName(p, names()), sheet = new Sheet(row([it]), { big: true, fit: true, noTime: true, sp: 17 });
    fill(s.stage, sheet.el); s.say('מה שם התו?');
    const opts = [...new Set(items.map(x => pitchName((x.r ?? x.l)![0]!, names())))];
    for (const d of shuffle(rnd, [1, -1, 2, -2, 3])) { if (opts.length >= 4) break; const x = letterName(letterOf(p) + d, names()); if (!opts.includes(x)) opts.push(x); }
    const show = opts.length > 4 ? [right, ...shuffle(rnd, opts.filter(x => x !== right)).slice(0, 3)] : opts;
    // each name's pitch class, so that playing the note answers the question
    const pc = new Map([0, 1, 2, 3, 4, 5, 6].map(k => [letterName(k, names()), [0, 2, 4, 5, 7, 9, 11][k]!]));
    for (const x of items) { const q = (x.r ?? x.l)![0]!; pc.set(pitchName(q, names()), mod(midiOf(q), 12)); }
    const order = shuffle(rnd, show), pcs = order.map(x => pc.get(x)!);
    const t = performance.now(), a = await s.choose(order, { right, pcs, play: { midi: midiOf(p), optionFor: m => order[pcs.indexOf(mod(m, 12))] } });
    s.hit(a === right, { key: `${it.r ? 'G' : 'F'}:${pitchId(p)}`, ms: performance.now() - t });
    audio.play(midiOf(p), { dur: 0.9 });
    up((i + 1) / st.n);
    await sleep(a === right ? 420 : 1300, s.signal);
    sheet.destroy();
  }
}

/** A note on the staff: which valves? The first half of playing it, without needing to make a sound. */
async function finger(s: Session, st: Of<'finger'>, up: Run) {
  const pool = pitches(st.pool); let prev: Pitch | null = null;
  audio.silent = s.micOn && !store.s.settings.headphones;
  for (let i = 0; i < st.n; i++) {
    const p: Pitch = weighted(rnd, pool, x => (x === prev && pool.length > 1 ? 0.05 : store.need(`G:${pitchId(x)}`))); prev = p;
    const sheet = new Sheet(row([{ r: [p] }]), { big: true, fit: true, noTime: true, sp: 17 });
    fill(s.stage, sheet.el); s.say('אילו שסתומים לוחצים?');
    const right = valveText(valvesOf(midiOf(p))!), all = [...new Set([right, ...pool.map(x => valveText(valvesOf(midiOf(x))!))])];
    for (const x of shuffle(rnd, ['פתוח', '1', '2', '1+2', '2+3', '1+3'])) { if (all.length >= 4) break; if (!all.includes(x)) all.push(x); }
    const t = performance.now(), a = await s.choose(shuffle(rnd, [right, ...shuffle(rnd, all.filter(x => x !== right)).slice(0, 3)]), { right, play: { midi: midiOf(p), optionFor: m => { const v = valvesOf(m); return v ? valveText(v) : undefined; } } });
    s.hit(a === right, { ms: performance.now() - t });
    audio.play(midiOf(p), { dur: 0.9 });
    s.say(`${pitchName(p, names())}: ${right}`);
    up((i + 1) / st.n);
    await sleep(a === right ? 600 : 1600, s.signal);
    sheet.destroy();
  }
}

/** Endless-feeling rows of notes; whatever is weakest comes up most. */
async function read(s: Session, st: Of<'read'>, up: Run) {
  const items = rowFromPools(st.r, st.l), both = !!(st.r && st.l), per = st.row ?? (innerWidth < 480 ? (both ? 4 : 5) : 6);
  s.keys(poolRanges(items), items.flatMap(i => [...(i.r ?? []), ...(i.l ?? [])]));
  let done = 0, prev: (typeof items)[number] | null = null;
  const need = (x: (typeof items)[number]) => Math.max(...[...(x.r ?? []).map(p => store.need(`G:${pitchId(p)}`)), ...(x.l ?? []).map(p => store.need(`F:${pitchId(p)}`))]);
  while (done < st.n) {
    const line: typeof items = [];
    for (let i = 0; i < Math.min(per, Math.max(3, st.n - done)); i++) { const it: (typeof items)[number] = weighted(rnd, items, x => (x === prev && items.length > 1 ? 0.08 : 1) * need(x)); line.push(it); prev = it; }
    const sheet = new Sheet(row(line, st.keys ?? 0, both), { big: true, fit: true, noTime: true });
    sheet.el.classList.add('enter'); fill(s.stage, sheet.el);
    const base = done;
    await waitRun(s, sheet, onsetsOf(sheet.score), { onStep: i => { done = base + i; up(Math.min(1, done / st.n)); } });
    done = base + line.length;
    await sleep(180, s.signal);
    sheet.destroy();
  }
}

const SIZES = ['אותו תו', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'octave'];
async function move(s: Session, st: Of<'move'>, up: Run) {
  const pool = pitches(st.pool);
  for (let i = 0; i < st.n; i++) {
    const want = st.ask === 'dir' ? pick(rnd, [-1, 0, 1]) : st.ask === 'kind' ? pick(rnd, [1, 1, 2, 2]) : pick(rnd, [1, 2, 3, 4, ...(pool.length > 10 ? [5, 7] : [])]);
    const pairs = pool.flatMap(a => pool.map(b => [a, b] as const)).filter(([a, b]) => (st.ask === 'dir' ? Math.sign(b.step - a.step) === want : Math.abs(b.step - a.step) === want));
    const [a, b] = pick(rnd, pairs.length ? pairs : pool.slice(1).map((x, k) => [pool[k]!, x] as const)), gap = Math.abs(b.step - a.step);
    const sheet = new Sheet(row([a, b].map(p => (st.clef === 'G' ? { r: [p] } : { l: [p] }))), { big: true, fit: true, noTime: true, sp: 16 });
    fill(s.stage, sheet.el);
    s.say(st.ask === 'dir' ? 'לאן זז התו השני?' : st.ask === 'kind' ? 'צעד או קפיצה?' : 'איזה מרווח?');
    const right = st.ask === 'dir' ? (b.step > a.step ? 'למעלה' : b.step < a.step ? 'למטה' : 'במקום') : st.ask === 'kind' ? (gap === 1 ? 'צעד' : 'קפיצה') : SIZES[gap]!;
    const opts = st.ask === 'dir' ? ['למטה', 'במקום', 'למעלה'] : st.ask === 'kind' ? ['צעד', 'קפיצה'] : pool.length > 10 ? [1, 2, 3, 4, 5, 7].map(k => SIZES[k]!) : [1, 2, 3, 4].map(k => SIZES[k]!);
    const t = performance.now(), x = await s.choose(opts, { right, cls: opts.length === 6 ? 'six' : '' });
    s.hit(x === right, { ms: performance.now() - t });
    audio.play(midiOf(a), { dur: 0.4 }); audio.play(midiOf(b), { when: audio.now() + 0.32, dur: 0.6 });
    up((i + 1) / st.n);
    await sleep(x === right ? 520 : 1400, s.signal);
    sheet.destroy();
  }
}

async function quiz(s: Session, st: Of<'quiz'>, up: Run) {
  for (const [i, q] of st.qs.entries()) {
    fill(s.stage); const fig = q.fig ? figure(q.fig, s.stage) : null;
    s.say(say(q.q));
    const x = await s.choose(q.o, { right: q.a });
    s.hit(x === q.a); fig?.play(); up((i + 1) / st.qs.length);
    await sleep(x === q.a ? 700 : 1700, s.signal);
    fig?.stop(); audio.hush();
  }
}

async function keysig(s: Session, st: Of<'keysig'>, up: Run) {
  let prev = 99;
  for (let i = 0; i < st.n; i++) {
    const k = pick(rnd, st.keys.filter(x => x !== prev)); prev = k;
    const sheet = new Sheet({ fifths: k, time: [4, 4], bpm: 60, staves: 'both', clefs: { r: 'G', l: 'F' }, m: [{ r: [{ p: [], d: 96 }], l: [{ p: [], d: 96 }] }] }, { big: true, fit: true, noTime: true });
    fill(s.stage, sheet.el); s.say(st.minor ? 'איזה סולם מינור?' : 'איזה סולם מז׳ור?');
    const right = keyName(k, !!st.minor, names()), others = shuffle(rnd, [0, 1, 2, 3, 4, -1, -2, -3, -4].filter(x => x !== k)).slice(0, 3).map(x => keyName(x, !!st.minor, names()));
    const t = performance.now(), x = await s.choose(shuffle(rnd, [right, ...others]), { right });
    s.hit(x === right, { ms: performance.now() - t }); up((i + 1) / st.n);
    await sleep(x === right ? 450 : 1500, s.signal);
    sheet.destroy();
  }
}

async function flash(s: Session, st: Of<'flash'>, up: Run) {
  for (let i = 0; i < st.n; i++) {
    const g = generate({ ...st.gen, bars: 4 }, seed()), one: Score = { ...g, m: [g.m[i % 3]!] }, sheet = new Sheet(one, { big: true, fit: true });
    const r = rangeOf({ ...g }); s.keys([...(r.l ? [r.l] : []), ...(r.r ? [r.r] : [])], written(one));
    fill(s.stage, sheet.el);
    const fuse = h('i', { class: 'fuse', style: { 'animation-duration': `${st.ms}ms` } });
    s.say('הסתכלו טוב', fuse);
    await sleep(st.ms, s.signal);
    sheet.el.classList.add('blind'); s.say('ועכשיו מהזיכרון');
    await waitRun(s, sheet, onsetsOf(one), { blind: true });
    sheet.el.classList.remove('blind'); up((i + 1) / st.n);
    await sleep(700, s.signal);
    sheet.destroy();
  }
}

/** Run one step of a lesson. `up` reports progress inside the step, 0 to 1. */
export async function runStep(s: Session, st: Step, up: Run): Promise<void> {
  s.clear();
  s.stage.dataset.step = st.t;
  switch (st.t) {
    case 'card': return card(s, st);
    case 'find': return find(s, st, up);
    case 'finger': return finger(s, st, up);
    case 'name': return name(s, st, up);
    case 'read': return read(s, st, up);
    case 'move': return move(s, st, up);
    case 'quiz': return quiz(s, st, up);
    case 'keysig': return keysig(s, st, up);
    case 'flash': return flash(s, st, up);
    case 'rhythm': {
      const n = st.rounds ?? 1;
      for (let i = 0; i < n; i++) {
        fill(s.foot);
        await tempoRun(s, generateRhythm(st.time ?? [4, 4], st.cells, st.bars ?? 2, seed(), st.bpm + i * 4, st.must, st.ties), { anyKey: true, title: 'הקישו את הקצב', onProgress: f => up((i + f) / n) });
      }
      return;
    }
    case 'play': case 'song': {
      const score = st.t === 'song' ? songFor(st.id, st.oct) : generate(st.gen, seed());
      if (st.t === 'play' && st.bpm) score.bpm = st.bpm;
      if (st.mode === 'tempo') { await tempoRun(s, score, { bpm: score.bpm * (st.t === 'song' ? st.speed ?? 1 : 1), hands: st.t === 'song' ? st.hands : undefined, hide: st.t === 'play' ? st.hide : false, title: st.t === 'song' && st.hands ? `${score.title}, ${st.hands === 'r' ? 'רק יד ימין. שמאל עליי' : 'רק יד שמאל. ימין עליי'}` : undefined, onProgress: up }); return; }
      const sheet = new Sheet(score), r = rangeOf(score), on = onsetsOf(score);
      fill(s.stage, sheet.el); s.say(score.title ?? '', h('span', { class: 'soft' }, ' בלי לחץ, אני מחכה לכם'));
      s.keys([...(r.l ? [r.l] : []), ...(r.r ? [r.r] : [])], written(score));
      await waitRun(s, sheet, on, { onStep: i => up(i / on.length) });
      await sleep(500, s.signal); sheet.destroy();
    }
  }
}

/** A song at the player's own pace, with one hand or both. */
export async function waitSong(s: Session, score: Score, hands: 'r' | 'l' | 'both') {
  s.clear();
  const sheet = new Sheet(score), r = rangeOf(score), on = onsetsOf(score, hands);
  fill(s.stage, sheet.el); s.say(score.title ?? '', h('span', { class: 'soft' }, ' בלי לחץ, אני מחכה לכם'));
  s.keys([...(hands !== 'r' && r.l ? [r.l] : []), ...(hands !== 'l' && r.r ? [r.r] : [])], written(score));
  await waitRun(s, sheet, on, { onStep: i => s.progress(i / on.length) });
  await sleep(500, s.signal); sheet.destroy();
}

/** Sixty seconds, as many notes as possible. Ten in a row buys two more seconds. */
export async function sprint(s: Session, known: string[], clock: HTMLElement): Promise<number> {
  s.clear();
  const pool = (c: string) => known.filter(k => k.startsWith(c)).map(k => k.slice(2)).join(' ') || undefined;
  const items = rowFromPools(pool('G'), pool('F')), both = items.some(i => i.r) && items.some(i => i.l), per = innerWidth < 480 ? (both ? 4 : 5) : 7;
  s.keys(poolRanges(items), items.flatMap(i => [...(i.r ?? []), ...(i.l ?? [])]));
  s.say('עשרה ברצף שווים עוד שתי שניות');
  const over = h('div', { class: 'over' }); s.stage.append(over);
  await s.go('לצאת לדרך', over); over.remove();
  for (const n of ['3', '2', '1']) { const c = h('div', { class: 'count' }, h('b', {}, n)); s.stage.append(c); audio.sfx('tick'); await sleep(550, s.signal); c.remove(); }
  let until = performance.now() + 60000, n = 0, over60 = false, bonus = 0;
  audio.silent = s.micOn && !store.s.settings.headphones;
  const stop = defer<void>(s.signal);
  const timer = setInterval(() => {
    const left = Math.max(0, until - performance.now());
    clock.textContent = String(Math.ceil(left / 1000)); clock.classList.toggle('low', left < 10000); s.progress(Math.min(1, left / 60000));
    if (!left) { clearInterval(timer); over60 = true; stop.ok(); }
  }, 100);
  s.signal.addEventListener('abort', () => clearInterval(timer), { once: true });
  let prev: unknown = null;
  const rows = async () => {
    while (!over60) {
      const line: typeof items = [];
      for (let i = 0; i < per; i++) { const it = weighted(rnd, items, x => (x === prev && items.length > 1 ? 0.05 : 1)); line.push(it); prev = it; }
      const sheet = new Sheet(row(line, 0, both), { big: true, fit: true, noTime: true });
      sheet.el.classList.add('enter'); fill(s.stage, sheet.el);
      const base = s.tally.hits;
      await Promise.race([stop.p, waitRun(s, sheet, onsetsOf(sheet.score), { onStep: () => { if (!over60 && s.combo && s.combo % 10 === 0 && bonus < 30) { until += 2000; bonus += 2; clock.classList.add('plus'); setTimeout(() => clock.classList.remove('plus'), 500); } } })]);
      n += s.tally.hits - base;
      if (!over60) await sleep(60, s.signal);
      sheet.destroy();
    }
  };
  await rows();
  audio.silent = false;
  return n;
}
