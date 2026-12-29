import { mod } from '../music/pitch';

/** In-place radix-2 FFT with cached twiddles. */
export class FFT {
  private cos: Float64Array; private sin: Float64Array; private rev: Uint32Array;
  constructor(readonly n: number) {
    this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2); this.rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = Math.sin((2 * Math.PI * i) / n); }
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r >>> 0; }
  }
  run(re: Float64Array, im: Float64Array) {
    const { n, cos, sin, rev } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]!; if (j > i) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let s = 0; s < n; s += size) for (let k = 0, t = 0; k < half; k++, t += step) {
        const a = s + k, b = a + half, c = cos[t]!, d = sin[t]!;
        const xr = re[b]! * c + im[b]! * d, xi = im[b]! * c - re[b]! * d;
        re[b] = re[a]! - xr; im[b] = im[a]! - xi; re[a]! += xr; im[a]! += xi;
      }
    }
  }
}

const N = 8192, M = 4096;
const midiFreq = (m: number) => 440 * 2 ** ((m - 69) / 12);

export interface Heard { midi: number; t: number; right: boolean }

/**
 * Listens to frames of audio and reports struck notes. We always know which notes the page is
 * asking for, so chords are verified rather than transcribed: that is far more reliable.
 */
export class NoteTracker {
  private fft = new FFT(N);
  private re = new Float64Array(N); private im = new Float64Array(N);
  private hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  private mags: Float32Array[] = [];     // recent spectra, newest last
  private times: number[] = [];          // when each was taken
  private ref: Float32Array | null = null;
  private env: { t: number; v: number }[] = []; // recent short-time levels
  private onset = -10; private lastEmit = -1; private stable = 0; private candidate = -1; private emitted = new Set<number>();
  private pendingWrong = false;
  private expected: number[] = []; private poly = false;
  private since = new Map<number, number>(); private now = 0;
  gate = 0.006;
  /** Turns a detected pitch into the note to report. The default trusts the page's octave. */
  snap = (heard: number, expected: number[]) => (expected.includes(heard) ? heard : expected.find(m => mod(m - heard, 12) === 0) ?? heard);
  level = 0;

  constructor(readonly sr: number) {}

  expect(midis: number[], poly: boolean) {
    // a note counts only if it was struck after the page asked for it: overtones of the previous
    // note must not answer for the next one
    for (const m of this.since.keys()) if (!midis.includes(m)) this.since.delete(m);
    for (const m of midis) if (!this.since.has(m)) this.since.set(m, this.now);
    this.expected = midis; this.poly = poly;
  }
  reset() { this.mags = []; this.times = []; this.env = []; this.ref = null; this.onset = -10; this.lastEmit = -1; this.stable = 0; this.candidate = -1; this.emitted.clear(); }

  /** @param x the latest 8192 samples  @param t time of the last sample in seconds */
  process(x: Float32Array, t: number): Heard[] {
    this.now = t;
    let e = 0;
    const tail = Math.floor(this.sr * 0.02);
    for (let i = N - tail; i < N; i++) e += x[i]! * x[i]!;
    const rms = Math.sqrt(e / tail);
    this.level = rms;
    this.spectrum(x); this.times.push(t); this.times.splice(0, this.times.length - this.mags.length);
    // Everything here goes by the clock, not by frame count: a busy phone delivers frames unevenly.
    // The quiet level to beat is taken after the last onset, so one attack cannot trigger twice.
    const from = Math.max(t - 0.09, this.onset + 0.04), recent = this.env.filter(q => q.t >= from).map(q => q.v);
    const floor = recent.length ? Math.min(...recent) : this.env.at(-1)?.v ?? rms;
    this.env.push({ t, v: rms }); while (this.env[0]!.t < t - 0.3) this.env.shift();
    if (rms > this.gate && rms > floor * 1.45 + 0.0015 && t - this.onset > 0.09) {
      this.onset = t; const at = this.times.findLastIndex(q => q <= t - 0.085); this.ref = this.mags[Math.max(0, at)] ?? null;
      this.emitted.clear(); this.pendingWrong = true; this.stable = 0; this.candidate = -1;
    }
    if (rms < this.gate * 0.6) { this.candidate = -1; this.stable = 0; return []; }
    return this.poly ? this.chord(x, t) : this.single(x, t);
  }

  private single(x: Float32Array, t: number): Heard[] {
    if (t - this.onset < 0.035) return [];              // let the hammer noise pass
    const p = this.pitch(x);
    if (!p) { this.stable = 0; return []; }
    if (p.midi === this.candidate) this.stable++; else { this.candidate = p.midi; this.stable = 1; }
    const fresh = t - this.onset < 0.5 && !this.emitted.size;
    if (this.stable < (fresh ? 2 : 4)) return [];
    const legato = p.midi !== this.lastEmit && mod(p.midi - this.lastEmit, 12) !== 0;
    if (!fresh && !(legato && p.clarity > 0.93)) return [];
    // The autocorrelation sometimes lands an octave off on real pianos: trust the page's octave.
    const snap = this.snap(p.midi, this.expected);
    this.emitted.add(snap); this.lastEmit = p.midi; this.pendingWrong = false;
    return [{ midi: snap, t: fresh ? this.onset : t - 0.06, right: this.expected.includes(snap) }];
  }

  private chord(x: Float32Array, t: number): Heard[] {
    const dt = t - this.onset, out: Heard[] = [];
    if (dt < 0.05 || dt > 0.45) return out;
    for (const m of this.expected) if (!this.emitted.has(m) && this.onset >= (this.since.get(m) ?? 0) && this.present(m)) { this.emitted.add(m); out.push({ midi: m, t: this.onset, right: true }); }
    if (out.length) this.pendingWrong = false;
    else if (this.pendingWrong && dt > 0.25) {
      this.pendingWrong = false;
      const p = this.pitch(x);
      if (p && p.clarity > 0.93 && !this.expected.some(m => mod(m - p.midi, 12) === 0)) out.push({ midi: p.midi, t: this.onset, right: false });
    }
    return out;
  }

  /** Did the partials of this note jump up since just before the last onset? */
  private present(midi: number): boolean {
    const now = this.mags.at(-1)!, ref = this.ref, hz = this.sr / N, f0 = midiFreq(midi);
    let max = 0;
    for (let i = 4; i < now.length; i++) if (now[i]! > max) max = now[i]!;
    const score = (m: number) => {
      const f = midiFreq(m); let s = 0;
      for (let h = 1; h <= 6; h++) {
        const c = f * h * Math.sqrt(1 + 0.0003 * h * h), k = c / hz;
        if (k > now.length - 4) break;
        const w = Math.max(1, (c * 0.018) / hz), a = Math.round(k - w), b = Math.round(k + w);
        let pk = 0, at = a;
        for (let i = a; i <= b; i++) if (now[i]! > pk) { pk = now[i]!; at = i; }
        const peak = now[at - 1]! <= pk && now[at + 1]! <= pk;
        const before = ref ? Math.max(ref[at - 1] ?? 0, ref[at]!, ref[at + 1] ?? 0) : 0;
        if (peak && pk > max * 0.012 && pk > before * 1.35) s += h <= 2 ? 1.5 : 1;
      }
      return s;
    };
    const s = score(midi), need = f0 > 1000 ? 1.5 : f0 > 500 ? 2.5 : 3.5;
    return s >= need && s >= score(midi - 1) && s >= score(midi + 1);
  }

  private spectrum(x: Float32Array) {
    const { re, im } = this;
    for (let i = 0; i < N; i++) { re[i] = x[i]! * this.hann[i]!; im[i] = 0; }
    this.fft.run(re, im);
    const out = this.mags.length > 8 ? this.mags.shift()! : new Float32Array(N / 2);
    if (out === this.ref) { this.mags.push(new Float32Array(N / 2)); } else this.mags.push(out);
    const m = this.mags.at(-1)!;
    for (let i = 0; i < N / 2; i++) m[i] = Math.hypot(re[i]!, im[i]!);
  }

  /** McLeod pitch method on the last 4096 samples. */
  pitch(x: Float32Array): { midi: number; clarity: number; freq: number } | null {
    const { re, im } = this, off = N - M;
    let mean = 0;
    for (let i = 0; i < M; i++) mean += x[off + i]!;
    mean /= M;
    for (let i = 0; i < N; i++) { re[i] = i < M ? x[off + i]! - mean : 0; im[i] = 0; }
    const sq = new Float64Array(M + 1);
    for (let i = 0; i < M; i++) sq[i + 1] = sq[i]! + re[i]! * re[i]!;
    this.fft.run(re, im);
    for (let i = 0; i < N; i++) { re[i] = re[i]! * re[i]! + im[i]! * im[i]!; im[i] = 0; }
    this.fft.run(re, im);
    const maxLag = Math.min(M - 64, Math.floor(this.sr / 60)), nsdf = new Float64Array(maxLag + 1);
    for (let l = 0; l <= maxLag; l++) { const m = sq[M - l]! + (sq[M]! - sq[l]!); nsdf[l] = m > 0 ? (2 * re[l]!) / N / m : 0; }
    const peaks: [number, number][] = [];
    let l = 1;
    while (l < maxLag && nsdf[l]! > 0) l++;
    while (l < maxLag) {
      while (l < maxLag && nsdf[l]! <= 0) l++;
      let best = l;
      while (l < maxLag && nsdf[l]! > 0) { if (nsdf[l]! > nsdf[best]!) best = l; l++; }
      if (best > 1 && best < maxLag) peaks.push([best, nsdf[best]!]);
    }
    if (!peaks.length) return null;
    const top = Math.max(...peaks.map(p => p[1]));
    if (top < 0.8) return null;
    const [k, clarity] = peaks.find(p => p[1] >= top * 0.93)!;
    const a = nsdf[k - 1]!, b = nsdf[k]!, c = nsdf[k + 1] ?? b, shift = (a - c) / (2 * (a - 2 * b + c) || 1);
    const f = this.sr / (k + shift);
    return { midi: Math.round(69 + 12 * Math.log2(f / 440)), clarity, freq: f };
  }
}
