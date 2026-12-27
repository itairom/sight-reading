import { mod } from './pitch';
import type { Onset, TNote } from './score';

const same = (a: number, b: number, octaveFree: boolean) => a === b || (octaveFree && mod(a - b, 12) === 0);

export type WaitResult =
  | { kind: 'wrong' }
  | { kind: 'dup' }
  | { kind: 'partial'; note: TNote; onset: Onset }
  | { kind: 'advance'; note: TNote; onset: Onset };

/** "Wait for me" mode: the music stands still until every note of the moment has been played. */
export class WaitMatcher {
  i = 0;
  private got = new Set<TNote>();
  constructor(readonly onsets: Onset[], private octaveFree = false) {}
  get current(): Onset | undefined { return this.onsets[this.i]; }
  get done() { return this.i >= this.onsets.length; }
  remaining(): TNote[] { return this.current?.notes.filter(n => !this.got.has(n)) ?? []; }
  press(midi: number): WaitResult {
    const onset = this.current;
    if (!onset) return { kind: 'dup' };
    const left = this.remaining();
    const note = left.find(n => n.midi === midi) ?? left.find(n => same(n.midi, midi, this.octaveFree));
    if (!note) return { kind: [...this.got].some(n => same(n.midi, midi, this.octaveFree)) ? 'dup' : 'wrong' };
    this.got.add(note);
    if (this.got.size < onset.notes.length) return { kind: 'partial', note, onset };
    this.i++;
    this.got.clear();
    return { kind: 'advance', note, onset };
  }
}

export interface TempoStats { total: number; hits: number; missed: number; extras: number; tight: number; accuracy: number; lag: number }

/** "Keep going" mode: the beat never stops and each note has a window in which it counts. */
export class TempoJudge {
  private open: { note: TNote; t: number }[];
  private dts: number[] = [];
  private extras = 0;
  private missed = 0;
  readonly total: number;
  /** @param at seconds at which a tick should sound */
  constructor(onsets: Onset[], at: (tick: number) => number, readonly window: number, private opt: { octaveFree?: boolean; anyKey?: boolean } = {}) {
    const list = opt.anyKey ? onsets.map(o => ({ ...o, notes: o.notes.slice(0, 1) })) : onsets;
    this.open = list.flatMap(o => o.notes.map(note => ({ note, t: at(o.tick) })));
    this.total = this.open.length;
  }
  press(midi: number, t: number): { kind: 'hit'; note: TNote; dt: number } | { kind: 'extra' } {
    let best = -1;
    this.open.forEach((o, i) => {
      if (Math.abs(o.t - t) > this.window) return;
      if (!this.opt.anyKey && !same(o.note.midi, midi, !!this.opt.octaveFree)) return;
      if (best < 0 || Math.abs(o.t - t) < Math.abs(this.open[best]!.t - t)) best = i;
    });
    if (best < 0) { this.extras++; return { kind: 'extra' }; }
    const { note, t: due } = this.open.splice(best, 1)[0]!;
    this.dts.push(t - due);
    return { kind: 'hit', note, dt: t - due };
  }
  /** Notes whose window has closed by time t. */
  sweep(t: number): TNote[] {
    const late = this.open.filter(o => o.t + this.window < t).map(o => o.note);
    if (late.length) { this.open = this.open.filter(o => o.t + this.window >= t); this.missed += late.length; }
    return late;
  }
  stats(): TempoStats {
    const hits = this.dts.length, sorted = [...this.dts].sort((a, b) => a - b);
    return {
      total: this.total, hits, missed: this.missed, extras: this.extras,
      tight: hits ? this.dts.filter(d => Math.abs(d) < this.window * 0.5).length / hits : 0,
      accuracy: this.total ? hits / (this.total + this.extras * 0.5) : 0,
      lag: sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 0,
    };
  }
}
export const windowFor = (beatSec: number) => Math.min(0.28, Math.max(0.12, beatSec * 0.32));
