import type { GenSpec } from '../music/generate';
import type { Clef } from '../music/pitch';

export type Fig =
  | { k: 'notes'; r?: string; l?: string; keys?: number; labels?: boolean; keyboard?: boolean }  // a row of notes, optionally with the matching piano keys
  | { k: 'keys'; lo: string; hi: string; mark: string }
  | { k: 'score'; r?: string; l?: string; time?: [number, number]; fifths?: number; noTime?: boolean }
  | { k: 'rhythm'; line: string; time?: [number, number] };

export interface QuizQ { q: string; a: string; o: string[]; fig?: Fig }

export type Step =
  | { t: 'card'; title: string; text: string; fig?: Fig }
  | { t: 'find'; pool: string; n: number }
  | { t: 'name'; r?: string; l?: string; n: number }
  | { t: 'read'; r?: string; l?: string; n: number; keys?: number; row?: number }   // "C4+E4" = play together
  | { t: 'move'; clef: Clef; pool: string; n: number; ask: 'dir' | 'kind' | 'size' }
  | { t: 'quiz'; qs: QuizQ[] }
  | { t: 'keysig'; keys: number[]; minor?: boolean; n: number }
  | { t: 'rhythm'; time?: [number, number]; cells: string; bars?: number; bpm: number; must?: string; rounds?: number; ties?: boolean }
  | { t: 'play'; gen: GenSpec; mode: 'wait' | 'tempo'; bpm?: number; hide?: boolean }
  | { t: 'flash'; gen: GenSpec; ms: number; n: number }
  | { t: 'song'; id: string; mode: 'wait' | 'tempo'; speed?: number; hands?: 'r' | 'l'; oct?: number }
  | { t: 'finger'; pool: string; n: number };   // trumpet: see a note, choose its valves

export interface Lesson { id: string; title: string; about: string; steps: Step[]; boss?: boolean; song?: string; guide?: boolean; world: number; index: number }
export interface World { n: number; title: string; sub: string; bg: string; ink: string; acc: string; lessons: Lesson[] }

export const card = (title: string, text: string, fig?: Fig): Step => ({ t: 'card', title, text, fig });
export const read = (n: number, r?: string, l?: string, x: { keys?: number; row?: number } = {}): Step => ({ t: 'read', n, r, l, ...x });
export const name = (n: number, r?: string, l?: string): Step => ({ t: 'name', n, r, l });
export const wait = (gen: GenSpec): Step => ({ t: 'play', gen, mode: 'wait' });
export const tempo = (gen: GenSpec, bpm?: number, hide?: boolean): Step => ({ t: 'play', gen, mode: 'tempo', bpm, hide });
export const rhythm = (cells: string, bpm: number, x: Partial<Extract<Step, { t: 'rhythm' }>> = {}): Step => ({ t: 'rhythm', cells, bpm, ...x });
export const quiz = (...qs: QuizQ[]): Step => ({ t: 'quiz', qs });
export const song = (id: string, mode: 'wait' | 'tempo', x: { speed?: number; hands?: 'r' | 'l'; oct?: number } = {}): Step => ({ t: 'song', id, mode, ...x });
export type Draft = Omit<Lesson, 'world' | 'index' | 'id'>;
export type WorldDraft = Omit<World, 'n' | 'lessons'> & { lessons: Draft[] };
export const L = (title: string, about: string, ...steps: Step[]): Draft => ({ title, about, steps });
export const S = (id: string, title: string, about: string, ...steps: Step[]): Draft => ({ title, about, steps, song: id });
export const B = (id: string, title: string, about: string, ...steps: Step[]): Draft => ({ title, about, steps, song: id, boss: true });

// ---- building blocks the lessons share
const G3: GenSpec = { hands: 'r', bars: 4, r: ['C4', 'E4'], leap: 1, cells: 'q q q h' };
const G5: GenSpec = { hands: 'r', bars: 4, r: ['C4', 'G4'], leap: 2, cells: 'q q q h' };
const L5: GenSpec = { hands: 'l', bars: 4, l: ['C3', 'G3'], leap: 2, cells: 'q q q h' };
const B5: GenSpec = { hands: 'both', bars: 4, r: ['C4', 'G4'], l: ['C3', 'G3'], leap: 2, cells: 'q q q h', lh: ['held'] };
const E5: GenSpec = { hands: 'r', bars: 4, r: ['C4', 'G4'], leap: 2, cells: 'q ee ee h', must: 'ee' };
const FULL: GenSpec = { hands: 'both', bars: 8, r: ['C4', 'F5'], l: ['G2', 'C4'], leap: 3, cells: 'q q ee ee h', lh: ['half', 'melody'] };
const KEY = (keys: number[]): GenSpec => ({ hands: 'both', bars: 8, keys, r: ['D4', 'E5'], l: ['G2', 'C4'], leap: 3, cells: 'q q ee ee h', lh: ['held', 'half'] });
const CH: GenSpec = { hands: 'both', bars: 8, keys: [0, 1, -1], r: ['D4', 'E5'], l: ['A2', 'C4'], leap: 3, cells: 'q q ee h', lh: ['chords'] };
const RH: GenSpec = { hands: 'both', bars: 4, r: ['C4', 'D5'], l: ['G2', 'C4'], leap: 3, cells: 'q', lh: ['half', 'chords'] };
const WIDE: GenSpec = { hands: 'both', bars: 8, keys: [0, 1, -1], r: ['G3', 'C6'], l: ['C2', 'E4'], leap: 5, cells: 'q ee ee h', lh: ['octave', 'broken'] };

const DRAFTS: WorldDraft[] = [
  {
    title: 'הצלילים הראשונים', sub: 'שלושה תווים, יד אחת, מנגינה אמיתית', bg: '#2447ff', ink: '#ffffff', acc: '#ffd60a',
    lessons: [
      L('מפת הקלידים', 'איפה נמצא {C}, ואיך לא הולכים לאיבוד בין 88 קלידים',
        card('השחורים הם המפה', 'הקלידים השחורים מסודרים בזוגות ובשלישיות. הלבן שממש לפני כל זוג שחורים הוא {C}.', { k: 'keys', lo: 'C4', hi: 'B5', mark: 'C4 C5' }),
        { t: 'find', pool: 'C4 C5', n: 4 },
        card('שלושה שכנים', 'מ{C} הולכים ימינה: {C}, {D}, {E}. שלושתם יושבים סביב זוג השחורים.', { k: 'keys', lo: 'C4', hi: 'B4', mark: 'C4 D4 E4' }),
        { t: 'find', pool: 'C4 D4 E4', n: 9 }),
      L('חמישה קווים', 'איך קליד הופך לנקודה על הנייר',
        card('הדף הוא תמונה של המקלדת', 'תו גבוה יותר על החמשה הוא קליד ימני יותר. {C} יושב על קו קטן משלו מתחת לחמשה, {D} תלוי מתחתיה, {E} על הקו הראשון.', { k: 'notes', r: 'C4 D4 E4', labels: true, keyboard: true }),
        name(6, 'C4 D4 E4'),
        read(12, 'C4 D4 E4')),
      L('למעלה, למטה, במקום', 'הסוד של קוראים מהירים: לא לזהות כל תו, לראות תנועה',
        card('הסתכלו על הכיוון', 'מי שקורא מהר כמעט לא חושב על שמות. הוא רואה: עלה בצעד, ירד בצעד, חזר על עצמו. והיד הולכת אחרי הצורה.', { k: 'notes', r: 'C4 D4 E4 E4 D4 C4' }),
        { t: 'move', clef: 'G', pool: 'C4 D4 E4', n: 8, ask: 'dir' },
        read(12, 'C4 D4 E4'),
        wait({ ...G3, cells: 'q' })),
      L('כמה זמן מחזיקים', 'רבע, חצי ושלם, וההבדל ביניהם',
        card('צורת התו היא האורך שלו', 'ראש מלא עם רגל: רבע, פעימה אחת. ראש חלול עם רגל: חצי, שתי פעימות. ראש חלול בלי רגל: שלם, ארבע פעימות.', { k: 'rhythm', line: 'B4q B4q B4h | B4w' }),
        quiz(
          { q: 'כמה פעימות נמשך התו הזה?', a: '2', o: ['1', '2', '4'], fig: { k: 'score', r: 'D4h', noTime: true } },
          { q: 'וזה?', a: '1', o: ['1', '2', '4'], fig: { k: 'score', r: 'E4q', noTime: true } },
          { q: 'וזה?', a: '4', o: ['1', '2', '4'], fig: { k: 'score', r: 'C4w', noTime: true } }),
        card('עכשיו עם הפעימה', 'תשמעו ספירה של ארבע ואז מתחילים. הקישו על כל קליד שתרצו, רק בזמן הנכון. לתו ארוך מקישים פעם אחת ומחזיקים.'),
        rhythm('q q h', 72, { bars: 2, rounds: 3 })),
      L('לא עוצרים', 'הכלל היחיד של קריאה מהדף: ממשיכים גם אחרי טעות',
        card('כלל הזהב', 'בקריאה ראשונה לא חוזרים לתקן. טעיתם? מצוין, התו הבא כבר כאן. הרגל הזה שווה יותר מכל תרגיל.'),
        wait(G3), tempo(G3, 60), tempo(G3, 66)),
      B('buns', 'לחמניות חמות', 'השיר הראשון שלכם מהדף',
        song('buns', 'wait'), song('buns', 'tempo', { speed: 0.8 }), song('buns', 'tempo')),
    ],
  },
  {
    title: 'חמש אצבעות', sub: 'כל אצבע והקליד שלה', bg: '#ff5a36', ink: '#1c0803', acc: '#ffffff',
    lessons: [
      L('{F} ו{G}', 'משלימים את עמדת חמש האצבעות',
        card('שני תווים חדשים', '{F} יושב ברווח הראשון. {G} על הקו השני, בדיוק הקו שמפתח סול מסתלסל סביבו. זה העוגן שלכם לכל החיים.', { k: 'notes', r: 'E4 F4 G4', labels: true, keyboard: true }),
        name(8, 'E4 F4 G4'), read(12, 'E4 F4 G4'), read(12, 'C4 D4 E4 F4 G4')),
      L('צעד או קפיצה', 'מקו לרווח זה צעד. מקו לקו זו קפיצה',
        card('מדלגים על קליד', 'קו ורווח שכנים: קלידים שכנים. מקו לקו, או מרווח לרווח: מדלגים על קליד אחד, וגם על אצבע אחת.', { k: 'notes', r: 'C4 D4 C4 E4 G4', keyboard: true }),
        { t: 'move', clef: 'G', pool: 'C4 D4 E4 F4 G4', n: 8, ask: 'kind' },
        read(12, 'C4 E4 G4 D4 F4'),
        wait({ ...G5, cells: 'q', fav: 2 })),
      L('גם שקט הוא מוזיקה', 'הפסקות: סופרים אותן בדיוק כמו צלילים',
        card('סימני הפסקה', 'לכל אורך יש שתיקה משלו: רבע, חצי ושלם. בהפסקה היד נחה, אבל הספירה ממשיכה.', { k: 'rhythm', line: 'B4q Rq B4q Rq | B4h Rh' }),
        rhythm('q q h qr', 76, { bars: 2, must: 'qr', rounds: 3 }),
        tempo({ ...G5, cells: 'q q h qr', must: 'qr' }, 66)),
      L('שלוש פעימות', 'משקל: כמה פעימות יש בכל תיבה',
        card('המספרים בהתחלה', 'המספר העליון אומר כמה פעימות בתיבה. 4 זה מארש, 3 זה ואלס. נקודה אחרי תו מאריכה אותו בחצי, אז חצי עם נקודה ממלא תיבה שלמה של שלוש.', { k: 'score', r: 'C4q E4q G4q | E4h.', time: [3, 4] }),
        rhythm('q q h', 84, { time: [3, 4], bars: 2, rounds: 2 }),
        tempo({ ...G5, time: [[3, 4]], cells: 'q q h' }, 72),
        tempo({ ...G5, time: [[3, 4]], cells: 'q q h' }, 80)),
      L('מבט קדימה', 'העין תמיד לפני האצבעות',
        card('צילום בעיניים', 'תראו תיבה לכמה שניות, ואז היא תיעלם. נגנו אותה מהזיכרון. ככה מאמנים את העין לקלוט קבוצה שלמה ולא תו בודד.'),
        { t: 'flash', gen: { ...G5, cells: 'q' }, ms: 4000, n: 3 },
        card('התווים נעלמים', 'עכשיו כל תיבה תיעלם ברגע שהגעתם אליה. אין ברירה אלא להסתכל קדימה.'),
        tempo(G5, 60, true)),
      S('clair', 'לאור הירח', 'שיר לדרך, לפני השיר הגדול', song('clair', 'wait'), song('clair', 'tempo')),
      B('yonatan', 'יונתן הקטן', 'השיר שכולם מכירים, הפעם מהדף',
        song('yonatan', 'wait'), song('yonatan', 'tempo', { speed: 0.8 }), song('yonatan', 'tempo')),
    ],
  },
  {
    title: 'יד שמאל נכנסת', sub: 'מפתח פה והצד הנמוך של הפסנתר', bg: '#ffc914', ink: '#17130a', acc: '#e4005c',
    lessons: [
      L('מפתח פה', 'שפה חדשה, אותו היגיון',
        card('שתי הנקודות', 'במפתח הזה שתי הנקודות עוטפות קו אחד, והקו הזה הוא {F}. ממנו סופרים לשאר.', { k: 'notes', l: 'E3 F3 G3', labels: true, keyboard: true }),
        name(8, undefined, 'E3 F3 G3'), read(12, undefined, 'E3 F3 G3')),
      L('עמדת {C} בשמאל', 'חמש אצבעות גם ליד שמאל',
        card('{C} ברווח השני', 'הזרת על {C}, האגודל על {G}. הכיוונים אותו דבר: למעלה בדף זה ימינה בקלידים.', { k: 'notes', l: 'C3 D3 E3 F3 G3', labels: true, keyboard: true }),
        name(8, undefined, 'C3 D3 E3'), read(12, undefined, 'C3 D3 E3'), read(14, undefined, 'C3 D3 E3 F3 G3')),
      L('תנועה בבאס', 'צעדים וקפיצות ביד שמאל',
        { t: 'move', clef: 'F', pool: 'C3 D3 E3 F3 G3', n: 8, ask: 'kind' },
        wait({ ...L5, cells: 'q', fav: 2 }), tempo(L5, 63), tempo(L5, 69)),
      L('שני מפתחות', 'מחליפים שפה בלי להתבלבל',
        card('החמשה הכפולה', 'למעלה יד ימין, למטה יד שמאל. לפני כל תו: באיזו חמשה הוא נמצא?', { k: 'notes', r: 'C4 E4 G4', l: 'C3 E3 G3', labels: true, keyboard: true }),
        read(12, 'C4 E4 G4', 'C3 F3 G3'), read(18, 'C4 D4 E4 F4 G4', 'C3 D3 E3 F3 G3')),
      L('שמאל לבד בבמה', 'קצב, הפסקות וזיכרון ביד שמאל',
        rhythm('q q h qr', 80, { bars: 2, must: 'qr' }),
        { t: 'flash', gen: { ...L5, cells: 'q' }, ms: 4000, n: 3 },
        tempo({ ...L5, cells: 'q q h qr' }, 69)),
      B('mary', 'למרי היה טלה', 'מנגינה שלמה, כולה ביד שמאל',
        song('mary', 'wait'), song('mary', 'tempo', { speed: 0.8 }), song('mary', 'tempo')),
    ],
  },
  {
    title: 'שתי ידיים', sub: 'הרגע שבו זה מתחיל להישמע כמו פסנתר', bg: '#00a897', ink: '#021d1a', acc: '#ffffff',
    lessons: [
      L('מסירות', 'הידיים מתחלפות, הפעימה לא',
        card('להעביר את המנגינה', 'יד אחת מסיימת, השנייה ממשיכה. בזמן שיד אחת מנגנת, השנייה כבר מתכוננת מעל הקליד הבא שלה.'),
        wait({ ...B5, hands: 'alt' }), tempo({ ...B5, hands: 'alt', bars: 8 }, 63)),
      L('מלמטה למעלה', 'שני תווים באותו קו אנכי מנוגנים יחד',
        card('קוראים כמו מגדל', 'כשתו נמצא מעל תו, מנגנים אותם יחד. קראו קודם את הנמוך ואז את הגבוה.', { k: 'score', r: 'C4h E4h | G4w', l: 'C3h C3h | C3w' }),
        read(10, 'C4 E4 G4', 'C3 C3 G3'),
        wait({ ...B5, cells: 'h', lh: ['half'] })),
      L('שמאל מחזיקה', 'צליל ארוך למטה, מנגינה למעלה',
        wait(B5), tempo(B5, 60), tempo({ ...B5, time: [[3, 4]] }, 66)),
      L('עוגנים', 'שלושה תווים שמזהים בלי לחשוב, וכל השאר לידם',
        card('שלושת העוגנים', '{C} האמצעי, {G} של מפתח סול ו{F} של מפתח פה. מכל תו אחר תמיד יש עוגן קרוב, צעד או שניים.', { k: 'notes', r: 'C4 G4', l: 'F3', labels: true, keyboard: true }),
        read(24, 'C4 D4 E4 F4 G4', 'C3 D3 E3 F3 G3'),
        tempo({ ...B5, lh: ['half'] }, 63)),
      L('ביחד ובקצב', 'שתי ידיים, פעימה אחת, בלי לעצור',
        tempo({ ...B5, bars: 8 }, 66), tempo({ ...B5, bars: 8, lh: ['half'] }, 66), tempo({ ...B5, lh: ['half'] }, 60, true)),
      B('ode1', 'אודה לשמחה', 'בטהובן, בשתי ידיים',
        song('ode1', 'wait'), song('ode1', 'tempo', { hands: 'r' }), song('ode1', 'tempo', { speed: 0.75 }), song('ode1', 'tempo')),
    ],
  },
  {
    title: 'שמיניות', sub: 'כשהמוזיקה מתחילה לרוץ', bg: '#ff93b8', ink: '#2c0615', acc: '#c5003a',
    lessons: [
      L('שניים ברבע', 'קורה מחברת, שני צלילים בפעימה',
        card('סופרים: אחת־ו־שתיים־ו', 'שתי שמיניות מחוברות בקורה נכנסות בפעימה אחת. הראשונה על הפעימה, השנייה בדיוק באמצע.', { k: 'rhythm', line: 'B4q B4e B4e B4q B4e B4e' }),
        rhythm('q q ee', 69, { bars: 2, must: 'ee', rounds: 3 }), tempo(E5, 60)),
      L('שמיניות על המקלדת', 'שתי הידיים מתרגלות',
        wait(E5), tempo({ ...L5, cells: 'q ee ee h', must: 'ee' }, 60), tempo({ ...E5, bars: 8 }, 69)),
      L('ליווי מתחת לשמיניות', 'מנגינה מהירה, בסיס רגוע',
        wait({ ...B5, cells: 'q ee ee h', must: 'ee' }), tempo({ ...B5, cells: 'q ee ee h', bars: 8 }, 63), tempo({ ...B5, cells: 'q ee ee h', bars: 8, lh: ['half'] }, 66)),
      L('הנקודה', 'רבע עם נקודה והשמינית שאחריו',
        card('נקודה מוסיפה חצי', 'רבע עם נקודה הוא פעימה וחצי. השמינית שאחריו נופלת על ה"ו" של הפעימה השנייה.', { k: 'rhythm', line: 'B4q. B4e B4q B4q' }),
        rhythm('q ee qe qe', 69, { bars: 2, must: 'qe', rounds: 3 }),
        tempo({ ...G5, cells: 'q ee qe h', must: 'qe' }, 63)),
      L('קשת מאריכה', 'שני תווים, הקשה אחת',
        card('קשת בין אותו תו', 'כשקשת מחברת שני תווים זהים, מקישים רק על הראשון ומחזיקים גם את הזמן של השני.', { k: 'score', r: 'E4q G4h.~ | G4h E4h' }),
        quiz(
          { q: 'כמה פעמים מקישים?', a: '3', o: ['3', '4', '5'], fig: { k: 'score', r: 'C4q D4h.~ | D4h E4h' } },
          { q: 'כמה פעימות נמשך הצליל האחרון?', a: '6', o: ['2', '4', '6'], fig: { k: 'score', r: 'E4h G4h~ | G4w' } }),
        rhythm('q ee qe h', 76, { bars: 3, ties: true, rounds: 2 }), tempo({ ...E5, cells: 'q ee h q', must: undefined, bars: 8, tie: 0.8 }, 66)),
      S('jingle', 'ג׳ינגל בלס', 'שמיניות ונקודות בתוך שיר', song('jingle', 'wait'), song('jingle', 'tempo', { hands: 'r' }), song('jingle', 'tempo')),
      B('ode2', 'אודה לשמחה, המלאה', 'עם המקצב האמיתי של בטהובן',
        song('ode2', 'wait'), song('ode2', 'tempo', { hands: 'r' }), song('ode2', 'tempo', { speed: 0.8 }), song('ode2', 'tempo')),
    ],
  },
  {
    title: 'החמשה כולה', sub: 'יוצאים מחמש האצבעות', bg: '#5a2be0', ink: '#ffffff', acc: '#c4ff4d',
    lessons: [
      L('מעל {G}', '{A}, {B} ו{C} הגבוה',
        card('העוגן החדש', '{C} הגבוה יושב ברווח השלישי, octave שלם מעל {C} האמצעי.', { k: 'notes', r: 'G4 A4 B4 C5', labels: true, keyboard: true }),
        name(8, 'G4 A4 B4 C5'), read(14, 'G4 A4 B4 C5'), read(12, 'C4 E4 G4 A4 B4 C5')),
      L('קצה החמשה', '{D}, {E} ו{F} למעלה',
        card('עד הקו העליון', '{F} הגבוה יושב על הקו החמישי. ארבעת הרווחים מלמטה: {F}, {A}, {C}, {E}.', { k: 'notes', r: 'C5 D5 E5 F5 G5', labels: true, keyboard: true }),
        name(8, 'C5 D5 E5 F5'), read(14, 'C5 D5 E5 F5 G5'), read(16, 'F4 A4 C5 E5 G4 B4 D5 F5')),
      L('הבאס יורד', '{G}, {A} ו{B} הנמוכים',
        card('הקו התחתון', '{G} הנמוך יושב על הקו הראשון של מפתח פה.', { k: 'notes', l: 'G2 A2 B2 C3', labels: true, keyboard: true }),
        name(8, undefined, 'G2 A2 B2 C3'), read(14, undefined, 'G2 A2 B2 C3'), read(14, undefined, 'G2 B2 D3 F3 A2 C3 E3 G3')),
      L('האמצע', 'המקום שבו שתי החמשות נפגשות',
        card('{C} אחד, שתי דרכים לכתוב', '{C} האמצעי תלוי בין החמשות: קו קטן מתחת לעליונה, או קו קטן מעל התחתונה. אותו קליד בדיוק.', { k: 'notes', r: 'C4 D4', l: 'A3 B3 C4', labels: true, keyboard: true }),
        read(14, undefined, 'G3 A3 B3 C4'), read(18, 'C4 D4 E4', 'A3 B3 C4')),
      L('למדוד מרחקים', 'second, third, fourth, fifth',
        card('מרווח הוא צורה', 'קו לרווח הסמוך: second. קו לקו הסמוך: third. קו לרווח שאחריו: fourth. קו לקו שאחריו: fifth. כשהצורה מוכרת, היד יודעת לאן ללכת.', { k: 'notes', r: 'E4 F4 E4 G4 E4 A4 E4 B4', keyboard: true }),
        { t: 'move', clef: 'G', pool: 'C4 D4 E4 F4 G4 A4 B4 C5 D5', n: 10, ask: 'size' },
        wait({ hands: 'r', bars: 4, r: ['C4', 'E5'], leap: 4, fav: 3, cells: 'q' }), tempo({ hands: 'r', bars: 8, r: ['C4', 'F5'], leap: 4, cells: 'q q h ee' }, 66)),
      S('frere', 'אחינו יעקב', 'קאנון לשתי ידיים', song('frere', 'wait'), song('frere', 'tempo', { speed: 0.8 }), song('frere', 'tempo')),
      L('הכול ביחד', 'כל החמשה הכפולה, בקצב',
        read(24, 'C4 E4 G4 A4 B4 C5 D5 E5 F5', 'G2 A2 B2 C3 E3 F3 A3 C4'), tempo(FULL, 60), tempo({ ...FULL, time: [[3, 4]] }, 66)),
      B('twinkle', 'נצנץ כוכב קטן', 'שתי ידיים עצמאיות', song('twinkle', 'wait'), song('twinkle', 'tempo', { speed: 0.8 }), song('twinkle', 'tempo')),
    ],
  },
  {
    title: 'הקלידים השחורים', sub: 'דיאז, במול וסימני מפתח', bg: '#c8102e', ink: '#ffffff', acc: '#ffd9a0',
    lessons: [
      L('דיאז', 'חצי צעד ימינה',
        card('סולמית לפני התו', 'דיאז מרים את התו לקליד הצמוד מימין, בדרך כלל שחור. הוא תקף עד סוף התיבה.', { k: 'notes', r: 'F4 F#4 C5 C#5', labels: true, keyboard: true }),
        name(6, 'F4 F#4 C5 C#5'), read(14, 'F4 F#4 G4 C5 C#5 G#4 A4'), wait({ ...G5, r: ['C4', 'C5'], cells: 'q', chroma: 1 })),
      L('במול ובקר', 'חצי צעד שמאלה, והדרך לבטל',
        card('במול מוריד, בקר מבטל', 'במול לוקח את הקליד הצמוד משמאל. בקר מחזיר את התו ללבן הרגיל שלו.', { k: 'score', r: 'B4q Bb4q Bn4q A4q', noTime: true }),
        quiz(
          { q: 'מה עושה הסימן השני?', a: 'מחזיר ללבן', o: ['מעלה עוד חצי צעד', 'מחזיר ללבן', 'חוזר על התו'], fig: { k: 'score', r: 'F#4q G4q Fn4q', noTime: true } }),
        read(14, 'B4 Bb4 A4 E4 Eb4 D4 Ab4 G4'), read(14, undefined, 'B2 Bb2 E3 Eb3 F3 F#3')),
      L('{G} מז׳ור', 'דיאז אחד בהתחלה ששולט על הכול',
        card('סימן מפתח', 'במקום לכתוב דיאז בכל פעם, כותבים אותו פעם אחת בתחילת השורה. כאן כל {F}, בכל גובה, הוא {F#}.', { k: 'score', r: 'G4q A4q B4q C5q | D5q E5q F#5q G5q', fifths: 1 }),
        read(14, 'D4 F#4 G4 B4 D5 F#5 E4 A4', undefined, { keys: 1 }), wait(KEY([1])), tempo(KEY([1]), 63)),
      L('{F} מז׳ור', 'במול אחד: {Bb}',
        card('רק {Bb}', 'במול יחיד בתחילת השורה: כל {B} מנוגן כ{Bb}.', { k: 'score', r: 'F4q G4q A4q Bb4q | C5q D5q E5q F5q', fifths: -1 }),
        read(14, 'F4 A4 Bb4 C5 D5 G4 E4', undefined, { keys: -1 }), wait(KEY([-1])), tempo(KEY([-1]), 63)),
      S('grace', 'אמייזינג גרייס', 'סול מז׳ור במשקל שלושה', song('grace', 'wait'), song('grace', 'tempo', { hands: 'r' }), song('grace', 'tempo')),
      L('הפתעות בדרך', 'סימני היתק בתוך קטע שלם',
        tempo({ ...KEY([1, -1, 0]), chroma: 0.6 }, 60), tempo({ ...KEY([1, -1, 0]), chroma: 0.6, lh: ['melody'] }, 60), { t: 'keysig', keys: [0, 1, -1], n: 5 }),
      B('minuet', 'מינואט בסול מז׳ור', 'מהמחברת של אנה מגדלנה באך', song('minuet', 'wait'), song('minuet', 'tempo', { hands: 'r', speed: 0.8 }), song('minuet', 'tempo', { speed: 0.7 }), song('minuet', 'tempo')),
    ],
  },
  {
    title: 'אקורדים', sub: 'לקרוא שלושה תווים כמו מילה אחת', bg: '#9fd6ff', ink: '#05233c', acc: '#ff3b30',
    lessons: [
      L('זוגות', 'third ו־fifth ביד אחת',
        card('שני תווים על רגל אחת', 'third: שני קווים סמוכים או שני רווחים סמוכים. fifth: בדיוק אותו דבר, עם אחד חסר באמצע.', { k: 'notes', r: 'C4+E4 C4+G4 E4+G4 D4+F4', keyboard: true }),
        read(12, 'C4+E4 D4+F4 E4+G4 F4+A4 G4+B4'), read(12, undefined, 'C3+G3 D3+A3 G2+D3 F2+C3 A2+E3')),
      L('איש שלג', 'משולש במצב יסוד',
        card('שלושה כדורים', 'קו קו קו, או רווח רווח רווח: משולש. מספיק לקרוא את התחתון, השאר בא לבד.', { k: 'notes', r: 'C4+E4+G4 F4+A4+C5 G4+B4+D5', keyboard: true }),
        read(12, 'C4+E4+G4 D4+F4+A4 E4+G4+B4 F4+A4+C5 G4+B4+D5'), read(12, undefined, 'C3+E3+G3 F2+A2+C3 G2+B2+D3 A2+C3+E3 F3+A3+C4')),
      L('היפוכים', 'אותם צלילים, סדר אחר',
        card('חפשו את הרווח', 'בהיפוך יש fourth בתוך האקורד, ורואים חור. התו שמעל החור הוא היסוד, זה שנותן לאקורד את שמו.', { k: 'notes', r: 'C4+E4+G4 E4+G4+C5 G4+C5+E5', keyboard: true }),
        read(12, 'C4+E4+G4 E4+G4+C5 C4+F4+A4 D4+G4+B4 B3+D4+G4'), read(12, undefined, 'C3+E3+G3 C3+F3+A3 B2+D3+G3 E3+G3+C4')),
      L('ליווי באקורדים', 'שמאל עוטפת, ימין שרה',
        wait(CH), tempo(CH, 60), tempo({ ...CH, lh: ['chords2'] }, 66)),
      L('אקורד שבור', 'אותו משולש, צליל אחרי צליל',
        card('לראות אקורד, לנגן תווים', 'כשתווים מטפסים בקפיצות שוות, זה אקורד שהתפרק. הניחו את כל היד במקום מראש.', { k: 'score', r: 'E4w | F4w', l: 'C3q E3q G3q E3q | C3q F3q A3q F3q' }),
        wait({ ...CH, lh: ['broken'], bars: 4 }), tempo({ ...CH, lh: ['broken'] }, 63), tempo({ ...CH, lh: ['oom'] }, 66)),
      S('lullaby', 'שיר ערש', 'ואלס עדין של ברהמס', song('lullaby', 'wait'), song('lullaby', 'tempo', { hands: 'r' }), song('lullaby', 'tempo')),
      B('saints', 'כשהקדושים צועדים', 'ניו אורלינס, עם אקורדים מלאים', song('saints', 'wait'), song('saints', 'tempo', { speed: 0.75 }), song('saints', 'tempo')),
    ],
  },
  {
    title: 'מינור וסולמות', sub: 'צבעים חדשים, יותר סימנים', bg: '#ff9a1f', ink: '#231000', acc: '#0b3bd9',
    lessons: [
      L('שני דיאזים', '{D} מז׳ור',
        card('{F#} ו{C#}', 'הטריק לזיהוי: הדיאז האחרון יושב חצי צעד מתחת לשם הסולם.', { k: 'score', r: 'D4q E4q F#4q G4q | A4q B4q C#5q D5q', fifths: 2 }),
        read(14, 'D4 F#4 A4 C#5 D5 E4 F#5', undefined, { keys: 2 }), wait({ ...KEY([2]), bars: 4 }), tempo(KEY([2]), 63)),
      L('שני במולים', '{Bb} מז׳ור',
        card('{Bb} ו{Eb}', 'הטריק לבמולים: הבמול הלפני אחרון הוא שם הסולם.', { k: 'score', r: 'Bb4q C5q D5q Eb5q | F5q Eb5q D5q Bb4q', fifths: -2 }),
        read(14, 'D4 Eb4 F4 Bb4 C5 D5 Eb5', undefined, { keys: -2 }), wait({ ...KEY([-2]), bars: 4 }), tempo(KEY([-2]), 63)),
      L('מינור', 'אותו סימן מפתח, בית אחר',
        card('הצד העצוב של אותו סולם', 'לכל סימן מפתח יש מז׳ור ומינור. המינור מתחיל שלושה חצאי צעדים מתחת. חפשו על מה הקטע נגמר, ודיאז מפתיע על הצליל השביעי.', { k: 'score', r: 'A4q B4q C5q D5q | E5q D5q C5q G#4q | A4w' }),
        wait({ ...KEY([0]), minor: true, bars: 4 }), tempo({ ...KEY([0, -1, 1]), minor: true }, 63), tempo({ ...KEY([0, -1, 1]), minor: true, lh: ['chords2'] }, 63)),
      L('שלושה סימנים', '{A} מז׳ור ו{Eb} מז׳ור',
        read(14, 'A4 C#5 E5 G#4 F#4 D5', undefined, { keys: 3 }), read(14, 'Eb4 G4 Ab4 Bb4 C5 Eb5', undefined, { keys: -3 }), tempo(KEY([3, -3]), 60)),
      L('סולם במבט אחד', 'לזהות את הסולם לפני שמתחילים',
        { t: 'keysig', keys: [0, 1, 2, 3, -1, -2, -3], n: 8 }, { t: 'keysig', keys: [0, 1, 2, -1, -2, -3], minor: true, n: 6 }),
      L('סיבוב סולמות', 'כל קטע בסולם אחר',
        tempo({ ...KEY([2, -2, 3, -3]), minor: 'mix' }, 66), tempo({ ...KEY([2, -2, 3, -3]), minor: 'mix', lh: ['chords2'] }, 63), tempo({ ...KEY([1, -1, 2, -2]), minor: 'mix', lh: ['melody'], chroma: 0.3 }, 63)),
      B('hatikva', 'התקווה', 'רה מינור, עם אקורדים', song('hatikva', 'wait'), song('hatikva', 'tempo', { hands: 'r' }), song('hatikva', 'tempo', { speed: 0.8 }), song('hatikva', 'tempo')),
    ],
  },
  {
    title: 'מקצבים', sub: 'חלקי שש־עשרה, סינקופות ושש שמיניות', bg: '#141414', ink: '#ffffff', acc: '#ff3d6e',
    lessons: [
      L('ארבעה בפעימה', 'שתי קורות, צליל כפול במהירות',
        card('שתי קורות', 'ארבעה חלקי שש־עשרה בפעימה אחת. ספרו: אחת־אי־ו־אה.', { k: 'rhythm', line: 'B4q B4s B4s B4s B4s B4e B4e B4q' }),
        rhythm('q ee ssss', 60, { bars: 2, must: 'ssss', rounds: 3 }), tempo({ ...RH, cells: 'q ee ssss', must: 'ssss', leap: 2 }, 50)),
      L('תערובות', 'שמינית ושני חלקי שש־עשרה',
        card('ארוך קצר קצר', 'שמינית ושתי מהירות, או הפוך. הקורה השנייה מראה איפה המהירות.', { k: 'rhythm', line: 'B4e B4s B4s B4s B4s B4e B4q B4q' }),
        rhythm('q ess sse ee', 60, { bars: 2, must: 'ess', rounds: 3 }), tempo({ ...RH, cells: 'q ess sse ee', must: 'sse' }, 52)),
      L('ריקוד מנוקד', 'שמינית עם נקודה וחלק שש־עשרה',
        card('קופץ', 'שלושה רבעים של פעימה ואז רבע מהיר, צמוד לפעימה הבאה. זה המקצב של מארשים והמנונים.', { k: 'rhythm', line: 'B4e. B4s B4e. B4s B4q B4q' }),
        rhythm('q des des ee', 63, { bars: 2, must: 'des', rounds: 3 }), tempo({ ...RH, cells: 'q des ee', must: 'des' }, 56)),
      L('סינקופה', 'הדגש בורח מהפעימה',
        card('קצר ארוך קצר', 'הצליל הארוך מתחיל על ה"ו" ונמשך מעל הפעימה. שמרו על ספירה פנימית יציבה.', { k: 'rhythm', line: 'B4e B4q B4e B4q B4q' }),
        rhythm('q ee syn syn', 72, { bars: 2, must: 'syn', rounds: 3 }), tempo({ ...RH, cells: 'q ee syn h', must: 'syn' }, 66)),
      L('שלושה בשניים', 'טריולות',
        card('הספרה 3', 'שלושה צלילים שווים בפעימה אחת. אמרו "שוֹ־קוֹ־לָד" על כל פעימה.', { k: 'rhythm', line: 'B4q B4t B4t B4t B4q B4e B4e' }),
        rhythm('q tri tri ee', 63, { bars: 2, must: 'tri', rounds: 3 }), tempo({ ...RH, cells: 'q tri ee', must: 'tri' }, 56)),
      L('שש שמיניות', 'שתי פעימות גדולות, שלוש בכל אחת',
        card('מתנדנדים', 'במשקל 6/8 מרגישים שתיים, לא שש: אחת־שתיים־שלוש, ארבע־חמש־שש.', { k: 'rhythm', line: 'B4q B4e B4e B4e B4e | B4q. B4q.', time: [6, 8] }),
        rhythm('dq qe eee eee', 50, { time: [6, 8], bars: 2, must: 'eee', rounds: 3 }), tempo({ ...RH, time: [[6, 8]], cells: 'dq qe eee', lh: ['held', 'half'] }, 44)),
      S('green', 'שרוולים ירוקים', 'שש שמיניות במינור', song('green', 'wait'), song('green', 'tempo', { hands: 'r', speed: 0.8 }), song('green', 'tempo')),
      B('elise', 'לאליזה', 'כן, השיר ההוא', song('elise', 'wait'), song('elise', 'tempo', { hands: 'r', speed: 0.7 }), song('elise', 'tempo', { speed: 0.7 }), song('elise', 'tempo')),
    ],
  },
  {
    title: 'מעבר לחמשה', sub: 'קווי עזר, octaves וקפיצות', bg: '#b6f23c', ink: '#142000', acc: '#3a2bff',
    lessons: [
      L('מעל הגג', '{A}, {B} ו{C} מעל החמשה',
        card('סופרים מהעוגן', '{A} על קו העזר הראשון, {C} על השני. מהם מוצאים את השאר.', { k: 'notes', r: 'G5 A5 B5 C6', labels: true, keyboard: true }),
        name(8, 'G5 A5 B5 C6'), read(14, 'G5 A5 B5 C6'), read(14, 'E5 G5 A5 C6 F5 B5 D5')),
      L('במרתף', 'הצלילים הנמוכים ביותר',
        card('{E} ו{C} העמוקים', '{E} על קו העזר הראשון מתחת לבאס, {C} על השני.', { k: 'notes', l: 'C2 D2 E2 F2', labels: true, keyboard: true }),
        name(8, undefined, 'C2 D2 E2 F2'), read(14, undefined, 'C2 D2 E2 F2 G2'), read(14, undefined, 'C2 E2 G2 C3 F2 A2 D2')),
      L('בין החמשות', 'ימין יורדת, שמאל עולה',
        card('כשהידיים מתקרבות', 'יד ימין יכולה לרדת מתחת ל{C}, ויד שמאל לעלות מעליו. סופרים קווי עזר, קו קו.', { k: 'notes', r: 'G3 A3 B3 C4', l: 'C4 D4 E4', labels: true, keyboard: true }),
        read(14, 'G3 A3 B3 C4 D4'), read(14, undefined, 'B3 C4 D4 E4 F4'), read(16, 'G3 A3 B3 C4', 'C4 D4 E4')),
      L('octaves', 'קו לרווח, רחוק, תמיד אותו מרחק ביד',
        card('היד יודעת', 'octave: תמיד קו אחד ורווח אחד. לומדים את פתיחת היד ומפסיקים לספור.', { k: 'notes', l: 'C2+C3 F2+F3 G2+G3', keyboard: true }),
        read(12, undefined, 'C2+C3 D2+D3 E2+E3 F2+F3 G2+G3 A2+A3'), tempo({ ...WIDE, lh: ['octave'], r: ['C4', 'G5'] }, 60)),
      L('קפיצות גדולות', 'להזיז את היד בלי להסתכל',
        { t: 'move', clef: 'G', pool: 'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5', n: 10, ask: 'size' },
        wait({ ...WIDE, bars: 4, leap: 7, fav: 5, cells: 'q' }), tempo({ ...WIDE, leap: 7 }, 60)),
      L('הטווח המלא', 'שישה קווי עזר, שתי ידיים, קצב',
        read(24, 'G3 B3 C4 E4 G4 C5 F5 A5 C6', 'C2 E2 G2 C3 F3 A3 C4 E4'), tempo(WIDE, 63), tempo({ ...WIDE, keys: [2, -2], minor: 'mix' }, 63)),
      B('prelude', 'פרלוד בדו מז׳ור', 'באך. עשרים תיבות של אור', song('prelude', 'wait'), song('prelude', 'tempo', { speed: 0.6 }), song('prelude', 'tempo', { speed: 0.8 }), song('prelude', 'tempo')),
    ],
  },
  {
    title: 'קונצרט', sub: 'לשבת מול דף חדש ולנגן', bg: '#f6f3ee', ink: '#121212', acc: '#d4002a',
    lessons: [
      L('ארבעה וחמישה סימנים', 'הסולמות שמפחידים מבחוץ',
        card('השחורים עוזרים', 'בסולמות עם הרבה סימנים היד יושבת על השחורים, וזה דווקא נוח. חשבו על שני הלבנים שנשארו ולא על כל השחורים.', { k: 'score', r: 'E4q F#4q G#4q A4q | B4q C#5q D#5q E5q', fifths: 4 }),
        { t: 'keysig', keys: [4, 5, -4, -5, 3, -3], n: 6 }, wait({ ...KEY([4, -4]), bars: 4 }), tempo(KEY([4, -4, 5, -5]), 56)),
      L('אלברטי', 'הליווי של מוצרט',
        card('נמוך גבוה אמצע גבוה', 'אל תקראו כל תו. ראו אקורד אחד לכל חצי תיבה, ותנו ליד להתגלגל.', { k: 'score', r: 'G4h E4h', l: 'C3e G3e E3e G3e C3e G3e E3e G3e' }),
        wait({ ...CH, lh: ['alberti'], bars: 4 }), tempo({ ...CH, lh: ['alberti'] }, 60), tempo({ ...CH, lh: ['alberti'], keys: [2, -2, 1, -1] }, 69)),
      L('לקרוא קדימה', 'הדף נעלם מתחת לאצבעות',
        { t: 'flash', gen: { ...G5, r: ['C4', 'E5'], leap: 3, cells: 'q ee' }, ms: 3500, n: 4 }, tempo({ ...FULL, bars: 4 }, 56, true), tempo(FULL, 60, true)),
      S('gymno', 'ז׳ימנופדי מס׳ 1', 'סאטי. לאט, עם קפיצות בשמאל', song('gymno', 'wait'), song('gymno', 'tempo', { speed: 0.8 }), song('gymno', 'tempo')),
      L('קריאה ראשונה', 'שלושה קטעים שלא ראיתם. ניסיון אחד לכל אחד',
        card('חצי דקה לפני שמתחילים', 'סולם. משקל. המקום הכי קשה. ורק אז הצליל הראשון. ככה עושים את זה גם נגנים מקצועיים.'),
        tempo({ ...CH, lh: ['chords2', 'broken'] }, 72), tempo({ ...KEY([2, -2]), minor: 'mix', lh: ['melody'] }, 69), tempo({ ...KEY([3, -3]), lh: ['alberti'], cells: 'q ee ess h' }, 60)),
      L('מבחן הבמה', 'הכול יחד, ברמה הגבוהה',
        tempo({ hands: 'both', bars: 8, keys: [3, -3, 2], minor: 'mix', r: ['A3', 'A5'], l: ['F2', 'D4'], leap: 5, cells: 'q ee ssss des syn', lh: ['chords2'], chroma: 0.25, dbl: 0.2 }, 56),
        tempo({ hands: 'both', bars: 8, keys: [4, -4], r: ['A3', 'B5'], l: ['E2', 'D4'], leap: 6, cells: 'q ee ess tri qe', lh: ['alberti'], chroma: 0.25, dbl: 0.2 }, 60)),
      B('k545', 'סונטה של מוצרט', 'ק׳ 545. הגעתם', song('k545', 'wait'), song('k545', 'tempo', { speed: 0.55 }), song('k545', 'tempo', { speed: 0.75 }), song('k545', 'tempo')),
    ],
  },
];

export const buildWorlds = (drafts: WorldDraft[]): World[] => drafts.map((w, wi) => ({
  ...w, n: wi + 1,
  lessons: w.lessons.map((l, i) => ({ ...l, id: `${wi + 1}-${i + 1}`, world: wi, index: i })),
}));
export const WORLDS = buildWorlds(DRAFTS);
export const LESSONS = WORLDS.flatMap(w => w.lessons);
export const lessonById = (id: string) => LESSONS.find(l => l.id === id);

/** Notes a player has met once these worlds are open, as skill keys "clef:pitch". */
const splitPool = (s?: string) => (s ? s.trim().split(/[\s+]+/) : []);
export function notesIn(lessons: Lesson[]): string[] {
  const out = new Set<string>();
  for (const l of lessons) for (const s of l.steps) {
    if (s.t === 'read' || s.t === 'name') { splitPool(s.r).forEach(p => out.add(`G:${p}`)); splitPool(s.l).forEach(p => out.add(`F:${p}`)); }
    if (s.t === 'finger') splitPool(s.pool).forEach(p => out.add(`G:${p}`));
  }
  return [...out];
}
