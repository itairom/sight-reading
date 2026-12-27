import { input } from '../input/hub';
import { isBlack, mod, type NameMode, pitchName, spell } from '../music/pitch';
import { h } from './dom';

export interface KeyboardOpts { ranges: [number, number][]; labels: 'all' | 'c' | 'none'; names: NameMode; slim?: boolean }

const WHITE_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const BLACK_CODES: Record<string, number> = { KeyW: 1, KeyE: 3, KeyT: 6, KeyY: 8, KeyU: 10, KeyO: 13, KeyP: 15 };
const LOW_CODES = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Widen a range to whole white keys and at least `min` of them, growing evenly. */
function widen([lo, hi]: [number, number], min: number): [number, number] {
  if (isBlack(lo)) lo--;
  if (isBlack(hi)) hi++;
  const whites = () => { let n = 0; for (let m = lo; m <= hi; m++) if (!isBlack(m)) n++; return n; };
  for (let up = true; whites() < min; up = !up) {
    if (up) { hi++; if (isBlack(hi)) hi++; } else { lo--; if (isBlack(lo)) lo--; }
  }
  return [lo, hi];
}

/** Piano keys on screen: one block, or one per hand when the hands are far apart. */
export class Keyboard {
  readonly el: HTMLElement;
  private keys = new Map<number, HTMLElement>();
  private pointers = new Map<number, number>();
  private down = new Map<string, number>();
  private blocks: [number, number][];
  private offs: (() => void)[] = [];

  constructor(private o: KeyboardOpts) {
    let rs = o.ranges.map(r => widen(r, 7)).sort((a, b) => a[0] - b[0]);
    if (rs.length === 2 && rs[1]![0] - rs[0]![1] <= 3) rs = [[rs[0]![0], Math.max(rs[0]![1], rs[1]![1])]];
    if (!rs.length) rs = [[60, 72]];
    this.blocks = rs;
    this.el = h('div', { class: `kb${o.slim ? ' slim' : ''}`, dir: 'ltr', role: 'group', 'aria-label': 'מקלדת פסנתר' }, h('div', { class: 'felt' }));
    const row = h('div', { class: 'kb-row' });
    for (const r of rs) row.append(this.block(r, rs.length > 1));
    this.el.append(row);
    this.bind(row);
    const kd = (e: KeyboardEvent) => this.keyDown(e), ku = (e: KeyboardEvent) => this.keyUp(e);
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    const fit = () => {
      const w = this.el.clientWidth, n = rs.reduce((a, r) => a + this.whites(r), 0);
      row.classList.toggle('stack', rs.length > 1 && w / n < 27);
    };
    const ro = new ResizeObserver(fit); ro.observe(this.el);
    this.offs.push(() => removeEventListener('keydown', kd), () => removeEventListener('keyup', ku), () => ro.disconnect());
  }
  private whites([a, b]: [number, number]) { let n = 0; for (let m = a; m <= b; m++) if (!isBlack(m)) n++; return n; }

  private block(r: [number, number], split: boolean) {
    const n = this.whites(r), el = h('div', { class: 'kb-block', style: { '--n': String(n), 'flex-grow': String(n) } });
    let w = 0;
    const fine = matchMedia('(pointer: fine)').matches && !this.o.slim;
    for (let m = r[0]; m <= r[1]; m++) {
      const black = isBlack(m), p = spell(m), code = fine ? this.capFor(m) : '';
      const show = this.o.labels === 'all' ? !black : this.o.labels === 'c' ? mod(m, 12) === 0 : false;
      const k = h('div', {
        class: black ? 'k b' : 'k w', 'data-m': m, role: 'button', 'aria-label': pitchName(p, this.o.names),
        style: black ? { left: `calc(${w} * 100% / var(--n))` } : {},
      }, h('span', { class: 'cap' }, code), show ? h('span', { class: 'nm' }, pitchName(p, this.o.names)) : null);
      if (!black) w++;
      this.keys.set(m, k); el.append(k);
    }
    if (split) el.dataset.split = '1';
    return el;
  }

  // ---- computer keyboard, by physical key so a Hebrew layout works too
  private base(block: [number, number]) { return block[0] - mod(block[0], 12) + (mod(block[0], 12) > 7 ? 12 : 0); }
  private noteFor(code: string): number | null {
    const hi = this.base(this.blocks.at(-1)!), i = WHITE_CODES.indexOf(code), j = LOW_CODES.indexOf(code);
    if (i >= 0) return hi + 12 * Math.floor(i / 7) + MAJOR[i % 7]!;
    if (code in BLACK_CODES) return hi + BLACK_CODES[code]!;
    if (j >= 0) return (this.blocks.length > 1 ? this.base(this.blocks[0]!) : hi - 12) + 12 * Math.floor(j / 7) + MAJOR[j % 7]!;
    return null;
  }
  private capFor(m: number): string {
    for (const c of [...WHITE_CODES, ...Object.keys(BLACK_CODES), ...LOW_CODES]) if (this.noteFor(c) === m) return ({ Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' } as Record<string, string>)[c] ?? c.slice(3);
    return '';
  }
  private keyDown(e: KeyboardEvent) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !this.el.isConnected) return;
    const m = this.noteFor(e.code);
    if (m === null) return;
    e.preventDefault();
    this.down.set(e.code, m); this.press(m, 'keys');
  }
  private keyUp(e: KeyboardEvent) { const m = this.down.get(e.code); if (m !== undefined) { this.down.delete(e.code); this.lift(m); } }

  private bind(row: HTMLElement) {
    const at = (e: PointerEvent) => { const k = (e.target as Element).closest?.('.k') as HTMLElement | null; return k ? Number(k.dataset.m) : null; };
    row.addEventListener('pointerdown', e => {
      const m = at(e);
      if (m === null) return;
      e.preventDefault();
      (e.target as Element).releasePointerCapture?.(e.pointerId);
      this.pointers.set(e.pointerId, m); this.press(m, 'touch');
    });
    const end = (e: PointerEvent) => { const m = this.pointers.get(e.pointerId); if (m !== undefined) { this.pointers.delete(e.pointerId); this.lift(m); } };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    this.offs.push(() => removeEventListener('pointerup', end), () => removeEventListener('pointercancel', end));
    row.addEventListener('contextmenu', e => e.preventDefault());
  }
  private press(m: number, src: 'touch' | 'keys') { this.keys.get(m)?.classList.add('down'); input.press(m, src); }
  private lift(m: number) { this.keys.get(m)?.classList.remove('down'); input.release(m); }

  flash(m: number, cls: 'ok' | 'bad') { const k = this.keys.get(m); if (!k) return; k.classList.add(cls); setTimeout(() => k.classList.remove(cls), 260); }
  hint(ms: number[]) { this.keys.forEach((k, m) => k.classList.toggle('hint', ms.includes(m))); }
  mark(ms: number[], label?: (m: number) => string) {
    this.keys.forEach((k, m) => { k.classList.toggle('mark', ms.includes(m)); if (label && ms.includes(m)) { k.querySelector('.nm')?.remove(); k.append(h('span', { class: 'nm' }, label(m))); } });
  }
  has(m: number) { return this.keys.has(m); }
  destroy() { this.offs.forEach(f => f()); this.el.remove(); }
}
