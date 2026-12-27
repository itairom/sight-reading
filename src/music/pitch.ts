/** A written pitch. `step` counts diatonic steps from C0, so C4 = 28, D4 = 29, C5 = 35. */
export interface Pitch { step: number; alter: number }
export type Clef = 'G' | 'F';
export type NameMode = 'do' | 'abc';

const SEMI = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = 'CDEFGAB';
const SOLFEGE = ['דו', 'רה', 'מי', 'פה', 'סול', 'לה', 'סי'];
/** Letter indexes in the order sharps are added to a key signature. Flats run backwards. */
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const letterOf = (p: Pitch) => mod(p.step, 7);
export const octaveOf = (p: Pitch) => Math.floor(p.step / 7);
export const midiOf = (p: Pitch) => 12 * (octaveOf(p) + 1) + SEMI[letterOf(p)]! + p.alter;

export function parsePitch(s: string): Pitch {
  const m = /^([A-G])(##|bb|#|b|n)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`bad pitch "${s}"`);
  const alter = { '#': 1, '##': 2, b: -1, bb: -2, n: 0 }[m[2] ?? 'n']!;
  return { step: Number(m[3]) * 7 + LETTERS.indexOf(m[1]!), alter };
}
export const P = parsePitch;
export const pitches = (s: string) => s.trim().split(/\s+/).map(parsePitch);

export const pitchId = (p: Pitch) =>
  LETTERS[letterOf(p)] + (p.alter === 1 ? '#' : p.alter === -1 ? 'b' : p.alter === 2 ? '##' : p.alter === -2 ? 'bb' : '') + octaveOf(p);

export function pitchName(p: Pitch, mode: NameMode): string {
  const base = mode === 'do' ? SOLFEGE[letterOf(p)]! : LETTERS[letterOf(p)]!;
  if (!p.alter) return base;
  if (mode === 'abc') return base + (p.alter > 0 ? '♯'.repeat(p.alter) : '♭'.repeat(-p.alter));
  return `${base} ${p.alter > 0 ? 'דיאז' : 'במול'}`;
}
/** Name of a letter index (0 = C). */
export const letterName = (i: number, mode: NameMode) => (mode === 'do' ? SOLFEGE[mod(i, 7)]! : LETTERS[mod(i, 7)]!);

/** What the key signature does to a letter: -1, 0 or 1. */
export function keyAlter(fifths: number, letter: number): number {
  const i = SHARP_ORDER.indexOf(mod(letter, 7));
  if (fifths > 0) return i < fifths ? 1 : 0;
  if (fifths < 0) return i >= 7 + fifths ? -1 : 0;
  return 0;
}
export const inKey = (step: number, fifths: number): Pitch => ({ step, alter: keyAlter(fifths, mod(step, 7)) });
/** Letter index of the major tonic for a key signature. */
export const tonicLetter = (fifths: number) => mod(fifths * 4, 7);

/** Staff position: 0 = bottom line, 8 = top line, odd = spaces. */
export const staffPos = (step: number, clef: Clef) => step - (clef === 'G' ? 30 : 18);

const isBlackPc = (m: number) => [1, 3, 6, 8, 10].includes(mod(m, 12));
export const isBlack = isBlackPc;
/** Spell a midi number as the nearest natural/sharp pitch: used for labels on keys. */
export function spell(midi: number): Pitch {
  const oct = Math.floor(midi / 12) - 1, pc = mod(midi, 12);
  const i = SEMI.indexOf(pc);
  return i >= 0 ? { step: oct * 7 + i, alter: 0 } : { step: oct * 7 + SEMI.indexOf(pc - 1), alter: 1 };
}
export function keyName(fifths: number, minor: boolean, mode: NameMode): string {
  const l = mod(tonicLetter(fifths) + (minor ? 5 : 0), 7);
  const t = pitchName({ step: 28 + l, alter: keyAlter(fifths, l) }, mode);
  return `${t} ${minor ? 'מינור' : 'מז׳ור'}`;
}
