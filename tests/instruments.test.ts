import { describe, expect, test } from 'bun:test';
import { renderNote } from '../src/audio/voices';
import { INSTRUMENTS } from '../src/game/instruments';
import { emptyDay, emptyState, merge, type State } from '../src/game/state';
import { NoteTracker } from '../src/input/detect';
import { generate } from '../src/music/generate';
import { fretOf, heardAs, partialOf, TRANSPOSE, valvesOf, VOICE_OF } from '../src/music/instrument';
import { midiOf, parsePitch } from '../src/music/pitch';
import { onsetsOf, parseLine, type Score } from '../src/music/score';
import { songScore } from '../src/music/songs';

const ids = ['guitar', 'trumpet'] as const;
const playable = { guitar: (m: number) => (fretOf(m)?.fret ?? 99) <= 5, trumpet: (m: number) => valvesOf(m) !== null };
const midis = (s: Score) => onsetsOf(s).flatMap(o => o.notes.map(n => n.midi));
const poolOf = (s?: string) => (s ? s.trim().split(/[\s+]+/).map(p => midiOf(parsePitch(p))) : []);

describe('courses', () => {
  for (const id of ids) {
    const inst = INSTRUMENTS[id], ok = playable[id];
    test(`${id}: every note a lesson asks for can be played on it`, () => {
      const bad: string[] = [];
      const check = (where: string, ms: number[]) => { for (const m of ms) if (!ok(m)) bad.push(`${where}: ${m}`); };
      for (const l of inst.lessons) for (const s of l.steps) {
        if (s.t === 'read' || s.t === 'name') { expect(s.l).toBeUndefined(); check(l.title, poolOf(s.r)); }
        if (s.t === 'find' || s.t === 'finger' || s.t === 'move') check(l.title, poolOf(s.pool));
        if (s.t === 'card' && s.fig?.k === 'notes') check(l.title, poolOf(s.fig.r));
        if (s.t === 'card' && s.fig?.k === 'score') check(l.title, parseLine(s.fig.r!).flat().flatMap(e => e.p.map(midiOf)));
        if (s.t === 'song') { const sc = songScore(s.id, { mono: true, oct: s.oct }); expect(sc.staves).toBe('r'); check(`${l.title} (song)`, midis(sc)); }
        if (s.t === 'play' || s.t === 'flash') for (let seed = 0; seed < 150; seed++) check(l.title, midis(generate(s.gen, seed)));
      }
      for (const lv of inst.levels) for (let seed = 0; seed < 200; seed++) check(lv.name, midis(generate(lv.spec, seed)));
      expect([...new Set(bad)]).toEqual([]);
    });
    test(`${id}: every world ends in something the jump exam can play`, () => {
      for (const w of inst.worlds) expect(w.lessons.at(-1)!.steps.some(s => (s.t === 'song' || s.t === 'play') && s.mode === 'tempo')).toBe(true);
    });
  }
});

test('trumpet fingerings sit on the right rung of the harmonic series', () => {
  for (let m = 54; m <= 84; m++) expect(partialOf(m)).toBeGreaterThanOrEqual(0);
  expect([60, 67, 72].map(partialOf)).toEqual([0, 1, 2]);
});

test('a wrong octave is forgiven on strings and reported on trumpet', () => {
  expect(heardAs('guitar', 40, [52])).toBe(52);
  expect(heardAs('trumpet', 70, [58])).toBe(70);
});

describe('the microphone hears each instrument across its range', () => {
  const sr = 48000;
  for (const [id, written] of [['guitar', [52, 55, 57, 60, 64, 67, 71, 76, 79]], ['trumpet', [55, 58, 60, 64, 67, 72, 76, 79]]] as const) {
    test(id, () => {
      const got: number[] = [], want = written.map(m => m + TRANSPOSE[id]);
      for (const m of want) {
        const t = new NoteTracker(sr), note = renderNote(VOICE_OF[id]!, m, sr), lead = 8192, x = new Float32Array(lead + sr);
        x.set(note.subarray(0, sr).map(v => v * 0.3), lead);
        t.snap = (heard, expected) => heardAs(id, heard, expected);
        t.expect([m], false);
        let first: number | undefined;
        for (let end = 8192; end <= x.length && first === undefined; end += 720) first = t.process(x.subarray(end - 8192, end), end / sr)[0]?.midi;
        got.push(first ?? -1);
      }
      expect(got).toEqual(want);
    });
  }
});

describe('the piano progress is safe', () => {
  const old = (): State => {
    const s = emptyState('a');
    delete (s.settings as Partial<State['settings']>).instrument; delete (s.settings as Partial<State['settings']>).others;
    s.onboarded = true; s.lessons['3-2'] = { stars: 3, best: 1, n: 2, at: 9 }; s.days['2026-12-28'] = { a: { ...emptyDay(), xp: 40 } };
    return s;
  };
  test('a save from before the other instruments loads unchanged', () => {
    const saved = old(), m = merge(emptyState('a'), saved);
    expect(m.lessons).toEqual(saved.lessons); expect(m.days).toEqual(saved.days); expect(m.more).toBeUndefined();
  });
  test('guitar progress from another device arrives without touching the piano', () => {
    const phone = old(), mac = emptyState('mac'), g = emptyState('mac');
    g.lessons['1-1'] = { stars: 2, best: 0.9, n: 1, at: 3 }; mac.more = { guitar: g };
    const m = merge(phone, mac);
    expect(m.lessons).toEqual(phone.lessons);
    expect(m.more!.guitar!.lessons['1-1']!.stars).toBe(2); expect(m.more!.guitar!.device).toBe('a');
    expect(merge(m, mac)).toEqual(m);
  });
  test('an old app that knows nothing of instruments cannot erase them', () => {
    const now = old(), g = emptyState('a'); g.lessons['1-1'] = { stars: 1, best: 0.5, n: 1, at: 1 }; now.more = { guitar: g };
    expect(merge(now, old()).more!.guitar!.lessons['1-1']).toBeDefined();
  });
});
