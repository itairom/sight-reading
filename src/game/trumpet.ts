// The B♭ trumpet course: outward from the middle of the staff, valves and lips together.
// Pitches are written pitches (the trumpet sounds a whole tone lower).
import type { GenSpec, LEVELS } from '../music/generate';
import { B, buildWorlds, card, type Draft, L, name, read, rhythm, S, song, type Step, tempo, wait, type WorldDraft } from './curriculum';

const finger = (pool: string, n: number): Step => ({ t: 'finger', pool, n });
const move = (pool: string, n: number, ask: 'dir' | 'kind' | 'size'): Step => ({ t: 'move', clef: 'G', pool, n, ask });
/** A lesson that introduces notes: the valves are shown for each one while you play. */
const G = (d: Draft): Draft => ({ ...d, guide: true });
const gen = (lo: string, hi: string, x: Partial<GenSpec> = {}): GenSpec => ({ hands: 'r', bars: 4, r: [lo, hi], leap: 2, cells: 'q q h', ...x });

const DRAFTS: WorldDraft[] = [
  {
    title: 'הצלילים הראשונים', sub: 'שפתיים, אוויר, ושלושה תווים', bg: '#2447ff', ink: '#ffffff', acc: '#ffd60a',
    lessons: [
      G(L('להוציא צליל', 'הזמזום, הנשימה והלשון',
        card('הצליל נולד בשפתיים', 'הצמידו שפתיים, זמזמו אל תוך הפייה, והתחילו כל צליל בתנועת לשון של "טו". נשמו נמוך, אל הבטן. כתפיים רפויות.'),
        card('מה שכתוב ומה שנשמע', 'חצוצרה היא כלי ב{Bb}: כשאתם מנגנים {C} שבדף, נשמע {Bb}. האפליקציה יודעת את זה, אתם פשוט קוראים את מה שכתוב.'),
        card('{C} בלי שסתומים', '{C} האמצעי יושב על קו קטן מתחת לחמשה, ואף שסתום לא לחוץ.', { k: 'notes', r: 'C4', labels: true, keyboard: true }),
        read(8, 'C4'))),
      G(L('{D} ו{E}', 'השסתומים הראשונים',
        card('שלושה שסתומים', 'שסתום 1 קרוב אליכם, באצבע המורה. 2 באמה, 3 בקמיצה. {D}: אחת ושלוש. {E}: אחת ושתיים.', { k: 'notes', r: 'C4 D4 E4', labels: true, keyboard: true }),
        finger('C4 D4 E4', 9), name(8, 'C4 D4 E4'), read(12, 'C4 D4 E4'))),
      L('למעלה, למטה, במקום', 'לקרוא תנועה ולא תו בודד',
        card('האוויר הולך עם הכיוון', 'כשהתווים עולים, שלחו אוויר מהיר יותר. כשהם יורדים, חם ורחב יותר.', { k: 'notes', r: 'C4 D4 E4 E4 D4 C4' }),
        move('C4 D4 E4', 8, 'dir'), read(12, 'C4 D4 E4'), wait(gen('C4', 'E4', { cells: 'q', leap: 1 }))),
      L('נשימה ומשך', 'צלילים ארוכים בונים את הגוון',
        card('כמה זמן מחזיקים', 'רבע: פעימה. חצי: שתיים. שלם: ארבע. ממשיכים לנשוף לכל האורך, ונושמים לפני שנגמר האוויר, לא אחרי.', { k: 'rhythm', line: 'B4q B4q B4h | B4w' }),
        rhythm('q q h', 66, { bars: 2, rounds: 3 }), tempo(gen('C4', 'E4', { leap: 1 }), 56)),
      { ...L('מבחן שלושת התווים', 'בקצב, בלי לעצור', tempo(gen('C4', 'E4', { leap: 1 }), 58), tempo(gen('C4', 'E4', { bars: 8 }), 60)), boss: true },
    ],
  },
  {
    title: 'חמישה תווים', sub: '{F} ו{G}, והשירים הראשונים', bg: '#ff5a36', ink: '#1c0803', acc: '#ffffff',
    lessons: [
      G(L('{F} ו{G}', 'שסתום אחד, ובלי שסתומים',
        card('אותו לחיצה, צליל אחר', '{G} ו{C} שניהם בלי שסתומים. מה שמבדיל ביניהם זה רק השפתיים: ל{G} הן מתוחות יותר. שמרו את זה בראש.', { k: 'notes', r: 'E4 F4 G4', labels: true, keyboard: true }),
        finger('C4 D4 E4 F4 G4', 10), read(12, 'E4 F4 G4'), read(14, 'C4 D4 E4 F4 G4'))),
      L('קפיצות', 'השפתיים מגיעות לפני הלחיצה',
        move('C4 D4 E4 F4 G4', 8, 'kind'), read(14, 'C4 G4 E4 C4 F4 D4'), wait(gen('C4', 'G4', { cells: 'q', fav: 2 })), tempo(gen('C4', 'G4'), 60)),
      S('buns', 'לחמניות חמות', 'השיר הראשון שלכם מהדף', song('buns', 'wait'), song('buns', 'tempo', { speed: 0.7 }), song('buns', 'tempo', { speed: 0.85 })),
      S('clair', 'לאור הירח', 'שיר לדרך', song('clair', 'wait'), song('clair', 'tempo', { speed: 0.75 })),
      S('ode1', 'אודה לשמחה', 'בטהובן', song('ode1', 'wait'), song('ode1', 'tempo', { speed: 0.6 }), song('ode1', 'tempo', { speed: 0.8 })),
      B('yonatan', 'יונתן הקטן', 'השיר שכולם מכירים', song('yonatan', 'wait'), song('yonatan', 'tempo', { speed: 0.65 }), song('yonatan', 'tempo', { speed: 0.8 })),
    ],
  },
  {
    title: 'עד {C} הגבוה', sub: '{A}, {B} ו{C}, octave שלם', bg: '#ffc914', ink: '#17130a', acc: '#e4005c',
    lessons: [
      G(L('{A} ו{B}', 'ממשיכים לטפס',
        card('אוויר מהיר, לא לחץ', 'ככל שעולים, מהרו את האוויר ואל תלחצו את הפייה אל השפתיים. {A}: אחת ושתיים. {B}: שתיים.', { k: 'notes', r: 'G4 A4 B4', labels: true, keyboard: true }),
        finger('G4 A4 B4', 8), read(12, 'G4 A4 B4'))),
      G(L('{C} שברווח', 'ה־octave נסגר',
        card('שוב בלי שסתומים', '{C}, {G} ו{C} הגבוה: שלושתם פתוחים. זה הסולם הטבעי של החצוצרה, והשפתיים מטפסות בו.', { k: 'notes', r: 'C4 G4 C5', labels: true, keyboard: true }),
        finger('A4 B4 C5', 8), name(8, 'G4 A4 B4 C5'), read(14, 'G4 A4 B4 C5'))),
      L('octave שלם', 'מ{C} עד {C}',
        read(18, 'C4 D4 E4 F4 G4 A4 B4 C5'), wait(gen('C4', 'C5', { cells: 'q', leap: 3 })), tempo(gen('C4', 'C5'), 60), tempo(gen('C4', 'C5', { bars: 8 }), 63)),
      L('מבט קדימה', 'העין תמיד לפני האצבעות',
        { t: 'flash', gen: gen('C4', 'G4', { cells: 'q' }), ms: 4000, n: 3 }, tempo(gen('C4', 'C5', { leap: 3 }), 56, true)),
      B('twinkle', 'נצנץ כוכב קטן', 'עם קפיצה גדולה בהתחלה', song('twinkle', 'wait'), song('twinkle', 'tempo', { speed: 0.6 }), song('twinkle', 'tempo', { speed: 0.8 })),
    ],
  },
  {
    title: 'מתחת לחמשה', sub: 'הרגיסטר הנמוך', bg: '#00a897', ink: '#021d1a', acc: '#ffffff',
    lessons: [
      G(L('{B}, {A}, {G} הנמוכים', 'יורדים בקווי העזר',
        card('שפתיים רפויות', 'למטה מרפים את השפתיים ושולחים אוויר חם. {B}: שתיים. {A}: אחת ושתיים. {G}: אחת ושלוש.', { k: 'notes', r: 'G3 A3 B3 C4', labels: true, keyboard: true }),
        finger('G3 A3 B3 C4', 10), name(8, 'G3 A3 B3 C4'), read(14, 'G3 A3 B3 C4'))),
      L('מלמטה עד למעלה', 'אחת־עשרה תווים',
        read(18, 'G3 A3 B3 C4 D4 E4 F4 G4 A4'), wait(gen('G3', 'E4', { cells: 'q' })), tempo(gen('G3', 'G4'), 56), tempo(gen('A3', 'C5', { leap: 3, bars: 8 }), 60)),
      B('frere', 'אחינו יעקב', 'עם ירידה אל {G} הנמוך', song('frere', 'wait'), song('frere', 'tempo', { speed: 0.6 }), song('frere', 'tempo', { speed: 0.85 })),
    ],
  },
  {
    title: 'מקצבים', sub: 'שמיניות, נקודות ולשון זריזה', bg: '#ff93b8', ink: '#2c0615', acc: '#c5003a',
    lessons: [
      L('שניים ברבע', 'טו־טו',
        card('לשון קלה', 'בשמיניות אומרים "טו־טו": הלשון נוגעת בקלות והאוויר לא נעצר ביניהן.', { k: 'rhythm', line: 'B4q B4e B4e B4q B4e B4e' }),
        rhythm('q q ee', 69, { bars: 2, must: 'ee', rounds: 3 }), tempo(gen('C4', 'G4', { cells: 'q ee ee h', must: 'ee' }), 56)),
      L('שלוש פעימות', 'ואלס', rhythm('q q h', 84, { time: [3, 4], bars: 2, rounds: 2 }), tempo(gen('C4', 'C5', { time: [[3, 4]] }), 66)),
      L('הנקודה', 'רבע עם נקודה והשמינית שאחריו',
        card('נקודה מוסיפה חצי', 'רבע עם נקודה הוא פעימה וחצי.', { k: 'rhythm', line: 'B4q. B4e B4q B4q' }),
        rhythm('q ee qe qe', 66, { bars: 2, must: 'qe', rounds: 3 }), tempo(gen('C4', 'C5', { cells: 'q ee qe h', must: 'qe' }), 56)),
      S('jingle', 'ג׳ינגל בלס', 'שמיניות ונקודות בתוך שיר', song('jingle', 'wait'), song('jingle', 'tempo', { speed: 0.6 }), song('jingle', 'tempo', { speed: 0.8 })),
      B('ode2', 'אודה לשמחה, המלאה', 'עם המקצב של בטהובן', song('ode2', 'wait'), song('ode2', 'tempo', { speed: 0.6 }), song('ode2', 'tempo', { speed: 0.85 })),
    ],
  },
  {
    title: 'סולמות וגובה', sub: 'דיאז, במול, ועד {G} שמעל החמשה', bg: '#5a2be0', ink: '#ffffff', acc: '#c4ff4d',
    lessons: [
      G(L('{F#} ו{Bb}', 'שני הנפוצים ביותר',
        card('שני שמות חדשים', '{F#}: שתיים. {Bb}: אחת. דיאז מעלה חצי צעד, במול מוריד.', { k: 'notes', r: 'F4 F#4 B4 Bb4', labels: true, keyboard: true }),
        finger('F4 F#4 Bb4 B4 C#4 Eb4', 10), read(14, 'F4 F#4 G4 A4 Bb4 B4'))),
      G(L('מעל {C}', '{D}, {E}, {F} ו{G} הגבוהים',
        card('בהדרגה', 'עלו רק כמה שהצליל נשאר נקי. אם השפתיים כואבות, נחים: מנוחה היא חלק מהאימון.', { k: 'notes', r: 'D5 E5 F5 G5', labels: true, keyboard: true }),
        finger('C5 D5 E5 F5 G5', 8), name(8, 'D5 E5 F5 G5'), read(14, 'C5 D5 E5 F5 G5'))),
      L('{G} מז׳ור', 'דיאז אחד בסימן המפתח',
        read(14, 'D4 F#4 G4 B4 D5 E4 A4', undefined, { keys: 1 }), wait(gen('D4', 'D5', { keys: [1] })), tempo(gen('D4', 'E5', { keys: [1], bars: 8 }), 60)),
      S('grace', 'אמייזינג גרייס', 'סול מז׳ור במשקל שלושה', song('grace', 'wait'), song('grace', 'tempo', { speed: 0.75 }), song('grace', 'tempo')),
      L('{F} מז׳ור', 'במול אחד', read(14, 'F4 A4 Bb4 C5 D5 G4 E4', undefined, { keys: -1 }), wait(gen('F4', 'F5', { keys: [-1] })), tempo(gen('C4', 'F5', { keys: [-1], bars: 8 }), 60)),
      B('minuet', 'מינואט בסול מז׳ור', 'מהמחברת של אנה מגדלנה באך', song('minuet', 'wait'), song('minuet', 'tempo', { speed: 0.55 }), song('minuet', 'tempo', { speed: 0.75 })),
    ],
  },
];
export const TRUMPET_WORLDS = buildWorlds(DRAFTS);

export const TRUMPET_LEVELS: typeof LEVELS = [
  { name: 'שלושה תווים', spec: gen('C4', 'E4', { leap: 1, bpm: 60 }) },
  { name: 'חמישה תווים', spec: gen('C4', 'G4', { cells: 'q q h qr', bpm: 63 }) },
  { name: 'octave שלם', spec: gen('C4', 'C5', { bars: 8, time: [[4, 4], [3, 4]], leap: 3, bpm: 66 }) },
  { name: 'גם למטה', spec: gen('G3', 'C5', { bars: 8, time: [[4, 4], [3, 4]], leap: 3, bpm: 66 }) },
  { name: 'שמיניות ונקודות', spec: gen('G3', 'D5', { bars: 8, time: [[4, 4], [3, 4]], leap: 3, cells: 'q ee ee h qe qr', bpm: 69 }) },
  { name: 'סולמות', spec: gen('A3', 'F5', { bars: 8, time: [[4, 4], [3, 4]], keys: [1, -1, 2, -2, 0], leap: 4, cells: 'q ee ee h qe er', chroma: 0.2, bpm: 72 }) },
];
