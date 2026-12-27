import { hash, rng, shuffle } from '../music/rng';
import { LESSONS, WORLDS } from './curriculum';
import { type DayRow, dayTotal, type State, streak, totals } from './state';

export interface Quest { id: string; text: string; goal: number; have: number }
const POOL: { id: keyof DayRow; text: (n: number) => string; goals: number[] }[] = [
  { id: 'notes', text: n => `לקרוא נכון ${n} תווים`, goals: [60, 90, 130] },
  { id: 'lessons', text: n => (n === 1 ? 'לסיים שיעור' : `לסיים ${n} שיעורים`), goals: [1, 2, 3] },
  { id: 'combo', text: n => `רצף של ${n} תווים בלי טעות`, goals: [15, 25, 40] },
  { id: 'rush', text: n => `להגיע ל־${n} תווים בספרינט`, goals: [12, 20, 28] },
  { id: 'daily', text: () => 'לנגן את יצירת היום', goals: [1] },
  { id: 'secs', text: n => `לנגן ${n / 60} דקות`, goals: [300, 480, 720] },
  { id: 'pieces', text: n => `לנגן ${n} קטעים בקצב`, goals: [2, 3, 5] },
];
/** Three quests a day, the same on every device, a little harder as the streak grows. */
export function questsFor(s: State, day: string): Quest[] {
  const r = rng(hash(`quests ${day}`)), tier = Math.min(2, Math.floor(streak(s, day) / 5)), d = dayTotal(s, day);
  return shuffle(r, POOL).slice(0, 3).map(q => {
    const goal = q.goals[Math.min(tier, q.goals.length - 1)]!;
    return { id: q.id, text: q.text(goal), goal, have: Math.min(goal, d[q.id]) };
  });
}
export const chestReady = (s: State, day: string) => !s.chests[day] && questsFor(s, day).every(q => q.have >= q.goal);

export interface Badge { id: string; name: string; how: string; got: (s: State) => boolean }
const lessonsDone = (s: State) => LESSONS.filter(l => s.lessons[l.id]).length;
const worldDone = (n: number) => (s: State) => WORLDS[n - 1]!.lessons.every(l => s.lessons[l.id]);
export const BADGES: Badge[] = [
  { id: 'first', name: 'צליל ראשון', how: 'סיימו שיעור אחד', got: s => lessonsDone(s) >= 1 },
  { id: 's3', name: 'שלושה ברצף', how: 'שלושה ימים ברצף', got: s => streak(s) >= 3 },
  { id: 's7', name: 'שבוע מלא', how: 'שבעה ימים ברצף', got: s => streak(s) >= 7 },
  { id: 's30', name: 'חודש שלם', how: 'שלושים יום ברצף', got: s => streak(s) >= 30 },
  { id: 's100', name: 'מאה ימים', how: 'מאה ימים ברצף', got: s => streak(s) >= 100 },
  { id: 'n500', name: 'חמש מאות תווים', how: 'קראו נכון 500 תווים', got: s => totals(s).notes >= 500 },
  { id: 'n3000', name: 'שלושת אלפים', how: 'קראו נכון 3,000 תווים', got: s => totals(s).notes >= 3000 },
  { id: 'n10000', name: 'עשרת אלפים', how: 'קראו נכון 10,000 תווים', got: s => totals(s).notes >= 10000 },
  { id: 'c25', name: 'בלי למצמץ', how: 'רצף של 25 תווים', got: s => totals(s).combo >= 25 },
  { id: 'c60', name: 'מכונה', how: 'רצף של 60 תווים', got: s => totals(s).combo >= 60 },
  { id: 'r20', name: 'אצן', how: '20 תווים בספרינט', got: s => s.rush.best >= 20 },
  { id: 'r40', name: 'ברק', how: '40 תווים בספרינט', got: s => s.rush.best >= 40 },
  { id: 'perfect', name: 'דיוק מושלם', how: 'שיעור בלי אף טעות', got: s => totals(s).perfect >= 1 },
  { id: 'w1', name: 'יוצאים לדרך', how: 'סיימו את פרק 1', got: worldDone(1) },
  { id: 'w4', name: 'שתי ידיים', how: 'סיימו את פרק 4', got: worldDone(4) },
  { id: 'w7', name: 'שחור לבן', how: 'סיימו את פרק 7', got: worldDone(7) },
  { id: 'w12', name: 'פרימה ויסטה', how: 'סיימו את הקונצרט', got: worldDone(12) },
  { id: 'l6', name: 'קורא חופשי', how: 'רמת קריאה 6', got: s => s.reading.rating >= 6 },
  { id: 'l10', name: 'קורא אמן', how: 'רמת קריאה 10', got: s => s.reading.rating >= 10 },
  { id: 'daily7', name: 'שבע יצירות', how: 'שבע יצירות יומיות', got: s => Object.keys(s.dailies).length >= 7 },
];
