import { describe, expect, test } from 'bun:test';
import { TempoJudge, WaitMatcher, windowFor } from '../src/music/judge';
import { onsetsOf, parseLine, type Score } from '../src/music/score';

const one = (line: string, left?: string): Score => { const r = parseLine(line), l = left ? parseLine(left) : r.map(() => []); return { fifths: 0, time: [4, 4], bpm: 60, staves: left ? 'both' : 'r', clefs: { r: 'G', l: 'F' }, m: r.map((x, i) => ({ r: x, l: l[i]! })) }; };

describe('WaitMatcher', () => {
  test('walks through a melody and ignores nothing but the right key', () => {
    const m = new WaitMatcher(onsetsOf(one('C4q D4q E4h')));
    expect(m.press(61).kind).toBe('wrong');
    expect(m.press(60).kind).toBe('advance');
    expect(m.press(62).kind).toBe('advance');
    expect(m.done).toBe(false);
    expect(m.press(64).kind).toBe('advance');
    expect(m.done).toBe(true);
  });
  test('a chord advances only once all its notes were played, in any order', () => {
    const m = new WaitMatcher(onsetsOf(one('[C4 E4]h G4h', 'C3w')));
    expect(m.press(64).kind).not.toBe('advance');
    expect(m.press(48).kind).not.toBe('advance');
    expect(m.press(60).kind).toBe('advance');
    expect(m.press(67).kind).toBe('advance');
    expect(m.done).toBe(true);
  });
});

describe('TempoJudge', () => {
  const on = onsetsOf(one('C4q D4q E4q F4q')), when = (t: number) => (t / 24) * 1; // 24 ticks a quarter, one second each
  test('perfect playing scores 100%', () => {
    const j = new TempoJudge(on, when, windowFor(1));
    [60, 62, 64, 65].forEach((m, i) => expect(j.press(m, i + 0.02).kind).toBe('hit'));
    expect(j.sweep(9)).toHaveLength(0);
    expect(j.stats()).toMatchObject({ hits: 4, total: 4, extras: 0, accuracy: 1 });
  });
  test('late, wrong and missing notes cost points, and each note is reported missing once', () => {
    const j = new TempoJudge(on, when, windowFor(1));
    j.press(60, 0); j.press(63, 1); j.press(64, 2.9);
    expect(j.sweep(9)).toHaveLength(3);
    expect(j.sweep(10)).toHaveLength(0);
    const s = j.stats();
    expect(s.hits).toBe(1); expect(s.accuracy).toBeLessThan(0.3);
  });
  test('the same key cannot be counted twice', () => {
    const j = new TempoJudge(on, when, windowFor(1));
    expect(j.press(60, 0).kind).toBe('hit');
    expect(j.press(60, 0.05).kind).not.toBe('hit');
  });
});
