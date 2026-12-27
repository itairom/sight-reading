import { GLYPHS } from '../notation/glyphs';
import { calm, h } from './dom';

/** Confetti made of noteheads, sharps and flats. */
export function confetti(colors: string[], n = 90) {
  if (calm()) return;
  const c = h('canvas', { class: 'fx', 'aria-hidden': 'true' }), g = c.getContext('2d');
  if (!g) return;
  const dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  document.body.append(c);
  const shapes = (['headB', 'headH', 'sharp', 'flat', 'nat', 'headW'] as const).map(k => new Path2D(GLYPHS[k].d));
  const ps = Array.from({ length: n }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: H * 0.42 + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * W * 0.9, vy: -H * (0.55 + Math.random() * 0.75),
    r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, s: 0.1 + Math.random() * 0.13, p: shapes[i % shapes.length]!, c: colors[i % colors.length]!,
  }));
  const t0 = performance.now();
  let last = t0;
  const loop = (t: number) => {
    const dt = Math.min(0.04, (t - last) / 1000), age = (t - t0) / 1000;
    last = t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, Math.min(1, 2.6 - age));
    for (const p of ps) {
      p.vy += H * 1.7 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(p.s, p.s); g.fillStyle = p.c; g.fill(p.p); g.restore();
    }
    if (age < 2.6) requestAnimationFrame(loop); else c.remove();
  };
  requestAnimationFrame(loop);
}
/** Count a number up inside an element. */
export function countUp(el: Element, to: number, ms = 900, fmt = (n: number) => String(Math.round(n))) {
  if (calm()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const loop = (t: number) => { const k = Math.min(1, (t - t0) / ms); el.textContent = fmt(to * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  setTimeout(() => { el.textContent = fmt(to); }, ms + 80); // a hidden page gets no frames
}
let toastEl: HTMLElement | null = null;
export function toast(text: string) {
  toastEl?.remove();
  const el = (toastEl = h('div', { class: 'toast', role: 'status' }, text));
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}
/** Bottom sheet dialog. Resolves when closed. */
export function dialog(build: (close: () => void) => Node[], cls = '') {
  const back = document.activeElement as HTMLElement | null;
  const wrap = h('div', { class: 'dlg-wrap', onclick: (e: Event) => { if (e.target === wrap) close(); } });
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { wrap.remove(); removeEventListener('keydown', key, true); back?.focus?.({ preventScroll: true }); };
  const box = h('div', { class: `dlg ${cls}`, role: 'dialog', 'aria-modal': 'true', tabindex: '-1' }, ...build(close));
  wrap.append(box); document.body.append(wrap); addEventListener('keydown', key, true);
  (box.querySelector<HTMLElement>('.go') ?? box).focus({ preventScroll: true });
  return close;
}
