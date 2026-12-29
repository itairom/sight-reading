// The guitar course: one string at a time, in first position, the way reading is usually taught.
// Pitches are written pitches (the guitar sounds an octave lower).
import type { GenSpec, LEVELS } from '../music/generate';
import { B, buildWorlds, card, type Draft, L, name, quiz, read, rhythm, S, song, type Step, tempo, wait, type WorldDraft } from './curriculum';

const find = (pool: string, n: number): Step => ({ t: 'find', pool, n });
const move = (pool: string, n: number, ask: 'dir' | 'kind' | 'size'): Step => ({ t: 'move', clef: 'G', pool, n, ask });
/** A lesson that introduces notes: the fretboard shows where each one is while you play. */
const G = (d: Draft): Draft => ({ ...d, guide: true });
const gen = (lo: string, hi: string, x: Partial<GenSpec> = {}): GenSpec => ({ hands: 'r', bars: 4, r: [lo, hi], leap: 2, cells: 'q q q h', ...x });

const DRAFTS: WorldDraft[] = [
  {
    title: 'המיתר הראשון', sub: 'שלושה תווים על המיתר הדק', bg: '#2447ff', ink: '#ffffff', acc: '#ffd60a',
    lessons: [
      G(L('להכיר את הצוואר', 'מיתרים, סריגים, ואיזו אצבע הולכת לאן',
        card('שישה מיתרים', 'בתרשים, המיתר הדק למעלה והעבה למטה, כמו שרואים את הצוואר כשמסתכלים עליו מלמעלה. לפני שמנגנים: כווננו, עם הכוון שבראש המסך.'),
        card('אצבע לכל סריג', 'בעמדה הראשונה מספר הסריג הוא מספר האצבע: סריג 1 באצבע המורה, סריג 3 בקמיצה. לחצו ממש מאחורי הסריג.', { k: 'notes', r: 'E5 F5 G5', labels: true, keyboard: true }),
        find('E5 F5 G5', 9))),
      G(L('{E}, {F}, {G} על הדף', 'איך נקודה על הדף הופכת לאצבע על המיתר',
        card('הדף מול הצוואר', '{E} יושב ברווח העליון, {F} על הקו העליון, {G} מעליו. תו גבוה יותר: סריג קרוב יותר לגוף הגיטרה.', { k: 'notes', r: 'E5 F5 G5', labels: true, keyboard: true }),
        name(8, 'E5 F5 G5'), read(12, 'E5 F5 G5'))),
      L('למעלה, למטה, במקום', 'לקרוא תנועה ולא תו בודד',
        card('הסתכלו על הכיוון', 'מי שקורא מהר רואה: עלה בצעד, ירד בצעד, חזר. האצבעות הולכות אחרי הצורה.', { k: 'notes', r: 'E5 F5 G5 G5 F5 E5' }),
        move('E5 F5 G5', 8, 'dir'), read(12, 'E5 F5 G5'), wait(gen('E5', 'G5', { cells: 'q', leap: 1 }))),
      L('כמה זמן מחזיקים', 'רבע, חצי ושלם',
        card('צורת התו היא האורך שלו', 'ראש מלא עם רגל: פעימה. ראש חלול עם רגל: שתיים. ראש חלול בלי רגל: ארבע. בגיטרה: לא להרים את האצבע עד שהזמן נגמר.', { k: 'rhythm', line: 'B4q B4q B4h | B4w' }),
        rhythm('q q h', 72, { bars: 2, rounds: 3 }), tempo(gen('E5', 'G5', { leap: 1 }), 56)),
      { ...L('מבחן המיתר הראשון', 'שלושה תווים, בקצב, בלי לעצור', tempo(gen('E5', 'G5', { leap: 1 }), 60), tempo(gen('E5', 'G5', { bars: 8 }), 63)), boss: true },
    ],
  },
  {
    title: 'המיתר השני', sub: 'שישה תווים, והשירים הראשונים', bg: '#ff5a36', ink: '#1c0803', acc: '#ffffff',
    lessons: [
      G(L('{B}, {C}, {D}', 'שלושה תווים חדשים על המיתר השני',
        card('אותו היגיון, מיתר אחד למטה', '{B} הוא המיתר הפתוח, {C} בסריג הראשון, {D} בסריג השלישי.', { k: 'notes', r: 'B4 C5 D5', labels: true, keyboard: true }),
        find('B4 C5 D5', 9), name(8, 'B4 C5 D5'), read(12, 'B4 C5 D5'))),
      L('שני מיתרים ביחד', 'לעבור בין מיתר למיתר',
        read(14, 'B4 C5 D5 E5'), read(16, 'B4 C5 D5 E5 F5 G5'), wait(gen('B4', 'G5', { cells: 'q' })), tempo(gen('B4', 'G5'), 60)),
      L('צעד או קפיצה', 'מקו לרווח זה צעד, מקו לקו זו קפיצה',
        move('B4 C5 D5 E5 F5 G5', 8, 'kind'), read(12, 'C5 E5 G5 B4 D5'), tempo(gen('B4', 'G5', { cells: 'q q h qr', must: 'qr' }), 60)),
      S('buns', 'לחמניות חמות', 'השיר הראשון שלכם מהדף', song('buns', 'wait', { oct: 1 }), song('buns', 'tempo', { speed: 0.7, oct: 1 }), song('buns', 'tempo', { speed: 0.9, oct: 1 })),
      S('clair', 'לאור הירח', 'עוד שיר, על אותם מיתרים', song('clair', 'wait', { oct: 1 }), song('clair', 'tempo', { speed: 0.8, oct: 1 })),
      B('yonatan', 'יונתן הקטן', 'השיר שכולם מכירים, הפעם מהדף', song('yonatan', 'wait', { oct: 1 }), song('yonatan', 'tempo', { speed: 0.65, oct: 1 }), song('yonatan', 'tempo', { speed: 0.8, oct: 1 })),
    ],
  },
  {
    title: 'המיתרים השלישי והרביעי', sub: 'יורדים אל מרכז החמשה', bg: '#ffc914', ink: '#17130a', acc: '#e4005c',
    lessons: [
      G(L('{G} ו{A}', 'שני תווים על המיתר השלישי',
        card('הקו של מפתח סול', '{G} הוא המיתר הפתוח, על הקו השני. {A} בסריג השני.', { k: 'notes', r: 'G4 A4', labels: true, keyboard: true }),
        find('G4 A4 B4', 8), read(12, 'G4 A4 B4'), read(14, 'G4 A4 B4 C5 D5'))),
      G(L('{D}, {E}, {F}', 'המיתר הרביעי',
        card('מתחת לחמשה ובתוכה', '{D} פתוח, תלוי מתחת לחמשה. {E} בסריג 2, על הקו הראשון. {F} בסריג 3, ברווח הראשון.', { k: 'notes', r: 'D4 E4 F4', labels: true, keyboard: true }),
        find('D4 E4 F4', 9), name(8, 'D4 E4 F4'), read(14, 'D4 E4 F4 G4'))),
      L('ארבעה מיתרים', 'כל מה שלמדתם, בשטף',
        read(18, 'D4 E4 F4 G4 A4 B4 C5 D5 E5'), wait(gen('D4', 'E5', { cells: 'q', leap: 3 })), tempo(gen('D4', 'E5'), 60), tempo(gen('D4', 'E5', { bars: 8 }), 63)),
      L('מבט קדימה', 'העין תמיד לפני האצבעות',
        { t: 'flash', gen: gen('G4', 'D5', { cells: 'q' }), ms: 4000, n: 3 }, tempo(gen('D4', 'G5', { leap: 3 }), 56, true)),
      B('ode1', 'אודה לשמחה', 'בטהובן, על שלושה מיתרים', song('ode1', 'wait', { oct: 1 }), song('ode1', 'tempo', { speed: 0.6, oct: 1 }), song('ode1', 'tempo', { speed: 0.85, oct: 1 })),
    ],
  },
  {
    title: 'מיתרי הבס', sub: 'קווי עזר מתחת לחמשה', bg: '#00a897', ink: '#021d1a', acc: '#ffffff',
    lessons: [
      G(L('{A}, {B}, {C}', 'המיתר החמישי',
        card('שני קווי עזר', '{A} פתוח, על קו העזר השני מתחת לחמשה. {B} בסריג 2, {C} בסריג 3 על קו העזר הראשון.', { k: 'notes', r: 'A3 B3 C4', labels: true, keyboard: true }),
        find('A3 B3 C4', 9), name(8, 'A3 B3 C4'), read(14, 'A3 B3 C4 D4'))),
      G(L('{E}, {F}, {G}', 'המיתר השישי, הנמוך ביותר',
        card('שלושה קווי עזר', '{E} פתוח הוא הצליל הכי נמוך בגיטרה. {F} בסריג 1, {G} בסריג 3.', { k: 'notes', r: 'E3 F3 G3', labels: true, keyboard: true }),
        find('E3 F3 G3', 9), name(8, 'E3 F3 G3'), read(14, 'E3 F3 G3 A3'))),
      L('כל המיתרים', 'מהמיתר השישי ועד הראשון',
        read(24, 'E3 G3 A3 C4 D4 F4 G4 B4 C5 E5 G5'), wait(gen('E3', 'C4', { cells: 'q' })), tempo(gen('E3', 'D4'), 56), tempo(gen('A3', 'C5', { leap: 4, bars: 8 }), 60)),
      S('frere', 'אחינו יעקב', 'עם ירידה אל הבס', song('frere', 'wait'), song('frere', 'tempo', { speed: 0.6 }), song('frere', 'tempo', { speed: 0.85 })),
      B('saints', 'כשהקדושים צועדים', 'ניו אורלינס', song('saints', 'wait', { oct: 1 }), song('saints', 'tempo', { speed: 0.5, oct: 1 }), song('saints', 'tempo', { speed: 0.7, oct: 1 })),
    ],
  },
  {
    title: 'מקצבים', sub: 'שמיניות, נקודות ושלוש פעימות', bg: '#ff93b8', ink: '#2c0615', acc: '#c5003a',
    lessons: [
      L('שניים ברבע', 'ולפריטה: למטה ולמעלה',
        card('למטה על הפעימה, למעלה באמצע', 'בשמיניות הפריטה מתחלפת: למטה על המספר, למעלה על ה"ו". ככה היד לא נתקעת.', { k: 'rhythm', line: 'B4q B4e B4e B4q B4e B4e' }),
        rhythm('q q ee', 69, { bars: 2, must: 'ee', rounds: 3 }), tempo(gen('B4', 'G5', { cells: 'q ee ee h', must: 'ee' }), 56)),
      L('שלוש פעימות', 'ואלס', rhythm('q q h', 84, { time: [3, 4], bars: 2, rounds: 2 }), tempo(gen('D4', 'E5', { time: [[3, 4]], cells: 'q q h' }), 66)),
      L('הנקודה', 'רבע עם נקודה והשמינית שאחריו',
        card('נקודה מוסיפה חצי', 'רבע עם נקודה הוא פעימה וחצי.', { k: 'rhythm', line: 'B4q. B4e B4q B4q' }),
        rhythm('q ee qe qe', 66, { bars: 2, must: 'qe', rounds: 3 }), tempo(gen('D4', 'G5', { cells: 'q ee qe h', must: 'qe' }), 56)),
      S('jingle', 'ג׳ינגל בלס', 'שמיניות ונקודות בתוך שיר', song('jingle', 'wait', { oct: 1 }), song('jingle', 'tempo', { speed: 0.6, oct: 1 }), song('jingle', 'tempo', { speed: 0.8, oct: 1 })),
      B('ode2', 'אודה לשמחה, המלאה', 'עם המקצב של בטהובן', song('ode2', 'wait', { oct: 1 }), song('ode2', 'tempo', { speed: 0.6, oct: 1 }), song('ode2', 'tempo', { speed: 0.85, oct: 1 })),
    ],
  },
  {
    title: 'דיאז, במול וסולמות', sub: 'הסריגים שבין לבין', bg: '#5a2be0', ink: '#ffffff', acc: '#c4ff4d',
    lessons: [
      G(L('דיאז', 'סריג אחד למעלה',
        card('חצי צעד הוא סריג', 'בגיטרה זה פשוט: דיאז מזיז את האצבע סריג אחד לכיוון הגוף.', { k: 'notes', r: 'F5 F#5 C5 C#5', labels: true, keyboard: true }),
        find('F4 F#4 C5 C#5', 8), read(14, 'F4 F#4 G4 C5 C#5 G#4 A4'))),
      G(L('במול', 'סריג אחד למטה',
        card('לכיוון הראש', 'במול מזיז סריג אחד לכיוון ראש הגיטרה. ממיתר פתוח יורדים אל המיתר הנמוך יותר.', { k: 'notes', r: 'B4 Bb4 E4 Eb4', labels: true, keyboard: true }),
        read(14, 'B4 Bb4 A4 E4 Eb4 D4 Ab4 G4'))),
      L('{G} מז׳ור', 'דיאז אחד בסימן המפתח',
        card('כל {F} הוא {F#}', 'בסימן המפתח הדיאז תקף לכל הקטע, בכל גובה.', { k: 'score', r: 'G4q A4q B4q C5q | D5q E5q F#5q G5q', fifths: 1 }),
        read(14, 'D4 F#4 G4 B4 D5 F#5 E4 A4', undefined, { keys: 1 }), wait(gen('D4', 'G5', { keys: [1] })), tempo(gen('D4', 'G5', { keys: [1], bars: 8 }), 60)),
      S('grace', 'אמייזינג גרייס', 'סול מז׳ור במשקל שלושה', song('grace', 'wait'), song('grace', 'tempo', { speed: 0.75 }), song('grace', 'tempo')),
      L('{F} מז׳ור', 'במול אחד', read(14, 'F4 A4 Bb4 C5 D5 G4 E4', undefined, { keys: -1 }), wait(gen('F4', 'F5', { keys: [-1] })), tempo(gen('D4', 'F5', { keys: [-1], bars: 8 }), 60)),
      B('minuet', 'מינואט בסול מז׳ור', 'מהמחברת של אנה מגדלנה באך', song('minuet', 'wait'), song('minuet', 'tempo', { speed: 0.55 }), song('minuet', 'tempo', { speed: 0.75 })),
    ],
  },
];
export const GUITAR_WORLDS = buildWorlds(DRAFTS);

export const GUITAR_LEVELS: typeof LEVELS = [
  { name: 'המיתר הראשון', spec: gen('E5', 'G5', { leap: 1, bpm: 60 }) },
  { name: 'שני מיתרים', spec: gen('B4', 'G5', { cells: 'q q q h qr', bpm: 63 }) },
  { name: 'ארבעה מיתרים', spec: gen('D4', 'G5', { bars: 8, time: [[4, 4], [3, 4]], leap: 3, bpm: 66 }) },
  { name: 'כל המיתרים', spec: gen('E3', 'G5', { bars: 8, time: [[4, 4], [3, 4]], leap: 4, bpm: 66 }) },
  { name: 'שמיניות ונקודות', spec: gen('E3', 'G5', { bars: 8, time: [[4, 4], [3, 4]], leap: 4, cells: 'q ee ee h qe qr', bpm: 69 }) },
  { name: 'סולמות', spec: gen('E3', 'A5', { bars: 8, time: [[4, 4], [3, 4]], keys: [1, -1, 2, 0], leap: 4, cells: 'q ee ee h qe er', chroma: 0.25, bpm: 72 }) },
];
