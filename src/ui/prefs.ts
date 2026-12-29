import { audio } from '../audio/engine';
import { type Settings, VOICES } from '../game/state';
import { input, type LinkState } from '../input/hub';
import { pitchName, spell } from '../music/pitch';
import { fill, h } from './dom';
import { toast } from './fx';
import { icon } from './icons';
import { tuner } from './tuner';
import { store } from './store';
import { accountsOn, loadCloud } from './cloud';

type Opt<T> = [T, string];
function seg<T extends string | number>(label: string, value: T, opts: Opt<T>[], set: (v: T) => void) {
  const box = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  box.append(...opts.map(([v, t]) => { const b = h('button', { role: 'radio', 'aria-checked': String(v === value), onclick: () => { box.querySelectorAll('button').forEach(q => q.setAttribute('aria-checked', String(q === b))); set(v); } }, t); return b; }));
  return box;
}
const line = (title: string, note: string, ctl: Node) => h('div', { class: 'pref' }, h('div', {}, h('strong', {}, title), note ? h('small', {}, note) : null), ctl);
function toggle(id: string, title: string, note: string, on: boolean, set: (v: boolean) => void) {
  return h('label', { class: 'pref' }, h('div', {}, h('strong', {}, title), note ? h('small', {}, note) : null), h('input', { type: 'checkbox', role: 'switch', id, checked: on, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }));
}
const put = <K extends keyof Settings>(k: K, v: Settings[K]) => { store.root.settings[k] = v; store.root.setAt = Date.now(); store.save(); };

const MIDI_TEXT: Record<LinkState, string> = { off: 'חברו את הפסנתר בכבל USB ולחצו לחיבור', on: 'מחובר', missing: 'לא נמצא פסנתר. חברו כבל USB, והדליקו אותו', blocked: 'הדפדפן חסם גישה ל־MIDI בדף הזה', unsupported: 'הדפדפן הזה לא תומך ב־MIDI. בכרום זה עובד' };
const MIC_TEXT: Record<LinkState, string> = { off: 'הניחו את המכשיר ליד הכלי ולחצו לבדיקה', on: 'מקשיב. נגנו צליל', missing: 'לא נמצא מיקרופון', blocked: 'אין הרשאה למיקרופון. אשרו אותו בדפדפן ונסו שוב', unsupported: 'אין כאן גישה למיקרופון' };

/** Choose how to play, with a live test. Used in onboarding and in settings. */
export function inputPicker(onPick?: () => void): { el: HTMLElement; off: () => void } {
  const box = h('div', { class: 'inputs' }), test = h('div', { class: 'itest', role: 'status', 'aria-live': 'polite' });
  const ways: [Settings['input'], string, string, string][] = store.id === 'piano'
    ? [['touch', 'keys', 'על המסך', 'מקלדת במסך, או מקשי המחשב'], ['midi', 'plug', 'פסנתר דיגיטלי', 'בכבל USB. הכי מדויק'], ['mic', 'mic', 'פסנתר אמיתי', 'המיקרופון מקשיב לנגינה']]
    : [['mic', 'mic', `${store.inst.name} אמיתית`, 'המיקרופון מקשיב לנגינה'], ['touch', 'keys', 'על המסך', store.id === 'guitar' ? 'מקישים על הצוואר' : 'מקישים על שמות התווים']];
  const cards = ways.map(([v, ic, t, sub]) => {
    const b = h('button', { class: 'icard', 'aria-pressed': String(store.input === v), onclick: () => void choose(v) }, icon(ic), h('strong', {}, t), h('small', {}, sub));
    b.dataset.v = v;
    return b;
  });
  box.append(h('div', { class: `icards n${ways.length}` }, cards), test);
  const status = () => {
    const v = store.input;
    cards.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v)));
    if (v === 'touch') fill(test, 'אפשר להחליף בכל רגע.');
    else if (v === 'midi' && window.claude && input.midi !== 'on') fill(test, 'בקישור של claude.ai אין גישה ל־MIDI. זה עובד בכרום בכתובת itairom.github.io/sight-reading. כאן אפשר להשתמש במיקרופון.');
    else if (v === 'midi') fill(test, h('span', { class: input.midi === 'on' ? 'good' : '' }, input.midi === 'on' ? `מחובר: ${input.midiName}. נגנו משהו` : MIDI_TEXT[input.midi]), input.midi === 'on' ? null : h('button', { class: 'ghost-b', onclick: () => void input.startMidi() }, 'לחבר'));
    else fill(test, h('span', { class: input.mic === 'on' ? 'good' : '' }, MIC_TEXT[input.mic]), input.mic === 'on' ? h('i', { class: 'lvl' }) : h('button', { class: 'ghost-b', onclick: () => void input.startMic() }, 'לבדוק'));
  };
  const choose = async (v: Settings['input']) => {
    audio.unlock(); store.setInput(v);
    if (v !== 'mic') input.stopMic();
    status(); onPick?.();
    if (v === 'midi') await input.startMidi();
    if (v === 'mic') { audio.silent = true; await input.startMic(); }
  };
  const offs = [input.onChange(status), input.on(p => { if (p.src === 'mic' || p.src === 'midi') { fill(test, h('span', { class: 'good heard' }, `שמעתי: ${pitchName(spell(p.midi), store.s.settings.names)}`)); } })];
  const t = setInterval(() => { const l = test.querySelector<HTMLElement>('.lvl'); if (l) l.style.width = `${Math.min(100, input.micLevel * 900)}%`; }, 60);
  status();
  return { el: box, off: () => { offs.forEach(f => f()); clearInterval(t); input.stopMic(); audio.silent = false; } };
}

/** Signing in is optional: a guest keeps everything on this device. */
function account(): (HTMLElement | null)[] {
  if (!accountsOn()) return [];
  void loadCloud(); // ready before the tap, or the browser blocks Google's window
  const go = (label: string, act: () => Promise<void>) => h('button', { class: 'ghost-b', onclick: () => void act().catch((e: { code?: string }) => { if (e.code !== 'auth/popup-closed-by-user') toast('ההתחברות לא הצליחה. נסו שוב'); }) }, label);
  const a = store.account;
  return [
    h('h2', { class: 'sec' }, 'חשבון'),
    a ? line(a.name, 'ההתקדמות שלכם נשמרת בחשבון', go('להתנתק', () => store.signOut()))
      : line('משחקים כאורח', 'ההתקדמות נשמרת רק במכשיר הזה', go('להתחבר עם Google', () => store.signIn())),
    a && store.sync === 'local' ? line('החיבור פג', 'התחברו שוב כדי לסנכרן', go('להתחבר', () => store.signIn())) : null,
  ];
}

export function prefs(): { el: HTMLElement; after: () => void; off: () => void } {
  const o = store.s.settings, pick = inputPicker(), rank = store.rank.i, piano = store.id === 'piano';
  const code = h('textarea', { id: 'move-code', rows: '3', dir: 'ltr', placeholder: 'הדביקו כאן קוד ממכשיר אחר', 'aria-label': 'קוד התקדמות' });
  const el = h('div', { class: 'prefs' },
    account(),
    h('h2', { class: 'sec' }, 'איך מנגנים'), pick.el,
    piano ? toggle('p-midisound', 'צליל לפסנתר MIDI', 'למקלדות שליטה בלי צליל משלהן', o.midiSound, v => put('midiSound', v)) : line('כיוון', 'כדאי לכוון לפני כל אימון', h('button', { class: 'ghost-b', onclick: () => void tuner() }, 'לפתוח את הכוון')),
    toggle('p-phones', 'אני עם אוזניות', 'במצב מיקרופון: משאיר את הליווי והמטרונום', o.headphones, v => put('headphones', v)),
    !piano ? null : toggle('p-octave', 'להתעלם מה־octave', 'למקלדות קצרות: התו נחשב נכון בכל octave', o.octaveFree, v => put('octaveFree', v)),
    h('h2', { class: 'sec' }, 'תצוגה וצליל'),
    line('שמות התווים', '', seg('שמות התווים', o.names, [['do', 'דו רה מי'], ['abc', 'C D E']], v => put('names', v))),
    line('שמות על הקלידים', 'אוטומטי: רק בשיעורים הראשונים', seg('שמות על הקלידים', o.labels, [['auto', 'אוטומטי'], ['always', 'תמיד'], ['never', 'אף פעם']], v => put('labels', v))),
    toggle('p-sound', 'צלילים', '', o.sound, v => put('sound', v)),
    !piano ? null : line('צליל הפסנתר', 'צלילים חדשים נפתחים עם הדרגות', h('div', { class: 'voices' }, VOICES.map(v => h('button', { 'aria-pressed': String(o.voice === v.id), class: rank >= v.rank ? '' : 'locked', onclick: (e: Event) => {
      if (rank < v.rank) { toast(`נפתח בדרגה ${v.rank + 1}`); return; }
      audio.unlock(); put('voice', v.id); (e.currentTarget as HTMLElement).parentElement!.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      [60, 64, 67, 72].forEach((m, i) => audio.play(m, { when: audio.now() + 0.05 + i * 0.14, dur: 0.9 }));
    } }, rank >= v.rank ? null : icon('lock'), v.name)))),
    h('h2', { class: 'sec' }, 'קצב אימון'),
    line('יעד יומי', 'בנקודות. שיעור שווה בערך 20', seg('יעד יומי', o.goal, [[30, '30'], [60, '60'], [100, '100'], [160, '160']], v => put('goal', v))),
    line('מהירות הקטעים', 'ביחס למהירות המקורית', seg('מהירות', o.speed, [[0.8, 'רגוע'], [1, 'רגיל'], [1.15, 'זריז']], v => put('speed', v))),
    h('h2', { class: 'sec' }, 'הטלפון והמחשב'),
    h('p', { class: 'soft' }, store.sync === 'ok' ? 'ההתקדמות נשמרת בחשבון ומסתנכרנת בין המכשירים.' : store.sync === 'connecting' ? 'מתחבר לסנכרון.' : store.sync === 'error' ? 'הסנכרון לא זמין כרגע. ההתקדמות נשמרת במכשיר הזה.' : 'ההתקדמות נשמרת במכשיר הזה.'),
    h('p', { class: 'soft' }, 'להעברה ידנית: מעתיקים קוד כאן ומדביקים במקום השני. ההתקדמות משני המקומות מתאחדת.'),
    h('div', { class: 'move' }, code, h('div', { class: 'go-row' },
      h('button', { class: 'ghost-b', onclick: async () => { const c = store.exportCode(); try { await navigator.clipboard.writeText(c); toast('הקוד הועתק'); } catch { code.value = c; code.select(); toast('סמנו והעתיקו את הקוד'); } } }, 'להעתיק קוד'),
      h('button', { class: 'ghost-b', onclick: () => { if (store.importCode(code.value)) { code.value = ''; toast('ההתקדמות אוחדה'); } else toast('זה לא קוד תקין'); } }, 'לייבא קוד'))),
    h('p', { class: 'soft small' }, 'סימני התווים מהגופן Bravura של Steinberg, ברישיון SIL OFL 1.1.'));
  return { el, after: () => scrollTo(0, 0), off: pick.off };
}
export { seg, put };
