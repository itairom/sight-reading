import { svgEl } from './dom';
import { GLYPHS } from '../notation/glyphs';

const P: Record<string, string> = {
  x: '<path d="M5 5l14 14M19 5L5 19"/>',
  path: '<path d="M7 20V7l11-3v13"/><ellipse cx="5" cy="20" rx="2.6" ry="2"/><ellipse cx="16" cy="17" rx="2.6" ry="2"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16v-7"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  flame: '<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.500 2C11.500 9 10.500 6 12 3z" fill="currentColor"/>',
  chest: '<path d="M4 10h16v9H4zM4 10c0-3 2-5 4-5h8c2 0 4 2 4 5M12 9v5"/>',
  lock: '<path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  ear: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>',
  star: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z" fill="currentColor"/>',
  snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>',
  check: '<path d="M5 13l4.500 4.500L19 7"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  keys: '<path d="M3 5h18v14H3zM9 5v14M15 5v14M9 5v8M15 5v8"/>',
  plug: '<circle cx="12" cy="12" r="8.500"/><path d="M8 13h.01M10 9.500h.01M14 9.500h.01M16 13h.01M12 8.500h.01" stroke-width="2.600"/>',
};
export const icon = (n: string, cls = '') => svgEl(`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`);
/** A notation glyph as an inline image. */
export const glyphIcon = (n: keyof typeof GLYPHS, box: string, cls = '') => svgEl(`<svg class="gl ${cls}" viewBox="${box}" fill="currentColor" aria-hidden="true"><path d="${GLYPHS[n].d}"/></svg>`);
