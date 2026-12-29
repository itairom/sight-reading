/** Offline synthesis of single notes. Pure math, so the tests can use the same sound the app plays. */
export type VoiceName = 'piano' | 'epiano' | 'musicbox' | 'organ' | 'harpsi' | 'guitar' | 'trumpet';

export const freqOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Partial { f: number; a: number; fast: number; slow: number; mix: number }

function partials(voice: VoiceName, midi: number, sr: number): Partial[] {
  const f0 = freqOf(midi), out: Partial[] = [], top = Math.min(sr * 0.45, 9000);
  const add = (f: number, a: number, fast: number, slow: number, mix: number) => { if (f < top) out.push({ f, a, fast, slow, mix }); };
  if (voice === 'piano') {
    const B = 0.00025 * 2 ** ((midi - 60) / 14), bright = 0.32 + (midi - 60) * 0.006;
    for (let n = 1; n <= 24; n++) {
      const f = n * f0 * Math.sqrt(1 + B * n * n);
      const strike = Math.abs(Math.sin((n * Math.PI) / 7.6)) + 0.08;     // hammer position
      const low = midi < 48 && n === 1 ? 0.55 : 1;                        // small soundboards starve the lowest partial
      const a = strike * Math.exp(-bright * (n - 1)) * low;
      const damp = 0.5 + f / 1400;
      add(f, a, 3.2 * damp, 0.55 * damp + (midi - 40) * 0.008, 0.62);
      add(f * 1.0007, a * 0.55, 3 * damp, 0.5 * damp + (midi - 40) * 0.008, 0.55); // second string, slightly off
    }
  } else if (voice === 'guitar') {
    for (let n = 1; n <= 18; n++) add(n * f0 * Math.sqrt(1 + 0.00006 * n * n), (Math.abs(Math.sin((n * Math.PI) / 4.6)) + 0.05) / n ** 1.1, 2 + n * 0.7, 0.8 + n * 0.25, 0.55);
  } else if (voice === 'trumpet') { // held by breath, with its brightness gathered around 1.2 kHz
    for (let n = 1; n <= 16; n++) add(n * f0, Math.exp(-(Math.log2((n * f0) / 1200) ** 2) / 1.6) / n ** 0.3, 0.15, 0.15, 0.5);
  } else if (voice === 'epiano') {
    add(f0, 1, 1.4, 0.9, 0.4); add(f0 * 2, 0.22, 3, 1.4, 0.5); add(f0 * 3, 0.07, 5, 2, 0.6);
    add(f0 * 14.05, 0.1, 22, 14, 0.9); add(f0 * 1.003, 0.4, 1.4, 0.9, 0.4);
  } else if (voice === 'musicbox') {
    add(f0 * 2, 1, 3.4, 1.5, 0.5); add(f0 * 4.02, 0.25, 8, 4, 0.6); add(f0 * 5.43, 0.3, 14, 8, 0.7); add(f0 * 10.8, 0.12, 30, 20, 0.9);
  } else if (voice === 'organ') {
    [[0.5, 0.4], [1, 1], [2, 0.6], [3, 0.35], [4, 0.3], [6, 0.12], [8, 0.1]].forEach(([k, a]) => add(f0 * k!, a!, 0.05, 0.05, 0.5));
  } else {
    for (let n = 1; n <= 22; n++) add(n * f0, (0.35 + 0.65 * Math.abs(Math.sin(n * 0.42))) / n ** 0.55, 2.4 + n * 0.28, 1.2 + n * 0.12, 0.6);
  }
  return out;
}

export function renderNote(voice: VoiceName, midi: number, sr: number, seconds = voice === 'organ' || voice === 'trumpet' ? 2.5 : 3.2): Float32Array {
  const n = Math.floor(sr * seconds), out = new Float32Array(n);
  let seed = midi * 7919 + 1;
  for (const p of partials(voice, midi, sr)) {
    // two-pole resonator recurrence is far cheaper than calling sin for each sample
    seed = (seed * 16807) % 2147483647;
    const w = (2 * Math.PI * p.f) / sr, c = 2 * Math.cos(w), ph = (seed / 2147483647) * 0.9;
    let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w);
    let ef = p.a * p.mix, es = p.a * (1 - p.mix);
    const kf = Math.exp(-p.fast / sr), ks = Math.exp(-p.slow / sr);
    for (let i = 0; i < n; i++) {
      const y = c * y1 - y2;
      y2 = y1; y1 = y;
      out[i]! += y * (ef + es);
      ef *= kf; es *= ks;
      if (ef + es < 1e-5) break;
    }
  }
  if (voice === 'piano') { // the knock of the hammer and key
    let lp = 0;
    for (let i = 0; i < sr * 0.05; i++) {
      seed = (seed * 16807) % 2147483647;
      lp += ((seed / 2147483647) * 2 - 1 - lp) * 0.12;
      out[i]! += lp * 0.5 * Math.exp(-i / (sr * 0.009));
    }
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]!));
  const g = 0.8 / (peak || 1), att = Math.max(1, Math.floor(sr * (voice === 'trumpet' ? 0.03 : voice === 'organ' ? 0.012 : 0.0025))), rel = Math.floor(sr * 0.25);
  for (let i = 0; i < n; i++) out[i]! *= g * Math.min(1, i / att) * Math.min(1, (n - i) / rel);
  return out;
}
