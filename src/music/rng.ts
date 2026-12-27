export type Rng = () => number;
/** mulberry32: tiny seeded generator, so a daily piece is the same on every device. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const pick = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
export function weighted<T>(r: Rng, xs: readonly T[], w: (x: T) => number): T {
  const ws = xs.map(w), sum = ws.reduce((a, b) => a + b, 0);
  let t = r() * sum;
  for (let i = 0; i < xs.length; i++) if ((t -= ws[i]!) <= 0) return xs[i]!;
  return xs[xs.length - 1]!;
}
export function shuffle<T>(r: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
