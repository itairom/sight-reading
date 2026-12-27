import { inKey, isBlack, midiOf, mod, parsePitch, type Pitch, tonicLetter } from './pitch';
import { type Rng, pick, rng, weighted } from './rng';
import { beatTicks, type Ev, isCompound, type Measure, measureTicks, type Score } from './score';

export type Texture = 'held' | 'half' | 'fifth' | 'chords' | 'chords2' | 'waltz' | 'oom' | 'alberti' | 'broken' | 'melody' | 'octave';

export interface GenSpec {
  hands: 'r' | 'l' | 'alt' | 'both';
  bars: 4 | 8;
  time?: [number, number][];
  keys?: number[];
  minor?: boolean | 'mix';
  /** Ranges as written in C. With `five`, they slide so the lowest note is the tonic. */
  r?: [string, string];
  l?: [string, string];
  five?: boolean;
  leap: number;                      // widest melodic move in steps (1 = second, 2 = third ...)
  fav?: number;                      // melodic move to favour
  cells: string;                     // rhythm cells, repeated names weigh more
  must?: string;                     // a cell that has to appear
  lh?: Texture[];
  tie?: number;                      // chance of tying a note over the bar line
  chroma?: number;                   // chance of a chromatic approach note
  dbl?: number;                      // chance of a double note in the right hand
  bpm?: number;
}

/** Rhythm cells in ticks. Negative = rest. */
const CELLS: Record<string, number[]> = {
  q: [24], h: [48], dh: [72], w: [96], ee: [12, 12], qe: [36, 12], ssss: [6, 6, 6, 6], ess: [12, 6, 6], sse: [6, 6, 12],
  des: [18, 6], syn: [12, 24, 12], tri: [8, 8, 8], qr: [-24], hr: [-48], er: [-12, 12],
};
const CELLS68: Record<string, number[]> = {
  dq: [36], dh: [72], qe: [24, 12], eee: [12, 12, 12], eq: [12, 24], sic: [18, 6, 12], sse: [6, 6, 12, 12], er: [-12, 12, 12],
};
interface RCell { d: number; name: string }

function rhythmBar(r: Rng, time: [number, number], cells: string[], last: boolean): RCell[] {
  const len = measureTicks(time), comp = isCompound(time), table = comp ? CELLS68 : CELLS, beat = beatTicks(time);
  if (last) {
    const ends = comp ? [[72], [36, 36]] : len === 96 ? [[48, 48], [24, 24, 48], [96]] : len === 72 ? [[72], [24, 48]] : [[48], [24, 24]];
    return pick(r, ends).map(d => ({ d, name: 'end' }));
  }
  const out: RCell[] = [];
  let t = 0;
  while (t < len) {
    const beatNo = t / beat;
    const ok = cells.filter(c => {
      const cell = table[c];
      if (!cell) return false;
      const size = cell.reduce((a, b) => a + Math.abs(b), 0);
      if (t + size > len) return false;
      if (size > beat && size < len && len === 96 && beatNo % 2) return false; // keep the middle of the bar visible
      if (size === 72 && t) return false;
      if (t === 0 && cell[0]! < 0 && r() < 0.7) return false;
      return true;
    });
    const name = ok.length ? pick(r, ok) : comp ? 'dq' : 'q';
    for (const d of table[name]!) { out.push({ d, name }); t += Math.abs(d); }
  }
  if (out.every(c => c.d < 0)) return rhythmBar(r, time, cells, last);
  return out;
}

const PROG4 = [[0, 3, 4, 0], [0, 4, 4, 0], [0, 5, 4, 0], [0, 3, 0, 0], [0, 1, 4, 0], [0, 4, 0, 0]];
const PROG8 = [[0, 3, 0, 4, 0, 3, 4, 0], [0, 5, 3, 4, 0, 5, 4, 0], [0, 0, 3, 4, 5, 1, 4, 0], [0, 4, 5, 3, 0, 3, 4, 0], [0, 2, 3, 0, 1, 4, 4, 0]];

export function generate(spec: GenSpec, seed: number): Score {
  const r = rng(seed);
  const time = pick(r, spec.time ?? [[4, 4]] as [number, number][]);
  const fifths = pick(r, spec.keys ?? [0]);
  const minor = spec.minor === 'mix' ? r() < 0.4 : !!spec.minor;
  const tonic = mod(tonicLetter(fifths) + (minor ? 5 : 0), 7);
  const len = measureTicks(time), comp = isCompound(time), beat = beatTicks(time);
  const range = (x: [string, string]): [number, number] => {
    const [lo, hi] = [parsePitch(x[0]).step, parsePitch(x[1]).step];
    if (!spec.five) return [lo, hi];
    const up = mod(tonic - mod(lo, 7), 7), shift = up > 3 ? up - 7 : up;
    return [lo + shift, hi + shift];
  };
  const R = range(spec.r ?? ['C4', 'G4']), L = range(spec.l ?? ['C3', 'G3']);
  const prog = pick(r, spec.bars === 4 ? PROG4 : PROG8);
  const degree = (step: number) => mod(step - tonic, 7);
  const chordHas = (c: number, step: number) => [0, 2, 4].includes(mod(degree(step) - c, 7));
  const leading = (step: number) => minor && degree(step) === 6;
  const tune = (step: number, chord: number): Pitch => {
    const p = inKey(step, fifths);
    if (chord === 4 && leading(step)) p.alter += 1;
    return p;
  };

  // Rhythm: the second half of a phrase echoes the first, as real tunes do.
  const cells = spec.cells.trim().split(/\s+/);
  let bars: RCell[][] = [];
  for (let tries = 0; tries < 60; tries++) {
    bars = [];
    for (let b = 0; b < spec.bars; b++) {
      const last = b === spec.bars - 1 || (spec.bars === 8 && b === 3 && r() < 0.6);
      const echo = b >= spec.bars / 2 && !last && r() < 0.65 ? bars[b - spec.bars / 2] : undefined;
      bars.push(echo && echo[0]!.name !== 'end' ? echo : rhythmBar(r, time, cells, last));
    }
    if (!spec.must || bars.flat().filter(c => c.name === spec.must).length >= (CELLS[spec.must] ?? CELLS68[spec.must])!.length * 2) break;
  }

  const melodyHand = (b: number): 'r' | 'l' => (spec.hands === 'l' ? 'l' : spec.hands === 'alt' ? (Math.floor(b / (spec.bars / 4)) % 2 ? 'l' : 'r') : 'r');
  const pos: Record<'r' | 'l', number | null> = { r: null, l: null };
  let dir = r() < 0.5 ? 1 : -1, repeats = 0;

  /** Choose the next melody step: chord tones on strong beats, momentum, and no leaving the range. */
  const nextStep = (hand: 'r' | 'l', chord: number, strong: boolean, final: boolean): number => {
    const [lo, hi] = hand === 'r' ? R : L, cur = pos[hand];
    const all = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    if (final) {
      const from = cur ?? (lo + hi) / 2;
      const near = (deg: number) => all.filter(s => degree(s) === deg).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0];
      return near(0) ?? near(2) ?? near(4) ?? all[0]!;
    }
    if (cur === null) return pick(r, all.filter(s => chordHas(chord, s)).concat(all.filter(s => degree(s) === 0)).filter(s => s <= hi)) ?? lo;
    const cand = all.filter(s => Math.abs(s - cur) <= spec.leap);
    return weighted(r, cand, s => {
      const gap = Math.abs(s - cur);
      let w = gap === 0 ? (repeats ? 0.05 : 0.45) : gap === 1 ? 3 : gap === 2 ? 1.6 : gap <= 4 ? 0.7 : 0.35;
      if (spec.fav && gap === spec.fav) w *= 4;
      if (chordHas(chord, s)) w *= strong ? 4 : 1.3; else if (gap > 1) w *= 0.25;
      if (gap && Math.sign(s - cur) === dir) w *= 1.7;
      if ((s === lo || s === hi) && all.length > 4) w *= 0.7;
      return w;
    });
  };

  const m: Measure[] = [];
  const memory: { hand: 'r' | 'l'; steps: number[] }[] = [];
  bars.forEach((bar, b) => {
    const hand = melodyHand(b), chord = prog[b]!, steps: number[] = [];
    const prior = memory[b - spec.bars / 2];
    const quote = prior && prior.hand === hand && bar === bars[b - spec.bars / 2] && r() < 0.45 ? prior.steps : null;
    let t = 0, k = 0;
    const evs: Ev[] = bar.map((c, i) => {
      const d = Math.abs(c.d);
      if (c.d < 0) { t += d; return { p: [], d }; }
      const strong = t % (comp ? 36 : 48) === 0, final = b === spec.bars - 1 && i === bar.length - 1;
      const step = quote ? quote[k]! : nextStep(hand, chord, strong, final), cur = pos[hand];
      if (cur !== null && step !== cur) { dir = Math.sign(step - cur); repeats = 0; } else repeats++;
      pos[hand] = step; steps.push(step); k++; t += d;
      const ev: Ev = { p: [tune(step, chord)], d };
      if (c.name === 'tri') ev.tri = true;
      return ev;
    });
    memory.push({ hand, steps });
    m.push({ r: hand === 'r' ? evs : [], l: hand === 'l' ? evs : [] });
  });

  // Chromatic colour: a weak note a whole tone under the next one is raised to lean into it, or a lower
  // neighbour is raised when a note is left and returned to. Sparingly, and never as an E or B sharp.
  if (spec.chroma) for (const hand of ['r', 'l'] as const) {
    const line = m.flatMap(b => b[hand]);
    let last = -9;
    line.forEach((e, i) => {
      const n = line[i + 1], a = line[i - 1], p = e.p[0];
      if (i - last < 5 || e.p.length !== 1 || n?.p.length !== 1 || p!.alter > 0) return;
      const under = n.p[0]!.step === p!.step + 1 && midiOf(n.p[0]!) - midiOf(p!) === 2, back = a?.p.length === 1 && a.p[0]!.step === n.p[0]!.step;
      if (!under || !(i % 2 || back) || (p!.alter === 0 && !isBlack(midiOf(p!) + 1))) return;
      if (r() < spec.chroma! + (back ? 0.2 : 0)) { p!.alter += 1; last = i; }
    });
  }
  if (spec.tie) m.forEach((bar, b) => {
    const e = bar.r.at(-1), n = m[b + 1]?.r[0], p = e?.p[0];
    if (!e || !p || !n || e.p.length !== 1 || n.p.length !== 1 || b >= m.length - 2 || p.alter !== inKey(p.step, fifths).alter || r() >= spec.tie!) return;
    n.p = [{ ...p }]; e.tie = true;
  });
  if (spec.dbl) m.forEach((bar, b) => {
    let t = 0;
    for (const e of bar.r) {
      const top = e.p[0];
      if (top && e.d >= 24 && t % (comp ? 36 : 48) === 0 && r() < spec.dbl!) {
        const under = [2, 5, 3, 4].map(g => top.step - g).find(s => s >= R[0] - 2 && chordHas(prog[b]!, s));
        if (under !== undefined) e.p = [tune(under, prog[b]!), top];
      }
      t += e.d;
    }
  });

  // Left hand.
  if (spec.hands === 'both') {
    const texture = pick(r, (spec.lh ?? ['held']).filter(x => (x !== 'waltz' || len === 72) && (x !== 'oom' || len === 96)).concat(spec.lh?.length ? [] : ['held']));
    let prevTop = (L[0] + L[1]) / 2, walk: number | null = null;
    m.forEach((bar, b) => {
      const c = prog[b]!, last = b === spec.bars - 1;
      const at = (deg: number, from = L[0]) => { let s = from; while (degree(s) !== mod(deg, 7)) s++; return s; };
      const root = at(c), fit = (s: number) => { while (s > L[1]) s -= 7; while (s < L[0]) s += 7; return Math.min(s, Math.max(L[1], s - 7)); };
      const fifth = root + 4 <= L[1] ? root + 4 : fit(root + 4);
      const triad = () => {
        const opts: number[][] = [];
        for (let s = L[0]; s + 4 <= L[1]; s++) {
          const set = [s, s + 1, s + 2, s + 3, s + 4, s + 5].filter(x => x <= L[1] && chordHas(c, x)).slice(0, 3);
          if (set[0] === s && set.length === 3) opts.push(set);
        }
        const best = opts.sort((a, z) => Math.abs(a[2]! - prevTop) - Math.abs(z[2]! - prevTop))[0] ?? [root];
        prevTop = best.at(-1)!;
        return best;
      };
      const ev = (steps: number[], d: number): Ev => ({ p: [...new Set(steps)].sort((a, z) => a - z).map(s => tune(s, c)), d });
      const fill = (steps: number[], d: number) => Array.from({ length: len / d }, (_, i) => ev([steps[i % steps.length]!], d));
      let out: Ev[];
      if (last) out = texture === 'chords' || texture === 'chords2' || texture === 'waltz' || texture === 'oom' || texture === 'alberti' ? [ev(triad(), len)] : texture === 'octave' ? [ev([root, root + 7], len)] : [ev([root], len)];
      else if (texture === 'held') out = [ev([r() < 0.75 ? root : fifth], len)];
      else if (texture === 'half') out = len === 96 ? [ev([root], 48), ev([r() < 0.6 ? fifth : fit(root + 2)], 48)] : comp ? [ev([root], 36), ev([fifth], 36)] : [ev([root], 48), ev([fifth], 24)];
      else if (texture === 'fifth') out = [ev([root, fifth], len)];
      else if (texture === 'chords') out = [ev(triad(), len)];
      else if (texture === 'chords2') { const x = triad(); out = len === 96 ? [ev(x, 48), ev(x, 48)] : comp ? [ev(x, 36), ev(x, 36)] : [ev(x, 48), ev(x, 24)]; }
      else if (texture === 'octave') out = len === 96 ? [ev([root, root + 7], 48), ev([root, root + 7], 48)] : [ev([root, root + 7], len)];
      else if (texture === 'waltz') { const x = triad(), up = x.filter(s => s !== x[0]); out = [ev([x[0]!], 24), ev(up, 24), ev(up, 24)]; }
      else if (texture === 'oom') { const x = triad(), up = x.slice(1); out = [ev([x[0]!], 24), ev(up, 24), ev([x[0]!], 24), ev(up, 24)]; }
      else if (texture === 'alberti') { const x = triad(); out = comp || len === 72 ? fill([x[0]!, x[1]!, x[2]!], 12) : fill([x[0]!, x[2]!, x[1]!, x[2]!], 12); }
      else if (texture === 'broken') { const x = triad(); out = comp ? fill(x, 12) : len === 72 ? fill(x, 24) : fill([x[0]!, x[1]!, x[2]!, x[1]!], 24); }
      else { // an independent line, slower than the tune so both can be read
        const ds = pick(r, len === 96 ? [[48, 48], [24, 24, 48], [48, 24, 24], [24, 24, 24, 24]] : comp ? [[36, 36], [24, 12, 36]] : [[72], [48, 24], [24, 24, 24]]);
        let t = 0;
        out = ds.map(d => {
          const strong = t % (comp ? 36 : 48) === 0, opts = Array.from({ length: L[1] - L[0] + 1 }, (_, i) => L[0] + i);
          const from: number = walk ?? root;
          const s: number = walk === null ? root : weighted(r, opts, x => {
            const g = Math.abs(x - from);
            return (g > spec.leap + 1 ? 0.001 : g === 0 ? 0.3 : g === 1 ? 3 : 1.2) * (chordHas(c, x) ? (strong ? 4 : 1.4) : 1);
          });
          walk = s; t += d;
          return ev([s], d);
        });
      }
      bar.l = out;
      // never ask two hands for the same key at the same moment
      let lt = 0;
      for (const e of out) {
        let rt = 0;
        for (const x of bar.r) {
          if (rt < lt + e.d && lt < rt + x.d) { const busy = new Set(x.p.map(midiOf)), low = Math.min(...busy); if (e.p.length) { const keep = e.p.filter(p => midiOf(p) < low); e.p = keep.length ? keep : [{ ...e.p[0]!, step: e.p[0]!.step - 7 }]; } }
          rt += x.d;
        }
        lt += e.d;
      }
    });
  }
  m.forEach(b => { if (!b.r.length) b.r = [{ p: [], d: len }]; if (!b.l.length) b.l = [{ p: [], d: len }]; });
  const chords = prog.map(c => {
    const root = 21 + mod(tonic + c, 7); // around C3
    return [0, 2, 4].map(k => midiOf(tune(root + k, c)));
  });
  const staves = spec.hands === 'r' ? 'r' : spec.hands === 'l' ? 'l' : 'both';
  if (staves === 'r') m.forEach(b => (b.l = []));
  if (staves === 'l') m.forEach(b => (b.r = []));
  return { title: pieceName(r, time), fifths, minor, time, bpm: spec.bpm ?? (comp ? 52 : beat === 24 ? 80 : 100), staves, clefs: { r: 'G', l: 'F' }, m, chords };
}

/** One-line rhythm exercise. */
export function generateRhythm(time: [number, number], cells: string, bars: number, seed: number, bpm: number, must?: string, ties = false): Score {
  const r = rng(seed), cs = cells.trim().split(/\s+/);
  let out: RCell[][] = [];
  for (let i = 0; i < 40; i++) {
    out = Array.from({ length: bars }, (_, b) => rhythmBar(r, time, cs, b === bars - 1 && r() < 0.6));
    if (!must || out.flat().some(c => c.name === must)) break;
  }
  const line = { step: 34, alter: 0 };
  const m: Measure[] = out.map(b => ({ r: b.map(c => ({ p: c.d < 0 ? [] : [line], d: Math.abs(c.d), ...(c.name === 'tri' ? { tri: true } : {}) })), l: [] }));
  if (ties) m.forEach((bar, b) => { const e = bar.r.at(-1)!, n = m[b + 1]?.r[0]; if (e.p.length && n?.p.length && (b % 2 === 0 || r() < 0.4)) e.tie = true; });
  return { fifths: 0, time, bpm, staves: 'x', clefs: { r: 'G', l: 'F' }, m };
}

const FORMS4 = ['מארש', 'טיול', 'סרנדה', 'שיר בוקר', 'מסע', 'בלדה', 'ריקוד', 'הרפתקה'], FORMS3 = ['ואלס', 'מינואט', 'שיר ערש', 'סחרחרה'];
const WHO = ['של פינגווין מנומס', 'של חתולה על הגג', 'של דוב בפיג׳מה', 'של שבלול ממהר', 'של ענן קטן', 'של ירח סקרן', 'של אופניים ישנים', 'של תמנון ביישן', 'של רכבת לילה', 'של סנאי עם מזוודה', 'של גשם ראשון', 'של ציפור נודדת', 'של קומקום שורק', 'של כוכב אבוד', 'של זקן ומטרייה', 'של קיפוד מאוהב', 'של צב אופטימי', 'של ים בחורף', 'של מגדלור', 'של דג זהב חולם'];
const pieceName = (r: Rng, t: [number, number]) => `${pick(r, t[0] % 3 ? FORMS4 : FORMS3)} ${pick(r, WHO)}`;

/** The endless ladder: what a reader of each level is asked to play at first sight. */
export const LEVELS: { name: string; spec: GenSpec }[] = [
  { name: 'שלושה תווים ביד ימין', spec: { hands: 'r', bars: 4, r: ['C4', 'E4'], leap: 1, cells: 'q q q h', bpm: 66 } },
  { name: 'חמש אצבעות ביד ימין', spec: { hands: 'r', bars: 4, r: ['C4', 'G4'], leap: 2, cells: 'q q q h qr', bpm: 69 } },
  { name: 'יד שמאל במפתח פה', spec: { hands: 'l', bars: 4, l: ['C3', 'G3'], leap: 2, cells: 'q q q h', bpm: 69 } },
  { name: 'שתי ידיים, עמדת דו', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], r: ['C4', 'G4'], l: ['C3', 'G3'], leap: 2, cells: 'q q q h', lh: ['held', 'half'], bpm: 69 } },
  { name: 'שמיניות', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], r: ['C4', 'G4'], l: ['C3', 'G3'], leap: 3, cells: 'q q ee ee h qe', lh: ['held', 'half', 'fifth'], bpm: 72 } },
  { name: 'כל החמשה', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], r: ['C4', 'F5'], l: ['G2', 'C4'], leap: 3, cells: 'q q ee ee h qe qr', lh: ['half', 'melody', 'fifth'], bpm: 76 } },
  { name: 'סימן מפתח אחד', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [1, -1], r: ['D4', 'G5'], l: ['G2', 'C4'], leap: 4, cells: 'q q ee ee h qe', lh: ['half', 'melody'], chroma: 0.25, bpm: 76 } },
  { name: 'אקורדים בליווי', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [0, 1, -1], r: ['D4', 'G5'], l: ['G2', 'C4'], leap: 4, cells: 'q q ee ee h qe', lh: ['chords', 'chords2', 'waltz', 'oom', 'broken'], dbl: 0.2, bpm: 80 } },
  { name: 'סולמות ומינור', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [2, -2, 3, -3, 1, -1], minor: 'mix', r: ['C4', 'A5'], l: ['F2', 'C4'], leap: 4, cells: 'q ee ee h qe er', lh: ['chords2', 'waltz', 'melody', 'alberti'], chroma: 0.2, dbl: 0.2, bpm: 80 } },
  { name: 'מקצבים מורכבים', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [2, -2, 1, -1, 0], minor: 'mix', r: ['C4', 'A5'], l: ['F2', 'C4'], leap: 5, cells: 'q ee ssss ess sse des syn tri', lh: ['chords2', 'alberti', 'broken', 'melody'], chroma: 0.25, dbl: 0.2, tie: 0.25, bpm: 72 } },
  { name: 'קווי עזר וקפיצות', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [3, -3, 2, -2, 1, -1], minor: 'mix', r: ['G3', 'C6'], l: ['C2', 'E4'], leap: 7, cells: 'q ee ee ssss des qe syn', lh: ['octave', 'alberti', 'chords2', 'melody'], chroma: 0.3, dbl: 0.35, tie: 0.2, bpm: 76 } },
  { name: 'קונצרט', spec: { hands: 'both', bars: 8, time: [[4, 4], [3, 4]], keys: [4, -4, 5, -5, 3, -3], minor: 'mix', r: ['G3', 'C6'], l: ['C2', 'E4'], leap: 7, cells: 'q ee ssss ess sse des syn tri qe', lh: ['alberti', 'octave', 'melody', 'chords2'], chroma: 0.35, dbl: 0.4, tie: 0.25, bpm: 84 } },
];
