import { chestReady, questsFor } from '../game/challenges';
import type { Lesson, World } from '../game/curriculum';
import { dayKey, dayTotal, freezesLeft, shiftDay, streak } from '../game/state';
import { h, svgEl } from './dom';
import { dialog, toast } from './fx';
import { icon } from './icons';
import { playLesson, resumeOf } from './play';
import { openChest } from './results';
import { say, store } from './store';

// ---- today: streak, goal and quests. A strip on the phone, a column on the desktop.
export function ring(part: number, inner: Node | string) {
  const c = 2 * Math.PI * 20;
  return h('div', { class: 'ring' }, svgEl(`<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="on" cx="24" cy="24" r="20" stroke-dasharray="${c * Math.min(1, part)} ${c}"/></svg>`), h('span', {}, inner));
}
export function questList() {
  const day = dayKey(), qs = questsFor(store.s, day), ready = chestReady(store.s, day), opened = !!store.s.chests[day];
  return h('div', { class: 'quests' }, qs.map(q => h('div', { class: q.have >= q.goal ? 'q done' : 'q' },
    h('span', {}, q.text), h('small', {}, q.have >= q.goal ? icon('check') : q.id === 'secs' ? `${Math.floor(q.have / 60)}/${q.goal / 60}` : `${q.have}/${q.goal}`),
    h('div', { class: 'meter' }, h('i', { style: { width: `${(q.have / q.goal) * 100}%` } })))),
    h('button', { class: `chest${ready ? ' ready' : ''}`, disabled: !ready, onclick: openChest }, icon('chest'), opened ? 'התיבה נפתחה. מחר תחכה חדשה' : ready ? 'לפתוח את התיבה' : 'שלוש משימות פותחות תיבה'));
}
function week() {
  const today = dayKey(), names = 'אבגדהוש';
  return h('div', { class: 'week' }, Array.from({ length: 7 }, (_, i) => {
    const k = shiftDay(today, i - 6), on = dayTotal(store.s, k).xp > 0, ice = !!store.s.freezes.used[k], [y, m, d] = k.split('-').map(Number);
    return h('span', { class: `${on ? 'on' : ice ? 'ice' : ''}${k === today ? ' now' : ''}` }, h('i', {}, on ? icon('check') : ice ? icon('snow') : null), names[new Date(y!, m! - 1, d!).getDay()]!);
  }));
}
export function todayPanel() {
  const n = streak(store.s), d = dayTotal(store.s, dayKey()), goal = store.s.settings.goal, fz = freezesLeft(store.s);
  return [
    h('div', { class: 'tp-streak' }, h('b', {}, String(n)), h('span', {}, n === 1 ? 'יום ברצף' : 'ימים ברצף', h('small', {}, d.xp ? 'היום כבר נספר' : n ? 'שיעור אחד שומר על הרצף' : 'שיעור אחד מתחיל רצף'))),
    week(),
    fz ? h('p', { class: 'soft fz' }, icon('snow'), fz === 1 ? 'הקפאה אחת במלאי, ליום שלא יצא' : `${fz} הקפאות במלאי, לימים שלא יצא`) : null,
    h('h3', {}, 'היעד היומי'), h('div', { class: 'goal' }, h('div', { class: 'meter' }, h('i', { style: { width: `${Math.min(100, (d.xp / goal) * 100)}%` } })), h('small', {}, `${d.xp} מתוך ${goal}`)),
    h('h3', {}, 'משימות היום'), questList(),
  ];
}
export function strip() {
  const n = streak(store.s), d = dayTotal(store.s, dayKey()), goal = store.s.settings.goal, r = store.rank, qs = questsFor(store.s, dayKey());
  const open = () => dialog(close => [...todayPanel().filter(Boolean) as Node[], h('button', { class: 'ghost-b', onclick: close }, 'סגירה')], 'today');
  return h('div', { class: 'strip' },
    h('button', { class: `st flame${d.xp ? ' lit' : ''}`, 'aria-label': `${n} ימים ברצף`, onclick: open }, icon('flame'), String(n)),
    h('button', { class: 'st', 'aria-label': `היעד היומי: ${d.xp} מתוך ${goal}`, onclick: open }, ring(d.xp / goal, d.xp >= goal ? icon('check') : String(d.xp))),
    h('button', { class: `st${chestReady(store.s, dayKey()) ? ' ready' : ''}`, 'aria-label': 'משימות היום', onclick: open }, icon('chest'), `${qs.filter(q => q.have >= q.goal).length}/3`),
    h('span', { class: 'st rank' }, r.name));
}

// ---- the path: one five-line staff winding through every chapter, lessons sit on it as notes
const ROW = 126, HEAD_H = 210;
function drawRibbon(sec: HTMLElement, w: World, W: number) {
  const n = w.lessons.length, side = W * 0.16, cx = W / 2, amp = Math.min(W * 0.2, 120), H = HEAD_H + n * ROW + 40;
  const xs = w.lessons.map((_, i) => cx + amp * Math.sin((i + w.n) * 1.15));
  const pts: [number, number][] = [[side, 0], [side, HEAD_H * 0.62], ...xs.map((x, i) => [x, HEAD_H + i * ROW + 50] as [number, number]), [side, H]];
  // smooth the points, then lay five parallel lines along the curve
  const curve: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!, k = (y1 - y0) * 0.5;
    for (let t = 0; t < 1; t += 0.05) { const u = 1 - t; curve.push([u * u * u * x0 + 3 * u * u * t * x0 + 3 * u * t * t * x1 + t * t * t * x1, u * u * u * y0 + 3 * u * u * t * (y0 + k) + 3 * u * t * t * (y1 - k) + t * t * t * y1]); }
  }
  curve.push(pts.at(-1)!);
  const gap = W < 480 ? 11 : 13;
  const lines = [-2, -1, 0, 1, 2].map(o => curve.map(([x, y], i) => {
    const a = curve[Math.max(0, i - 1)]!, b = curve[Math.min(curve.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return `${i ? 'L' : 'M'}${(x - (dy / l) * o * gap).toFixed(1)} ${(y + (dx / l) * o * gap * (i && i < curve.length - 1 ? 1 : 0)).toFixed(1)}`;
  }).join(''));
  sec.querySelector('.ribbon')?.remove();
  sec.prepend(svgEl(`<svg class="ribbon" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" stroke="currentColor" stroke-width="1.800" aria-hidden="true">${lines.map(d => `<path d="${d}"/>`).join('')}</svg>`));
  sec.style.height = `${H}px`;
  sec.querySelectorAll<HTMLElement>('.node').forEach((el, i) => {
    el.style.left = `${xs[i]}px`; el.style.top = `${HEAD_H + i * ROW + 50}px`;
    el.classList.toggle('lab-l', xs[i]! > cx); // label goes where there is more room
  });
}

const HEAD = '<svg viewBox="0 0 92 74" aria-hidden="true"><ellipse class="nh" cx="46" cy="37" rx="41" ry="29" transform="rotate(-20 46 37)"/></svg>';
const DISC = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="d0" cx="60" cy="60" r="58"/><g fill="none" class="gr"><circle cx="60" cy="60" r="50"/><circle cx="60" cy="60" r="43"/><circle cx="60" cy="60" r="36"/></g><circle class="d1" cx="60" cy="60" r="25"/><circle class="d2" cx="60" cy="60" r="4"/><path class="d2" d="M60 40a20 20 0 0 1 14 6" fill="none"/></svg>';

function nodeFor(l: Lesson, isNext: boolean) {
  const done = store.s.lessons[l.id], open = store.unlocked(l);
  const el = h('button', { class: `node${done ? ' done' : ''}${isNext ? ' next' : ''}${open ? '' : ' locked'}${l.boss ? ' boss' : ''}${l.song && !l.boss ? ' song' : ''}`, 'data-id': l.id, 'aria-label': `${say(l.title)}${done ? `, ${done.stars} כוכבים` : open ? '' : ', נעול'}`, onclick: () => openLesson(l) },
    h('span', { class: 'shape', html: l.boss ? DISC : HEAD }),
    h('span', { class: 'face' }, l.boss ? null : done ? icon('check') : open ? icon('play') : icon('lock')),
    h('span', { class: 'lab' }, h('b', {}, say(l.title)), done ? h('small', { class: 'mini' }, [0, 1, 2].map(i => h('i', { class: i < done.stars ? 'on' : '' }, icon('star')))) : isNext ? h('small', {}, resumeOf(l) ? 'ממשיכים כאן' : 'מתחילים כאן') : l.song ? h('small', {}, 'שיר') : null));
  return el;
}
function openLesson(l: Lesson) {
  const { lessons, worlds } = store.inst, w = worlds[l.world]!;
  const done = store.s.lessons[l.id], back = resumeOf(l), locked = !store.unlocked(l), prev = lessons[lessons.indexOf(l) - 1];
  const here = store.next(), ahead = !!here && lessons.indexOf(l) > lessons.indexOf(here), jumped = store.s.start?.id === l.id;
  let close_ = () => {};
  const play = () => { close_(); void playLesson(l); };
  dialog(close => (close_ = close, [
    h('small', { class: 'soft' }, `פרק ${w.n}, שיעור ${l.index + 1}`), h('h2', {}, say(l.title)), h('p', {}, say(l.about)),
    locked ? h('p', { class: 'soft' }, icon('lock'), ` עוד לא הגעתם לכאן. קודם בתור: ${say(prev!.title)}.`) : null,
    ahead ? h('p', { class: 'soft' }, 'אפשר להמשיך את המסלול מכאן בלי לעשות את הקודמים, או לנגן פעם אחת והמקום שלכם יישמר.') : null,
    done ? h('p', { class: 'soft' }, `השיא: ${Math.round(done.best * 100)}% · ${done.stars} כוכבים`) : null,
    ahead ? h('button', { class: 'go', onclick: () => { store.startFrom(l); play(); } }, 'להתחיל מכאן ולהמשיך') : null,
    h('button', { class: ahead ? 'ghost-b' : 'go', onclick: play }, ahead ? 'רק לנגן פעם אחת' : back ? `להמשיך משלב ${back.step + 1} מתוך ${l.steps.length}` : done ? 'לנגן שוב' : 'מתחילים'),
    back ? h('button', { class: 'ghost-b', onclick: () => { close(); void playLesson(l, false, true); } }, 'מההתחלה') : null,
    jumped ? h('button', { class: 'ghost-b', onclick: () => { close(); store.startFrom(null); } }, 'לבטל את הדילוג לכאן') : null,
  ].filter(Boolean) as Node[]), 'lesson');
  const box = document.querySelector<HTMLElement>('.dlg.lesson');
  box?.style.setProperty('--wbg', w.bg); box?.style.setProperty('--wink', w.ink); box?.style.setProperty('--wacc', w.acc);
}
export function home(): { el: HTMLElement; after: () => void; off: () => void } {
  const WORLDS = store.inst.worlds, next = store.next(), el = h('div', { class: 'path' }), curWorld = next?.world ?? WORLDS.length - 1;
  const secs = WORLDS.map(w => {
    const done = w.lessons.filter(l => store.s.lessons[l.id]).length, stars = w.lessons.reduce((a, l) => a + (store.s.lessons[l.id]?.stars ?? 0), 0), shut = !store.unlocked(w.lessons[0]!);
    const sec = h('section', { class: `world${shut ? ' shut' : ''}`, style: { '--wbg': w.bg, '--wink': w.ink, '--wacc': w.acc }, 'data-w': String(w.n) },
      h('header', {}, h('span', { class: 'wn', 'aria-hidden': 'true' }, String(w.n)), h('div', {}, h('h2', {}, say(w.title)), h('p', {}, say(w.sub)),
        shut && w.n - 2 <= curWorld + 2 ? h('button', { class: 'jump', onclick: () => jump(w) }, 'כבר יודעים את זה? מבחן קפיצה') : done ? h('small', {}, `${done} מתוך ${w.lessons.length} · ${stars} כוכבים`) : null)),
      w.lessons.map(l => nodeFor(l, l === next)));
    el.append(sec);
    return sec;
  });
  let last = 0;
  const layout = () => { const W = el.clientWidth; if (!W || W === last) return; last = W; secs.forEach((s, i) => drawRibbon(s, WORLDS[i]!, W)); };
  const ro = new ResizeObserver(layout); ro.observe(el);
  return {
    el,
    after: () => { layout(); el.querySelector('.node.next')?.scrollIntoView({ block: 'center' }); },
    off: () => ro.disconnect(),
  };
}
function jump(w: World) {
  const boss = store.inst.worlds[w.n - 2]!.lessons.at(-1)!;
  dialog(close => [h('h2', {}, `קפיצה לפרק ${w.n}`), h('p', {}, `מנגנים את "${say(boss.title)}" פעם אחת, בקצב. 75% דיוק פותחים את "${say(w.title)}".`),
    h('button', { class: 'go', onclick: () => { close(); void playLesson(boss, true); } }, 'לנסות'), h('button', { class: 'ghost-b', onclick: close }, 'לא עכשיו')], 'center');
}
