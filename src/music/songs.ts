import { type Clef } from './pitch';
import { parseLine, type Measure, type Score } from './score';

export interface Song {
  id: string; title: string; by: string; level: number;
  fifths: number; minor?: boolean; time: [number, number]; bpm: number;
  r?: string; l?: string; clefs?: { r: Clef; l: Clef };
}

const rep = (s: string, n: number) => Array(n).fill(s).join(' | ');

/** Bach's prelude: every bar is one five-note chord, broken the same way twice. */
const PRELUDE = `C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5|A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4|G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4|D3 F3 A3 C4 F4|G2 D3 G3 B3 F4|C3 E3 G3 C4 E4`
  .split('|').map(b => b.split(' '));

const ELISE_A = 'E5s D#5s E5s B4s D5s C5s | A4e Rs C4s E4s A4s | B4e Rs E4s G#4s B4s | C5e Rs E4s E5s D#5s | E5s D#5s E5s B4s D5s C5s | A4e Rs C4s E4s A4s | B4e Rs E4s C5s B4s';
const EL = { a: 'A2s E3s A3s Rs Re', e: 'E2s E3s G#3s Rs Re', c: 'C3s G3s C4s Rs Re', g: 'G2s G3s B3s Rs Re' };
const ELISE_L = `Rq. | ${EL.a} | ${EL.e} | ${EL.a} | Rq. | ${EL.a} | ${EL.e}`;

const C = '[C3 E3 G3]', W = { c: 'C3q [E3 G3]q [E3 G3]q', g: 'G2q [D3 F3]q [D3 F3]q', f: 'C3q [F3 A3]q [F3 A3]q' };

export const SONGS: Song[] = [
  { id: 'buns', title: 'לחמניות חמות', by: 'שיר ילדים אנגלי', level: 1, fifths: 0, time: [4, 4], bpm: 84,
    r: 'E4h^3 D4h | C4w | E4h D4h | C4w | C4q C4q C4q C4q | D4q D4q D4q D4q | E4h D4h | C4w' },
  { id: 'clair', title: 'לאור הירח', by: 'שיר עם צרפתי', level: 1, fifths: 0, time: [4, 4], bpm: 88,
    r: 'C4q^1 C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w | C4q C4q C4q D4q | E4h D4h | C4q E4q D4q D4q | C4w' },
  { id: 'yonatan', title: 'יונתן הקטן', by: 'שיר עם גרמני', level: 2, fifths: 0, time: [4, 4], bpm: 92,
    r: 'G4q^5 E4q E4h | F4q D4q D4h | C4q D4q E4q F4q | G4q G4q G4h | G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w | D4q D4q D4q D4q | D4q E4q F4h | E4q E4q E4q E4q | E4q F4q G4h | G4q E4q E4h | F4q D4q D4h | C4q E4q G4q G4q | C4w' },
  { id: 'mary', title: 'למרי היה טלה', by: 'שיר ילדים אמריקאי', level: 3, fifths: 0, time: [4, 4], bpm: 88,
    l: 'E3q^3 D3q C3q D3q | E3q E3q E3h | D3q D3q D3h | E3q G3q G3h | E3q D3q C3q D3q | E3q E3q E3q E3q | D3q D3q E3q D3q | C3w' },
  { id: 'ode1', title: 'אודה לשמחה', by: 'בטהובן, גרסה קלה', level: 4, fifths: 0, time: [4, 4], bpm: 88,
    r: 'E4q^3 E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4h D4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4h C4h',
    l: 'C3w^5 | G3w | C3w | G3w | C3w | G3w | C3w | G3h C3h' },
  { id: 'jingle', title: 'ג׳ינגל בלס', by: 'ג׳יימס פיירפונט', level: 5, fifths: 0, time: [4, 4], bpm: 96,
    r: 'E4q^3 E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e | E4q D4q D4q E4q | D4h G4h | E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e | G4q G4q F4q D4q | C4w',
    l: 'C3w^5 | C3w | C3w | C3w | F3w | C3w | D3w | G3w | C3w | C3w | C3w | C3w | F3w | C3w | G3w | C3w' },
  { id: 'ode2', title: 'אודה לשמחה, המקצב המלא', by: 'בטהובן', level: 5, fifths: 0, time: [4, 4], bpm: 96,
    r: 'E4q^3 E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h | D4q D4q E4q C4q | D4q E4e F4e E4q C4q | D4q E4e F4e E4q D4q | C4q D4q G4h | E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | D4q. C4e C4h',
    l: 'C3w^5 | G3w | C3w | G3w | C3w | G3w | C3w | G3h C3h | G3w | G3h C3h | G3h C3h | D3h G3h | C3w | G3w | C3w | G3h C3h' },
  { id: 'frere', title: 'אחינו יעקב', by: 'קאנון צרפתי', level: 6, fifths: 0, time: [4, 4], bpm: 96,
    r: 'C4q D4q E4q C4q | C4q D4q E4q C4q | E4q F4q G4h | E4q F4q G4h | G4e A4e G4e F4e E4q C4q | G4e A4e G4e F4e E4q C4q | C4q G3q C4h | C4q G3q C4h',
    l: 'C3w | C3w | C3h E3h | C3h E3h | E3h C3h | E3h C3h | C3q G2q C3h | C3q G2q C3h' },
  { id: 'twinkle', title: 'נצנץ כוכב קטן', by: 'מנגינה צרפתית', level: 6, fifths: 0, time: [4, 4], bpm: 92,
    r: 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h | G4q G4q F4q F4q | E4q E4q D4h | G4q G4q F4q F4q | E4q E4q D4h | C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h',
    l: 'C3h E3h | F3h E3h | D3h C3h | G2h C3h | E3h D3h | C3h B2h | E3h D3h | C3h B2h | C3h E3h | F3h E3h | D3h C3h | G2h C3h' },
  { id: 'grace', title: 'אמייזינג גרייס', by: 'המנון מסורתי', level: 7, fifths: 1, time: [3, 4], bpm: 84,
    r: 'Rh D4q | G4h B4e G4e | B4h A4q | G4h E4q | D4h D4q | G4h B4e G4e | B4h A4q | D5h.~ | D5h B4q | D5h B4e G4e | B4h A4q | G4h E4q | D4h D4q | G4h B4e G4e | B4h A4q | G4h.',
    l: 'Rh. | G3h. | G3h. | C3h. | G3h. | G3h. | E3h. | D3h.~ | D3h. | G3h. | G3h. | C3h. | G3h. | G3h. | D3h. | G3h.' },
  { id: 'minuet', title: 'מינואט בסול מז׳ור', by: 'כריסטיאן פצולד, ממחברת הבאך', level: 7, fifths: 1, time: [3, 4], bpm: 96,
    r: 'D5q^5 G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | F#4q G4e A4e B4e G4e | A4h. | D5q G4e A4e B4e C5e | D5q G4q G4q | E5q C5e D5e E5e F#5e | G5q G4q G4q | C5q D5e C5e B4e A4e | B4q C5e B4e A4e G4e | A4q B4e A4e G4e F#4e | G4h.',
    l: 'G3h A3q | B3h. | C4h. | B3h. | A3h. | G3h. | D4q B3q G3q | D4q D3e C4e B3e A3e | B3h A3q | G3q B3q G3q | C4h. | B3q C4e B3e A3e G3e | A3h F#3q | G3h B3q | C4q D4q D3q | G3h G2q' },
  { id: 'saints', title: 'כשהקדושים צועדים', by: 'מסורתי, ניו אורלינס', level: 8, fifths: 0, time: [4, 4], bpm: 116,
    r: 'Rq C4q E4q F4q | G4w | Rq C4q E4q F4q | G4w | Rq C4q E4q F4q | G4h E4h | C4h E4h | D4w | Rq E4q E4q D4q | C4h. C4q | E4h G4q G4q | G4q F4h. | Rh E4q F4q | G4h E4h | C4h D4h | C4w',
    l: `Rw | ${C}w | Rw | ${C}w | Rw | ${C}w | ${C}w | [B2 D3 G3]w | ${C}w | ${C}w | ${C}w | [C3 F3 A3]w | [C3 F3 A3]w | ${C}w | ${C}h [B2 D3 G3]h | ${C}w` },
  { id: 'lullaby', title: 'שיר ערש', by: 'ברהמס', level: 8, fifths: 0, time: [3, 4], bpm: 84,
    r: 'Rh E4e E4e | G4q. E4e E4q | G4h E4e G4e | C5q B4q. A4e | A4q G4q D4e E4e | F4q D4q D4e E4e | F4h D4e F4e | B4e A4e G4q B4q | C5h C4e C4e | C5h A4e F4e | G4h E4e C4e | F4q G4q A4q | G4h C4e C4e | C5h A4e F4e | G4h E4e C4e | F4q E4q D4q | C4h.',
    l: `Rh. | ${rep(W.c, 4)} | ${rep(W.g, 3)} | ${W.c} | ${W.f} | ${W.c} | ${W.f} | ${W.c} | ${W.f} | ${W.c} | ${W.g} | C3h.` },
  { id: 'hatikva', title: 'התקווה, הפתיחה', by: 'שמואל כהן, לפי מנגינה עממית', level: 9, fifths: -1, minor: true, time: [4, 4], bpm: 76,
    r: rep('D4e E4e F4e G4e A4q A4q | Bb4e A4e Bb4e D5e A4h | G4q G4e G4e F4q F4q | E4e D4e E4e F4e D4h', 2),
    l: rep('[D3 F3 A3]w | [D3 G3 Bb3]h [D3 F3 A3]h | [D3 G3 Bb3]h [D3 F3 A3]h | [C#3 E3 A3]h [D3 F3 A3]h', 2) },
  { id: 'green', title: 'שרוולים ירוקים', by: 'מסורתי, אנגליה', level: 10, fifths: 0, minor: true, time: [6, 8], bpm: 48,
    r: 'Rq. Rq A4e | C5q D5e E5e. F5s E5e | D5q B4e G4e. A4s B4e | C5q A4e A4e. G#4s A4e | B4q G#4e E4q A4e | C5q D5e E5e. F5s E5e | D5q B4e G4e. A4s B4e | C5e. B4s A4e G#4e. F#4s G#4e | A4q. A4q.',
    l: 'Rq. Rq. | A2e E3e A3e A2e E3e A3e | G2e D3e G3e G2e D3e G3e | A2e E3e A3e A2e E3e A3e | E3q. E3q. | A2e E3e A3e A2e E3e A3e | G2e D3e G3e G2e D3e G3e | A2q. E3q. | A2e E3e A3e A2q.' },
  { id: 'elise', title: 'לאליזה', by: 'בטהובן, החלק הראשון', level: 10, fifths: 0, minor: true, time: [3, 8], bpm: 92,
    r: `Rq E5s D#5s | ${ELISE_A} | A4e Rs B4s C5s D5s | E5e. G4s F5s E5s | D5e. F4s E5s D5s | C5e. E4s D5s C5s | B4e Rs E4s E5s D#5s | ${ELISE_A} | A4q.`,
    l: `Rq. | ${ELISE_L} | ${EL.a} | ${EL.c} | ${EL.g} | ${EL.a} | ${EL.e} | ${ELISE_L} | ${EL.a}` },
  { id: 'prelude', title: 'פרלוד בדו מז׳ור', by: 'באך, BWV 846', level: 11, fifths: 0, time: [4, 4], bpm: 60,
    r: PRELUDE.map(b => rep(`Re ${b[2]}s ${b[3]}s ${b[4]}s ${b[2]}s ${b[3]}s ${b[4]}s`, 2).replace(' | ', ' ')).join(' | ') + ' | [E4 G4 C5]w',
    l: PRELUDE.map(b => rep(`${b[0]}s ${b[1]}s Re Rq`, 2).replace(' | ', ' ')).join(' | ') + ' | [C2 C3]w' },
  { id: 'gymno', title: 'ז׳ימנופדי מס׳ 1', by: 'אריק סאטי, הפתיחה', level: 12, fifths: 2, time: [3, 4], bpm: 72,
    r: 'Rh. | Rh. | Rq F#5q A5q | G5q F#5q C#5q | B4q C#5q D5q | A4h. | F#4h.~ | F#4h.~ | F#4h.~ | F#4h.',
    l: rep('G2q [B3 D4 F#4]h | D2q [A3 C#4 F#4]h', 5) },
  { id: 'k545', title: 'סונטה ק׳ 545, הפתיחה', by: 'מוצרט, עיבוד', level: 12, fifths: 0, time: [4, 4], bpm: 104,
    r: 'C5h E5q G5q | B4q. C5s D5s C5q Rq | A5h G5q C6q | G5q F5q E5q Rq | A4e B4s C5s D5s E5s F5s G5s A5s G5s F5s E5s D5s C5s B4s A4s | G4e A4s B4s C5s D5s E5s F5s G5s F5s E5s D5s C5s B4s A4s G4s | F4e G4s A4s B4s C5s D5s E5s F5s E5s D5s C5s B4s A4s G4s F4s | E4e F4s G4s A4s B4s C5s D5s E5s D5s C5s B4s A4s G4s F4s E4s | [D4 F4 B4]h [E4 G4 C5]h',
    l: 'C3e G3e E3e G3e C3e G3e E3e G3e | D3e G3e F3e G3e C3e G3e E3e G3e | C3e A3e F3e A3e C3e G3e E3e G3e | B2e G3e D3e G3e C3e G3e E3e G3e | [F3 A3 C4]q Rq Rh | [E3 G3 C4]q Rq Rh | [D3 F3 A3]q Rq Rh | [C3 E3 G3]q Rq Rh | G2h C3h' },
];

export const songById = (id: string) => {
  const s = SONGS.find(x => x.id === id);
  if (!s) throw new Error(`no song ${id}`);
  return s;
};

/** `mono` keeps only the tune, for one-line instruments; `oct` moves it up or down by octaves. */
export function songScore(id: string, o: { mono?: boolean; oct?: number } = {}): Score {
  const s = songById(id), r = s.r ? parseLine(s.r) : null, l = s.l && !o.mono ? parseLine(s.l) : null;
  if (o.mono) for (const e of r?.flat() ?? []) { delete e.f; e.p = e.p.slice(-1).map(p => ({ ...p, step: p.step + 7 * (o.oct ?? 0) })); }
  const n = Math.max(r?.length ?? 0, l?.length ?? 0);
  const m: Measure[] = Array.from({ length: n }, (_, i) => ({ r: r?.[i] ?? [], l: l?.[i] ?? [] }));
  return {
    title: s.title, by: s.by, fifths: s.fifths, minor: s.minor, time: s.time, bpm: s.bpm,
    staves: r && l ? 'both' : r ? 'r' : 'l', clefs: s.clefs ?? { r: 'G', l: 'F' }, m,
  };
}
