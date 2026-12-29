// What makes each instrument different, as pure math.
// Scores, lessons and judging all speak *written* pitch. Only the microphone and the speaker
// deal in sounding pitch, and `transpose` is the one number that converts between them.
import type { VoiceName } from '../audio/voices';
import { mod } from './pitch';

export type InstId = 'piano' | 'guitar' | 'trumpet';
export const INSTRUMENT_IDS: InstId[] = ['piano', 'guitar', 'trumpet'];

/** sounding = written + transpose. Guitar is written an octave up; a B♭ trumpet a whole tone up. */
export const TRANSPOSE: Record<InstId, number> = { piano: 0, guitar: -12, trumpet: -2 };
export const VOICE_OF: Partial<Record<InstId, VoiceName>> = { guitar: 'guitar', trumpet: 'trumpet' };

/**
 * The microphone heard `heard`; the page is asking for one of `expected`. Which note do we report?
 *
 * Pitch detectors sometimes land an octave off on strings, so piano and guitar trust the page's
 * octave. A trumpet must not: C4, G4 and C5 all use no valves, and landing on the wrong one is
 * exactly the mistake a learner needs to hear about.
 */
export function heardAs(inst: InstId, heard: number, expected: number[]): number {
  if (expected.includes(heard) || inst === 'trumpet') return heard;
  return expected.find(m => mod(m - heard, 12) === 0) ?? heard;
}

// ---- guitar
/** Open strings as written, low (6th) to high (1st): E A D G B E. */
export const STRINGS = [52, 57, 62, 67, 71, 76];
export const STRING_NAMES = ['E3', 'A3', 'D4', 'G4', 'B4', 'E5'];
export const MAX_FRET = 12;
/** Where a written note is played in first position: the highest string that can reach it. */
export function fretOf(midi: number): { string: number; fret: number } | null {
  for (let s = STRINGS.length - 1; s >= 0; s--) {
    const fret = midi - STRINGS[s]!;
    if (fret >= 0) return fret <= MAX_FRET ? { string: s, fret } : null;
  }
  return null;
}

// ---- trumpet
const VALVES: Record<number, number[]> = {
  54: [1, 2, 3], 55: [1, 3], 56: [2, 3], 57: [1, 2], 58: [1], 59: [2],
  60: [], 61: [1, 2, 3], 62: [1, 3], 63: [2, 3], 64: [1, 2], 65: [1], 66: [2],
  67: [], 68: [2, 3], 69: [1, 2], 70: [1], 71: [2],
  72: [], 73: [1, 2], 74: [1], 75: [2], 76: [], 77: [1], 78: [2],
  79: [], 80: [2, 3], 81: [1, 2], 82: [1], 83: [2], 84: [],
};
export const valvesOf = (midi: number): number[] | null => VALVES[midi] ?? null;
export const valveText = (v: number[]) => (v.length ? v.join('+') : 'פתוח');

/** The notes a trumpet plays with no valves: the rungs the lips climb. */
export const PARTIALS = [60, 67, 72, 76, 79, 84];
const DROP = [0, 2, 1, 3]; // semitones each valve lowers: none, 1st, 2nd, 3rd
/** Which rung (0 = lowest) the lips must be on for this note. */
export function partialOf(midi: number): number {
  const v = valvesOf(midi);
  return v ? PARTIALS.indexOf(midi + v.reduce((a, k) => a + DROP[k]!, 0)) : -1;
}
