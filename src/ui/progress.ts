import { badgesFor } from '../game/challenges';
import { dayKey, dayTotal, fluency, RANKS, shiftDay, streak, totals } from '../game/state';
import { parsePitch, type Pitch, pitchId, pitchName } from '../music/pitch';
import type { Score } from '../music/score';
import { h, svgEl } from './dom';
import { icon } from './icons';
import { readingLevel } from './play';
import { Sheet } from './sheet';
import { store } from './store';

const ladder = (from: number, to: number): Pitch[] => Array.from({ length: to - from + 1 }, (_, i) => ({ step: from + i, alter: 0 }));
/** Every white-key note on its staff, coloured by how fluent it is. */
function mastery({ clef, from, to }: { clef: 'G' | 'F'; from: number; to: number }) {
  const ps = ladder(from, to);
  const score: Score = { fifths: 0, time: [ps.length, 4], bpm: 60, staves: clef === 'G' ? 'r' : 'l', clefs: { r: 'G', l: 'F' }, m: [{ r: [], l: [] }] };
  const evs = ps.map(p => ({ p: [p], d: 96 }));
  score.time = [ps.length * 4, 4]; score.m[0]![clef === 'G' ? 'r' : 'l'] = evs;
  const sheet = new Sheet(score, { noTime: true, fit: true, sp: innerWidth < 560 ? 6.2 : 9 });
  const bins = [0, 0, 0, 0];
  ps.forEach((p, i) => { const k = store.s.skills[`${clef}:${pitchId(p)}`], f = fluency(k), c = !k ? 0 : f > 0.72 ? 3 : f > 0.42 ? 2 : 1; bins[c]!++; sheet.mark(`${clef === 'G' ? 'r' : 'l'}0.${i}.0`, `f${c}`); });
  return { sheet, bins, ps };
}

export function progress(): { el: HTMLElement; after: () => void; off: () => void } {
  const s = store.s, t = totals(s), r = store.rank, { worlds, levels, maps } = store.inst, BADGES = badgesFor(worlds, levels.length);
  const sheets = maps.map(mastery), count = (i: number) => sheets.reduce((a, m) => a + m.bins[i]!, 0), solid = count(3), met = count(1) + count(2) + count(3);
  const today = dayKey(), days = Array.from({ length: 84 }, (_, i) => shiftDay(today, i - 83));
  const start = new Date(...(days[0]!.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)) as [number, number, number])).getDay();
  const slow = store.known().filter(k => s.skills[k]).sort((a, b) => fluency(s.skills[a]) - fluency(s.skills[b])).slice(0, 3);
  const el = h('div', { class: 'progress' },
    h('section', { class: 'rankband' }, h('div', {}, h('small', {}, 'הדרגה שלכם'), h('h2', {}, r.name), h('div', { class: 'meter' }, h('i', { style: { width: `${r.part * 100}%` } })), h('p', {}, r.next ? `עוד ${r.next.xp - t.xp} נקודות ל${r.next.name}` : 'אין יותר מהיר מזה')),
      h('ol', { class: 'ranks', 'aria-hidden': 'true' }, RANKS.map((x, i) => h('li', { class: i <= r.i ? 'on' : '', style: { '--i': String(i) } }, x.name)))),
    h('dl', { class: 'facts wide' }, ([[String(streak(s)), 'ימים ברצף'], [t.notes.toLocaleString('he-IL'), 'תווים שקראתם'], [String(Math.round(t.secs / 60)), 'דקות נגינה'], [String(readingLevel()), `רמת קריאה מתוך ${levels.length}`]] as const).map(([v, k]) => h('div', {}, h('dd', {}, v), h('dt', {}, k)))),
    h('h2', { class: 'sec' }, met ? `${solid} תווים כבר יושבים` : 'מפת התווים שלכם'),
    h('p', { class: 'soft' }, met ? 'שחור מלא: מזהים מיד. צבעוני: עוד מהססים. חיוור: עוד לא נפגשתם.' : 'כל תו שתלמדו יתמלא כאן.', slow.length ? ` הכי איטיים: ${slow.map(k => pitchName(parse(k), s.settings.names)).join(', ')}.` : ''),
    h('div', { class: 'maps' }, sheets.map(m => m.sheet.el)),
    s.reading.hist.length > 2 ? [h('h2', { class: 'sec' }, 'רמת הקריאה לאורך הזמן'), chart(s.reading.hist)] : null,
    h('h2', { class: 'sec' }, 'שנים־עשר השבועות האחרונים'),
    h('div', { class: 'cal', role: 'img', 'aria-label': `${t.days} ימי אימון` }, Array(start).fill(0).map(() => h('i', { class: 'pad' })), days.map(k => { const x = dayTotal(s, k).xp; return h('i', { class: s.freezes.used[k] ? 'ice' : `x${!x ? 0 : x < s.settings.goal * 0.5 ? 1 : x < s.settings.goal ? 2 : 3}`, title: `${k.split('-').reverse().join('.')}: ${x} נקודות` }); })),
    h('h2', { class: 'sec' }, `הישגים: ${Object.keys(s.badges).length} מתוך ${BADGES.length}`),
    h('ul', { class: 'badges' }, BADGES.map(b => h('li', { class: s.badges[b.id] ? 'on' : '' }, h('span', { class: 'bd' }, s.badges[b.id] ? icon('star') : icon('lock')), h('strong', {}, b.name), h('small', {}, b.how)))));
  return { el, after: () => scrollTo(0, 0), off: () => sheets.forEach(m => m.sheet.destroy()) };
}
const parse = (k: string) => parsePitch(k.slice(2));

function chart(hist: [number, number][]) {
  const W = 600, H = 150, hs = hist.slice(-60), top = Math.max(3, Math.ceil(Math.max(...hs.map(x => x[1])))), x = (i: number) => 34 + (i / (hs.length - 1)) * (W - 50), y = (v: number) => H - 18 - ((v - 1) / (top - 1)) * (H - 36);
  const grid = Array.from({ length: top }, (_, i) => i + 1).filter(v => top < 7 || v % 2);
  return h('div', { class: 'chart', dir: 'ltr' }, svgEl(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="רמת קריאה">${grid.map(v => `<line x1="34" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}"/><text x="20" y="${y(v) + 5}">${v}</text>`).join('')}<path d="${hs.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')}"/><circle cx="${x(hs.length - 1)}" cy="${y(hs.at(-1)![1])}" r="6"/></svg>`));
}
