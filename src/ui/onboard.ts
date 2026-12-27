import { audio } from '../audio/engine';
import { LESSONS } from '../game/curriculum';
import { parseLine } from '../music/score';
import { fill, h } from './dom';
import { layer, playLesson } from './play';
import { inputPicker, put, seg } from './prefs';
import { Sheet } from './sheet';
import { store } from './store';

/** Three short screens, then straight into the first lesson. */
export function onboard() {
  const body = h('div', { class: 'ob-body' }), el = h('section', { class: 'onboard', style: { '--wbg': '#2447ff', '--wink': '#ffffff', '--wacc': '#ffd60a' } }, body);
  let off = () => {};
  const hero = () => {
    const sheet = new Sheet({ fifths: 0, time: [4, 4], bpm: 90, staves: 'r', clefs: { r: 'G', l: 'F' }, m: parseLine('C4q E4q G4q C5q | A4e G4e F4e E4e D4q G4q | C5w').map(r => ({ r, l: [] })) }, { big: true, fit: true });
    off = () => sheet.destroy();
    fill(body, h('div', { class: 'ob-art' }, sheet.el), h('h1', {}, 'פרימה ויסטה'), h('p', {}, 'ככה קוראים באיטלקית לנגינה מדף שרואים בפעם הראשונה. מתחילים מאפס, כמה דקות ביום, ומגיעים למוצרט.'), h('button', { class: 'go', onclick: () => { audio.unlock(); next(how); } }, 'מתחילים'));
  };
  const how = () => {
    const p = inputPicker(); off = p.off;
    fill(body, h('h1', {}, 'על מה מנגנים?'), p.el, h('button', { class: 'go', onclick: () => next(goal) }, 'המשך'));
  };
  const goal = () => {
    const o = store.s.settings;
    fill(body, h('h1', {}, 'שתי שאלות קצרות'),
      h('h3', {}, 'איך קוראים לתווים אצלכם?'), seg('שמות התווים', o.names, [['do', 'דו רה מי'], ['abc', 'C D E']], v => put('names', v)),
      h('h3', {}, 'כמה ביום?'), seg('יעד יומי', o.goal, [[30, '5 דקות'], [60, '10 דקות'], [100, '15 דקות'], [160, '25 דקות']], v => put('goal', v)),
      h('p', { class: 'soft' }, 'קצת כל יום עובד יותר טוב מהרבה פעם בשבוע.'),
      h('button', { class: 'go', onclick: () => { off(); store.s.onboarded = true; store.save(); void playLesson(store.next() ?? LESSONS[0]!); } }, 'לשיעור הראשון'));
  };
  const next = (f: () => void) => { off(); off = () => {}; f(); (body.querySelector('.go') as HTMLElement | null)?.focus({ preventScroll: true }); };
  hero();
  layer.show(el);
}
