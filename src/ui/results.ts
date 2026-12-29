import { audio, buzz } from '../audio/engine';
import { type Badge, chestReady, questsFor } from '../game/challenges';
import { dayKey, dayTotal, RANKS, streak, VOICES } from '../game/state';
import { h, sleep } from './dom';
import { confetti, countUp, dialog, toast } from './fx';
import { icon } from './icons';
import { store } from './store';

export interface Outcome {
  colors: { bg: string; ink: string; acc: string };
  title: string; sub: string; stars?: number; accuracy?: number; big?: string; bigLabel?: string;
  xp: number; combo?: number; ms?: number[]; pass?: boolean; extra?: Node[];
  primary: { label: string; run: () => void }; secondary?: { label: string; run: () => void };
}

/** Bank xp and say what it changed: rank, streak, badges, quests. */
export function award(xp: number) {
  const before = store.rank.i, day = dayKey(), had = dayTotal(store.s, day).xp, goal = store.s.settings.goal;
  const first = had === 0, quests = questsFor(store.s, day).filter(q => q.have >= q.goal).length;
  store.today().xp += xp;
  const badges = store.claimBadges(), after = store.rank;
  // every seventh day of a streak earns another freeze, up to three in hand
  const n = streak(store.s);
  if (first && n > 0 && n % 7 === 0) store.s.freezes.earned[`streak-${day}`] ??= Date.now();
  store.save();
  return { rankUp: after.i > before ? RANKS[after.i]! : null, firstToday: first, goalHit: had < goal && had + xp >= goal, badges, questsNow: questsFor(store.s, day).filter(q => q.have >= q.goal).length - quests };
}

export function results(o: Outcome, gain: ReturnType<typeof award>): HTMLElement {
  const day = dayKey(), xpEl = h('b', {}, '0'), dayXp = dayTotal(store.s, day).xp, goal = store.s.settings.goal, n = streak(store.s);
  const stars = o.stars === undefined ? null : h('div', { class: 'stars', 'aria-label': `${o.stars} כוכבים` }, [0, 1, 2].map(i => h('span', { class: i < o.stars! ? 'on' : '', style: { '--i': String(i) } }, icon('star'))));
  const avg = o.ms?.length ? o.ms.reduce((a, b) => a + b, 0) / o.ms.length / 1000 : 0;
  const facts: [string, string][] = [];
  if (o.accuracy !== undefined) facts.push([`${Math.round(o.accuracy * 100)}%`, 'דיוק']);
  if (o.combo && o.combo >= 5) facts.push([String(o.combo), 'תווים ברצף']);
  if (avg) facts.push([avg.toFixed(1), 'שניות לתו']);
  const news: Node[] = [];
  if (gain.rankUp) { const v = store.id === 'piano' ? VOICES.find(x => x.rank === store.rank.i) : undefined; news.push(h('p', { class: 'news' }, h('b', {}, `דרגה חדשה: ${gain.rankUp.name}`), v ? ` נפתח צליל: ${v.name}` : '')); }
  if (gain.firstToday && n > 1) news.push(h('p', { class: 'news' }, icon('flame'), h('b', {}, `${n} ימים ברצף`)));
  for (const b of gain.badges as Badge[]) news.push(h('p', { class: 'news' }, h('b', {}, `הישג: ${b.name}`), ` ${b.how}`));
  if (gain.goalHit) news.push(h('p', { class: 'news' }, h('b', {}, 'היעד היומי הושלם')));
  const chest = chestReady(store.s, day) ? h('button', { class: 'chest', onclick: (e: Event) => { openChest(); (e.currentTarget as HTMLElement).remove(); } }, icon('chest'), 'שלוש המשימות הושלמו. לפתוח את התיבה') : null;
  const el = h('section', { class: `result${o.pass === false ? ' fail' : ''}`, style: { '--wbg': o.colors.bg, '--wink': o.colors.ink, '--wacc': o.colors.acc } },
    h('div', { class: 'result-in' },
      stars, o.big ? h('div', { class: 'score-big' }, o.big, o.bigLabel ? h('small', {}, o.bigLabel) : null) : null,
      h('h1', {}, o.title), h('p', { class: 'sub' }, o.sub),
      facts.length ? h('dl', { class: 'facts' }, facts.map(([v, k]) => h('div', {}, h('dd', {}, v), h('dt', {}, k)))) : null,
      o.extra ?? null,
      h('div', { class: 'xp' }, h('span', {}, '+', xpEl, ' נקודות'), h('div', { class: 'meter', role: 'img', 'aria-label': `היעד היומי: ${dayXp} מתוך ${goal}` }, h('i', { style: { width: `${Math.min(100, (dayXp / goal) * 100)}%` } })), h('small', {}, dayXp >= goal ? `${dayXp} היום. היעד מאחוריכם` : `${dayXp} מתוך ${goal} להיום`)),
      news, chest,
      h('div', { class: 'go-col' },
        h('button', { class: 'go', onclick: o.primary.run }, o.primary.label),
        o.secondary ? h('button', { class: 'ghost-b', onclick: o.secondary.run }, o.secondary.label) : null)));
  setTimeout(async () => {
    countUp(xpEl, o.xp);
    if (o.pass === false) { audio.sfx('lose'); return; }
    audio.sfx('win'); buzz([20, 40, 20, 40, 60]);
    if ((o.stars ?? 3) >= 2) confetti([o.colors.ink, o.colors.acc, '#ffffff']);
    for (let i = 0; i < (o.stars ?? 0); i++) { await sleep(260); audio.sfx('star', i); }
    (el.querySelector('.go') as HTMLElement | null)?.focus({ preventScroll: true });
  }, 80);
  return el;
}

/** The daily chest: usually points, sometimes a streak freeze. */
export function openChest() {
  const day = dayKey();
  if (!chestReady(store.s, day)) return;
  store.s.chests[day] = Date.now();
  const held = Object.keys(store.s.freezes.earned).length - Object.keys(store.s.freezes.used).length;
  const freeze = held < 3 && Math.random() < 0.35, xp = freeze ? 15 : 20 + Math.floor(Math.random() * 7) * 5;
  if (freeze) store.s.freezes.earned[`chest-${day}`] = Date.now();
  award(xp);
  audio.sfx('chest'); buzz([20, 30, 20, 30, 80]); confetti(['#ffd60a', '#ff5a36', '#2447ff', '#00a897'], 120);
  dialog(close => [h('div', { class: 'chest-open' }, icon(freeze ? 'snow' : 'star')), h('h2', {}, freeze ? 'הקפאת רצף' : `+${xp} נקודות`),
    h('p', {}, freeze ? `יום אחד בלי אימון לא ישבור את הרצף. וגם ${xp} נקודות.` : 'תיבה חדשה מחר, עם שלוש משימות חדשות.'), h('button', { class: 'go', onclick: close }, 'יופי')], 'center');
}
export { toast };
