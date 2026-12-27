import { describe, expect, test } from 'bun:test';
import { renderNote } from '../src/audio/voices';
import { type Heard, NoteTracker } from '../src/input/detect';

const SR = 44100;
/** Mix notes into one recording, then feed it to the tracker as the browser would, every 17 ms. */
function listen(notes: { midi: number; at: number; dur?: number; gain?: number }[], expect: (i: number) => { midis: number[]; poly: boolean }, noise = 0.0008, hop = () => 750) {
  const end = Math.max(...notes.map(n => n.at)) + 0.8, buf = new Float32Array(Math.floor(SR * end) + 8192);
  for (let i = 0; i < buf.length; i++) buf[i] = (Math.random() - 0.5) * 2 * noise;
  for (const n of notes) {
    const x = renderNote('piano', n.midi, SR), len = Math.floor((n.dur ?? 3) * SR), s = 8192 + Math.floor(n.at * SR);
    for (let i = 0; i < x.length && s + i < buf.length; i++) buf[s + i]! += x[i]! * (n.gain ?? 0.25) * (i > len ? Math.exp(-(i - len) / (SR * 0.06)) : 1);
  }
  const tr = new NoteTracker(SR), heard: Heard[] = [];
  let i = 0, left = new Set(expect(0).midis);
  for (let e = 8192; e < buf.length; e += hop()) {
    const ex = expect(i);
    tr.expect(ex.midis, ex.poly);
    for (const h of tr.process(buf.subarray(e - 8192, e), (e - 8192) / SR)) {
      heard.push(h);
      if (h.right) { left.delete(h.midi); if (!left.size) { i++; left = new Set(expect(i).midis); } }
    }
  }
  return heard;
}

describe('microphone tracking', () => {
  test('hears single notes across the keyboard', () => {
    for (let m = 36; m <= 88; m++) {
      const h = listen([{ midi: m, at: 0.3 }], () => ({ midis: [], poly: false }));
      expect(`${m}:${h.map(x => x.midi)}`).toBe(`${m}:${m}`);
      expect(Math.abs(h[0]!.t - 0.3)).toBeLessThan(0.06);
    }
  });
  test('follows a melody with repeated notes, legato and detached', () => {
    const tune = [60, 60, 62, 64, 64, 65, 67, 67, 64, 60];
    for (const dur of [0.28, 0.42]) {
      const h = listen(tune.map((midi, i) => ({ midi, at: 0.2 + i * 0.4, dur })), i => ({ midis: tune[i] ? [tune[i]!] : [], poly: false }));
      expect(h.map(x => x.midi)).toEqual(tune);
    }
  });
  test('reports a wrong note as what it was', () => {
    const h = listen([{ midi: 62, at: 0.2, dur: 0.3 }, { midi: 60, at: 0.8 }], () => ({ midis: [60], poly: false }));
    expect(h.map(x => [x.midi, x.right])).toEqual([[62, false], [60, true]]);
  });
  test('confirms chords', () => {
    const chords = [[48, 52, 55], [60, 64, 67], [47, 50, 55], [53, 57, 60, 65], [43, 62], [50, 66]];
    for (const c of chords) {
      const h = listen(c.map(midi => ({ midi, at: 0.3, gain: 0.16 })), i => ({ midis: i ? [] : c, poly: true }));
      expect(h.filter(x => x.right).map(x => x.midi).sort()).toEqual(c);
    }
  });
  test('does not accept a chord with a wrong note in it', () => {
    let accepted = 0;
    for (const [played, wanted] of [[[48, 52, 55], [48, 53, 57]], [[60, 63, 67], [60, 64, 67]], [[55, 59, 62], [55, 60, 64]]] as const) {
      const h = listen(played.map(midi => ({ midi, at: 0.3, gain: 0.16 })), i => ({ midis: i ? [] : [...wanted], poly: true }));
      if (wanted.every(w => h.some(x => x.right && x.midi === w))) accepted++;
    }
    expect(accepted).toBe(0);
  });
  test('hears a melody over a held bass note', () => {
    const steps = [[48, 64], [65], [67], [43, 65], [64]];
    const notes = steps.flatMap((s, i) => s.map(midi => ({ midi, at: 0.2 + i * 0.5, dur: midi < 55 ? 1.4 : 0.45, gain: 0.18 })));
    for (let k = 0; k < 8; k++) { // the room noise differs every time
      const h = listen(notes, i => ({ midis: steps[i] ?? [], poly: true }));
      expect(h.filter(x => x.right).map(x => x.midi).sort()).toEqual(steps.flat().sort());
      expect(h.filter(x => !x.right).length).toBe(0);
    }
  });
  test('hears each note once when frames arrive slowly and unevenly', () => {
    const tune = [60, 62, 64, 60, 60, 67];
    for (const base of [660, 1100, 1600]) for (let k = 0; k < 4; k++) {
      const notes = tune.map((midi, i) => ({ midi, at: 0.3 + i * 0.5, dur: 0.45, gain: 0.3 }));
      const h = listen(notes, i => ({ midis: tune[i] ? [tune[i]!] : [], poly: false }), 0.001, () => Math.round(base * (0.6 + Math.random() * 1.1)));
      expect(h.map(x => x.midi)).toEqual(tune);
      const c = listen([48, 64].map(midi => ({ midi, at: 0.3, gain: 0.25 })), () => ({ midis: [48, 64], poly: true }), 0.001, () => Math.round(base * (0.6 + Math.random() * 1.1)));
      expect(c.map(x => x.midi).sort()).toEqual([48, 64]);
    }
  });
  test('stays quiet in a quiet room', () => {
    const h = listen([{ midi: 60, at: 0.3, gain: 0 }], () => ({ midis: [60], poly: false }), 0.003);
    expect(h).toEqual([]);
  });
});
