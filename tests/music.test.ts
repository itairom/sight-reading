import { describe, expect, test } from 'bun:test';
import { keyAlter, midiOf, P, pitchId, pitchName, spell, staffPos, tonicLetter } from '../src/music/pitch';
import { measureTicks, onsetsOf, parseLine, totalTicks } from '../src/music/score';
import { songScore, SONGS } from '../src/music/songs';

describe('pitch', () => {
  test('midi numbers', () => {
    expect(midiOf(P('C4'))).toBe(60);
    expect(midiOf(P('A4'))).toBe(69);
    expect(midiOf(P('Bb3'))).toBe(58);
    expect(midiOf(P('F#5'))).toBe(78);
    expect(pitchId(P('Eb4'))).toBe('Eb4');
  });
  test('staff positions', () => {
    expect(staffPos(P('E4').step, 'G')).toBe(0);
    expect(staffPos(P('F5').step, 'G')).toBe(8);
    expect(staffPos(P('G2').step, 'F')).toBe(0);
    expect(staffPos(P('C4').step, 'G')).toBe(-2);
    expect(staffPos(P('C4').step, 'F')).toBe(10);
  });
  test('key signatures', () => {
    expect(keyAlter(1, 3)).toBe(1);   // G major: F sharp
    expect(keyAlter(1, 0)).toBe(0);
    expect(keyAlter(-1, 6)).toBe(-1); // F major: B flat
    expect(keyAlter(-3, 5)).toBe(-1); // E flat major: A flat
    expect([0, 1, 2, -1, -2].map(tonicLetter)).toEqual([0, 4, 1, 3, 6]);
  });
  test('names', () => {
    expect(pitchName(P('G4'), 'do')).toBe('סול');
    expect(pitchName(P('F#4'), 'do')).toBe('פה דיאז');
    expect(pitchName(P('Bb4'), 'abc')).toBe('B♭');
    expect(pitchId(spell(61))).toBe('C#4');
  });
});

describe('songs', () => {
  for (const s of SONGS) test(`${s.id}: every bar is full`, () => {
    const sc = songScore(s.id), len = measureTicks(sc.time);
    for (const hand of ['r', 'l'] as const) {
      if (!s[hand]) continue;
      expect(parseLine(s[hand]!).length).toBe(sc.m.length);
      sc.m.forEach((bar, i) => expect(`${hand}${i}:${bar[hand].reduce((a, e) => a + e.d, 0)}`).toBe(`${hand}${i}:${len}`));
    }
    const on = onsetsOf(sc);
    expect(on.length).toBeGreaterThan(8);
    expect(on.at(-1)!.tick).toBeLessThan(totalTicks(sc));
    // two hands never fight over one key at the same moment
    for (const o of on) expect(new Set(o.notes.map(n => n.midi)).size).toBe(o.notes.length);
  });
  test('ties merge into one struck note', () => {
    const on = onsetsOf({ ...songScore('gymno') }, 'r');
    expect(on.at(-1)!.notes[0]!.dur).toBe(4 * 72);
  });
});
