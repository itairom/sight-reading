import { dayKey } from '../game/state';
import { SONGS } from '../music/songs';
import { h } from './dom';
import { dialog } from './fx';
import { icon } from './icons';
import { currentWorld, dailyScore, levelCap, playDaily, playEndless, playSong, playSprint, playWeak, readingLevel, songLesson } from './play';
import { Sheet } from './sheet';
import { songFor } from './steps';
import { store } from './store';

export function practice(): { el: HTMLElement; after: () => void; off: () => void } {
  const s = store.s, { worlds: WORLDS, lessons, levels: LEVELS } = store.inst, day = dayKey(), done = s.dailies[day], lv = readingLevel(), w = WORLDS[currentWorld()]!, score = dailyScore();
  const peek = new Sheet({ ...score, m: score.m.slice(0, 2) }, { sp: 8, fit: true });
  const soon = levelCap() < LEVELS.length && s.reading.rating >= levelCap() + 0.9;
  const el = h('div', { class: 'practice' },
    h('section', { class: 'daily', style: { '--wbg': w.bg, '--wink': w.ink, '--wacc': w.acc } },
      h('div', { class: 'daily-in' }, h('h2', {}, 'יצירת היום'), h('p', { class: 'name' }, score.title!),
        done ? h('p', {}, h('b', { class: 'num' }, `${Math.round(done.score * 100)}%`), ' בקריאה ראשונה. מחר מחכה יצירה אחרת.') : h('p', {}, 'ניסיון אחד בלבד. קריאה ראשונה יש רק פעם אחת.'),
        done ? null : h('button', { class: 'go', onclick: () => void playDaily() }, 'לנגן אותה')),
      h('div', { class: `peek${done ? '' : ' veil'}`, 'aria-hidden': 'true' }, peek.el)),
    h('div', { class: 'modes' },
      h('button', { class: 'mode m-sprint', onclick: () => void playSprint() }, h('b', { class: 'num' }, s.rush.best ? String(s.rush.best) : '60'), h('span', {}, h('strong', {}, 'ספרינט'), h('small', {}, s.rush.best ? 'השיא שלכם. שישים שניות לשבור אותו' : 'שישים שניות, כמה שיותר תווים'))),
      h('button', { class: 'mode m-endless', onclick: () => void playEndless() }, h('b', { class: 'num' }, String(lv)), h('span', {}, h('strong', {}, 'הסולם האינסופי'), h('small', {}, `רמה ${lv}: ${LEVELS[lv - 1]!.name}`), h('div', { class: 'meter' }, h('i', { style: { width: `${Math.min(100, (s.reading.rating - lv) * 100)}%` } })), soon ? h('small', {}, `פרק ${levelCap() + 1} יפתח את הרמה הבאה`) : null)),
      h('button', { class: 'mode m-weak', onclick: () => void playWeak() }, h('b', { class: 'num' }, '24'), h('span', {}, h('strong', {}, 'התווים העקשנים'), h('small', {}, 'רק מה שאתם מזהים לאט, עד שזה זורם')))),
    h('h2', { class: 'sec' }, 'השירים שלכם'),
    h('ul', { class: 'songs' }, lessons.flatMap(q => SONGS.filter(x => x.id === q.song)).map(x => {
      const l = songLesson(x.id), open = store.unlocked(l), best = s.songs[x.id], c = WORLDS[l.world]!;
      return h('li', {}, h('button', { class: open ? 'sg' : 'sg locked', style: { '--wbg': c.bg, '--wink': c.ink }, onclick: () => (open ? pickSong(x.id) : lockedSong(x.id, c.n)) },
        h('span', { class: 'sl' }, open ? icon('play') : icon('lock')), h('span', { class: 'st-t' }, h('strong', {}, x.title), h('small', {}, x.by)), h('span', { class: 'num' }, best ? `${Math.round(best.best * 100)}%` : open ? 'חדש' : `פרק ${c.n}`)));
    })));
  return { el, after: () => scrollTo(0, 0), off: () => peek.destroy() };
}

function lockedSong(id: string, world: number) {
  dialog(close => [h('h2', {}, songFor(id).title!), h('p', { class: 'soft' }, `השיר נפתח בפרק ${world}. אפשר לנגן אותו כבר עכשיו, בלי שהמסלול יזוז.`),
    h('button', { class: 'go', onclick: () => { close(); pickSong(id); } }, 'לנגן בכל זאת'), h('button', { class: 'ghost-b', onclick: close }, 'לא עכשיו')], 'center');
}
function pickSong(id: string) {
  const sc = songFor(id), two = sc.staves === 'both';
  let hands: 'both' | 'r' | 'l' = 'both';
  dialog(close => {
    const seg = two ? h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'ידיים' }, ([['both', 'שתי ידיים'], ['r', 'ימין'], ['l', 'שמאל']] as const).map(([v, t]) => {
      const b = h('button', { role: 'radio', 'aria-checked': String(v === hands), onclick: () => { hands = v; seg!.querySelectorAll('button').forEach(q => q.setAttribute('aria-checked', String(q === b))); } }, t);
      return b;
    })) : null;
    return [h('h2', {}, sc.title!), h('p', { class: 'soft' }, sc.by!), seg,
      h('button', { class: 'go', onclick: () => { close(); void playSong(id, 'tempo', hands); } }, 'בקצב'),
      h('button', { class: 'ghost-b', onclick: () => { close(); void playSong(id, 'wait', hands); } }, 'בקצב שלי, תו אחר תו')].filter(Boolean) as Node[];
  });
}
