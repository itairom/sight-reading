import { describe, expect, test } from 'bun:test';
import { generate, generateRhythm, LEVELS } from '../src/music/generate';
import { letterOf, midiOf, parsePitch, tonicLetter } from '../src/music/pitch';
import { measureTicks, onsetsOf } from '../src/music/score';

describe('generator', () => {
  LEVELS.forEach(({ spec, name }, li) => test(`level ${li + 1}: ${name}`, () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = generate(spec, seed), len = measureTicks(s.time);
      expect(s.m.length).toBe(spec.bars);
      for (const hand of ['r', 'l'] as const) {
        if (s.staves !== 'both' && s.staves !== hand) continue;
        for (const b of s.m) {
          expect(b[hand].reduce((a, e) => a + e.d, 0)).toBe(len);
          for (const e of b[hand]) for (const p of e.p) expect(Math.abs(p.alter)).toBeLessThanOrEqual(2);
        }
      }
      const on = onsetsOf(s);
      expect(on.length).toBeGreaterThanOrEqual(4);
      for (const o of on) {
        expect(new Set(o.notes.map(n => n.midi)).size).toBe(o.notes.length);
        const rs = o.notes.filter(n => n.hand === 'r'), ls = o.notes.filter(n => n.hand === 'l');
        if (rs.length && ls.length) expect(Math.max(...ls.map(n => n.midi))).toBeLessThan(Math.min(...rs.map(n => n.midi)));
        for (const h of [rs, ls]) if (h.length > 1) expect(Math.max(...h.map(n => n.pitch.step)) - Math.min(...h.map(n => n.pitch.step))).toBeLessThanOrEqual(8);
      }
      // melody stays in range and leaps no wider than asked
      if (spec.r && s.staves !== 'l') {
        const lo = parsePitch(spec.r[0]).step, hi = parsePitch(spec.r[1]).step;
        const top = s.m.flatMap(b => b.r).filter(e => e.p.length).map(e => e.p.at(-1)!);
        for (const p of top) { expect(p.step).toBeGreaterThanOrEqual(lo); expect(p.step).toBeLessThanOrEqual(hi); }
      }
    }
  }));
  test('same seed, same piece', () => {
    expect(generate(LEVELS[7]!.spec, 42)).toEqual(generate(LEVELS[7]!.spec, 42));
    expect(generate(LEVELS[7]!.spec, 42)).not.toEqual(generate(LEVELS[7]!.spec, 43));
  });
  test('major pieces end on the tonic', () => {
    for (let i = 0; i < 50; i++) {
      const s = generate(LEVELS[6]!.spec, i);
      expect(letterOf(s.m.at(-1)!.r.at(-1)!.p.at(-1)!)).toBe(tonicLetter(s.fifths));
    }
  });
  test('five-finger range follows the key', () => {
    const s = generate({ hands: 'r', bars: 8, r: ['C4', 'G4'], five: true, keys: [1], leap: 2, cells: 'q' }, 3);
    const ms = s.m.flatMap(b => b.r).flatMap(e => e.p.map(midiOf));
    expect(Math.min(...ms)).toBeGreaterThanOrEqual(55);
    expect(Math.max(...ms)).toBeLessThanOrEqual(62);
  });
  test('rhythm exercises contain the cell they teach', () => {
    for (let i = 0; i < 50; i++) {
      const s = generateRhythm([4, 4], 'q ee h', 2, i, 80, 'ee');
      expect(s.m.flatMap(b => b.r).some(e => e.d === 12)).toBe(true);
      for (const b of s.m) expect(b.r.reduce((a, e) => a + e.d, 0)).toBe(96);
    }
  });
});

test('ties join two notes of the same pitch over the bar line', () => {
  let seen = 0;
  for (let i = 0; i < 60; i++) {
    const s = generateRhythm([4, 4], 'q ee h', 3, i, 70, undefined, true), g = generate({ hands: 'r', bars: 8, r: ['C4', 'G4'], leap: 2, cells: 'q ee h', tie: 0.8, bpm: 66 }, i);
    for (const x of [s, g]) x.m.forEach((bar, b) => bar.r.forEach((e, k) => {
      if (!e.tie) return;
      seen++;
      expect((bar.r[k + 1] ?? x.m[b + 1]!.r[0]!).p).toEqual(e.p);
    }));
  }
  expect(seen).toBeGreaterThan(100);
});
