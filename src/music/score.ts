import { type Clef, type Pitch, midiOf, parsePitch } from './pitch';

/** Ticks per quarter note. 24 divides cleanly into sixteenths (6) and eighth triplets (8). */
export const Q = 24;

export interface Ev {
  p: Pitch[];        // empty = rest
  d: number;         // ticks
  tie?: boolean;     // tied to the next event with the same pitches
  tri?: boolean;     // member of an eighth-note triplet
  f?: number;        // fingering shown above the note
}
export interface Measure { r: Ev[]; l: Ev[] }
export type Hand = 'r' | 'l';
export interface Score {
  title?: string;
  by?: string;
  fifths: number;
  minor?: boolean;
  time: [number, number];
  bpm: number;       // in beats, see beatTicks
  staves: 'r' | 'l' | 'both' | 'x'; // x = one-line rhythm staff
  clefs: { r: Clef; l: Clef };
  m: Measure[];
  chords?: number[][]; // one backing chord per bar, as midi notes
}

export const measureTicks = (t: [number, number]) => (t[0] * 4 * Q) / t[1];
export const isCompound = (t: [number, number]) => t[1] === 8 && t[0] > 3 && t[0] % 3 === 0;
export const beatTicks = (t: [number, number]) => (isCompound(t) ? (3 * Q) / 2 : (4 * Q) / t[1]);

const DUR: Record<string, number> = { w: 96, h: 48, q: 24, e: 12, s: 6, t: 8 };

/**
 * Compact notation: "C4q D4e. [C4 E4 G4]h Rq G4h~ | ..."
 * w h q e s = whole..sixteenth, t = triplet eighth, "." = dotted, "~" = tie, "^3" = finger.
 */
export function parseLine(src: string): Ev[][] {
  return src.split('|').map(s => s.trim()).filter(Boolean).map(bar => {
    const out: Ev[] = [];
    for (const tok of bar.match(/\[[^\]]+\]\S*|\S+/g) ?? []) {
      const m = /^(?:\[([^\]]+)\]|(R)|([A-G](?:##|bb|#|b|n)?-?\d))([whqest])(\.)?(~)?(?:\^(\d))?$/.exec(tok);
      if (!m) throw new Error(`bad token "${tok}" in "${bar}"`);
      const d = DUR[m[4]!]! * (m[5] ? 1.5 : 1);
      const p = m[2] ? [] : (m[1] ? m[1].trim().split(/\s+/) : [m[3]!]).map(parsePitch);
      p.sort((a, b) => a.step - b.step);
      const ev: Ev = { p, d };
      if (m[6]) ev.tie = true;
      if (m[4] === 't') ev.tri = true;
      if (m[7]) ev.f = Number(m[7]);
      out.push(ev);
    }
    return out;
  });
}

export interface TNote {
  id: string; midi: number; pitch: Pitch; tick: number; dur: number; hand: Hand; m: number; clef: Clef;
}
export interface Onset { tick: number; notes: TNote[] }

export const noteId = (hand: Hand, m: number, ev: number, i: number) => `${hand}${m}.${ev}.${i}`;

/** Everything that must be struck, in time order. Tied-over notes are merged into the first one. */
export function onsetsOf(s: Score, hands: 'r' | 'l' | 'both' = 'both'): Onset[] {
  const len = measureTicks(s.time), byTick = new Map<number, TNote[]>();
  for (const hand of ['r', 'l'] as const) {
    if (hands !== 'both' && hands !== hand) continue;
    let held = new Map<number, TNote>();
    s.m.forEach((bar, m) => {
      let t = m * len;
      bar[hand].forEach((ev, e) => {
        const next = new Map<number, TNote>();
        ev.p.forEach((pitch, i) => {
          const midi = midiOf(pitch), prev = held.get(midi);
          let note = prev;
          if (prev) prev.dur += ev.d;
          else {
            note = { id: noteId(hand, m, e, i), midi, pitch, tick: t, dur: ev.d, hand, m, clef: s.clefs[hand] };
            if (!byTick.has(t)) byTick.set(t, []);
            byTick.get(t)!.push(note);
          }
          if (ev.tie) next.set(midi, note!);
        });
        held = next;
        t += ev.d;
      });
    });
  }
  return [...byTick].sort((a, b) => a[0] - b[0]).map(([tick, notes]) => ({ tick, notes }));
}

export const totalTicks = (s: Score) => s.m.length * measureTicks(s.time);
export const secPerTick = (s: Score, bpm = s.bpm) => 60 / bpm / beatTicks(s.time);

/** Lowest and highest midi per hand, for sizing the on-screen keyboard. */
export function rangeOf(s: Score): { r?: [number, number]; l?: [number, number] } {
  const out: { r?: [number, number]; l?: [number, number] } = {};
  for (const hand of ['r', 'l'] as const) {
    const ms = s.m.flatMap(b => b[hand].flatMap(e => e.p.map(midiOf)));
    if (ms.length) out[hand] = [Math.min(...ms), Math.max(...ms)];
  }
  return out;
}
