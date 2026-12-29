// The thing under the music that shows where a note lives on the instrument.
// Piano has its keyboard; guitar gets a fretboard and trumpet gets its valves.
import { input } from '../input/hub';
import { fretOf, type InstId, PARTIALS, partialOf, STRINGS, valvesOf, valveText } from '../music/instrument';
import { isBlack, midiOf, type NameMode, type Pitch, pitchName, spell } from '../music/pitch';
import { h } from './dom';
import { Keyboard, type KeyboardOpts } from './keyboard';

export interface Board {
  readonly el: HTMLElement;
  flash(midi: number, cls: 'ok' | 'bad'): void;
  /** Help after mistakes: show where these are. */
  hint(midis: number[]): void;
  /** Label notes in a lesson figure. */
  mark(midis: number[], label?: (m: number) => string): void;
  /** The notes to play now. Shown only while the lesson is guiding. */
  target?(midis: number[]): void;
  destroy(): void;
}
export interface BoardOpts extends KeyboardOpts {
  guide?: boolean; figure?: boolean;
  /** The notes this exercise asks for, as written: so a B♭ is called B♭ and not A♯. */
  notes?: Pitch[];
}

export function makeBoard(inst: InstId, o: BoardOpts): Board {
  return inst === 'guitar' ? new Fretboard(o) : inst === 'trumpet' ? new Valves(o) : new Keyboard(o);
}

const tap = (midi: number, el: HTMLElement) => {
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); el.classList.add('down'); input.press(midi, 'touch');
    setTimeout(() => { el.classList.remove('down'); input.release(midi); }, 250);
  });
};
const flashOn = (el: Element | undefined, cls: string) => { if (!el) return; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 260); };
const nameOf = (m: number, names: NameMode, asked: Pitch[] = []) => pitchName(asked.find(p => midiOf(p) === m) ?? spell(m), names);
/** The natural notes in the ranges, and whatever sharps and flats the exercise asks for. */
const notesOf = (ranges: [number, number][], asked: Pitch[] = []) => {
  const natural = ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)).filter(m => !isBlack(m));
  return [...new Set([...natural, ...asked.map(midiOf)])].sort((a, b) => a - b);
};

/** First position drawn as you see it looking down: thin string on top, nut on the left. */
export class Fretboard implements Board {
  readonly el: HTMLElement;
  private dots = new Map<number, HTMLElement>();   // the preferred place of each pitch
  private cells: HTMLElement[] = [];

  constructor(private o: BoardOpts) {
    const top = Math.max(...o.ranges.map(r => r[1]));
    const frets = Math.min(12, Math.max(o.figure ? 3 : 4, fretOf(top)?.fret ?? 4));
    const grid = h('div', { class: 'fb-grid', style: { '--frets': String(frets) } });
    for (let s = STRINGS.length - 1; s >= 0; s--) {
      for (let f = 0; f <= frets; f++) {
        const midi = STRINGS[s]! + f, best = fretOf(midi), main = best?.string === s;
        const dot = h('span', { class: 'fb-dot' }, o.labels === 'all' && !isBlack(midi) && main ? nameOf(midi, o.names) : '');
        const cell = h('div', { class: `fb-cell s${s}${f ? '' : ' open'}`, role: 'button', 'aria-label': `${nameOf(midi, o.names)}, מיתר ${6 - s}, סריג ${f}`, 'data-m': String(midi) }, dot);
        tap(midi, cell);
        if (main) this.dots.set(midi, cell);
        this.cells.push(cell); grid.append(cell);
      }
    }
    const nums = h('div', { class: 'fb-nums', style: { '--frets': String(frets) } }, Array.from({ length: frets + 1 }, (_, f) => h('span', {}, f ? String(f) : 'פתוח')));
    this.el = h('div', { class: `fb${o.slim ? ' slim' : ''}`, dir: 'ltr', role: 'group', 'aria-label': 'צוואר הגיטרה' }, grid, nums);
  }
  private show(midis: number[], cls: string) {
    this.cells.forEach(c => c.classList.remove(cls));
    for (const m of midis) this.dots.get(m)?.classList.add(cls);
  }
  private finger(m: number) { const f = fretOf(m)?.fret; return f ? String(f <= 4 ? f : '') : ''; }
  flash(m: number, cls: 'ok' | 'bad') { flashOn(this.dots.get(m), cls); }
  hint(ms: number[]) { this.label(ms); this.show(ms, 'hint'); }
  target(ms: number[]) { if (this.o.guide) { this.label(ms); this.show(ms, 'now'); } }
  /** In first position the finger number is the fret number. */
  private label(ms: number[]) { for (const m of ms) { const d = this.dots.get(m)?.querySelector('.fb-dot'); if (d && !d.textContent) d.textContent = this.finger(m); } }
  mark(ms: number[], label?: (m: number) => string) {
    this.show(ms, 'mark');
    if (label) for (const m of ms) { const d = this.dots.get(m)?.querySelector('.fb-dot'); if (d) d.textContent = label(m); }
  }
  destroy() { this.el.remove(); }
}

/** Three pistons seen from above; a pressed one is filled and sunk. */
function pistons(midi: number) {
  const v = valvesOf(midi) ?? [];
  return h('span', { class: 'pistons', dir: 'ltr', 'aria-label': `שסתומים: ${valveText(v)}` }, [1, 2, 3].map(k => h('i', { class: v.includes(k) ? 'in' : '' }, String(k))));
}
/** Which rung of the harmonic series the lips are on: the part valves cannot show. */
function lips(midi: number, names: NameMode) {
  const at = partialOf(midi);
  return h('span', { class: 'lips', 'aria-label': `גובה השפתיים: ${at + 1} מתוך ${PARTIALS.length}` },
    h('small', {}, 'שפתיים'), h('span', {}, PARTIALS.map((p, i) => h('i', { class: i === at ? 'on' : '', title: nameOf(p, names) }))));
}

export class Valves implements Board {
  readonly el: HTMLElement;
  private now = h('div', { class: 'vl-now', 'aria-live': 'polite' });
  private pads = new Map<number, HTMLElement>();

  constructor(private o: BoardOpts) {
    const notes = notesOf(o.ranges, o.notes).filter(m => valvesOf(m));
    const row = h('div', { class: 'vl-pads' }, notes.map(m => {
      const b = h('button', { class: 'vl-pad' }, h('b', {}, nameOf(m, o.names, o.notes)), o.labels === 'all' ? pistons(m) : null);
      tap(m, b); this.pads.set(m, b); return b;
    }));
    this.el = h('div', { class: `vl${o.slim ? ' slim' : ''}`, dir: 'ltr', role: 'group', 'aria-label': 'שסתומים' }, o.figure ? null : this.now, o.figure || o.slim ? null : row);
    this.idle();
  }
  private idle() { this.now.replaceChildren(h('span', { class: 'soft' }, 'אחרי שתי טעויות אראה כאן את השסתומים')); }
  private show(ms: number[]) {
    const m = ms.find(x => valvesOf(x));
    if (m === undefined) return this.idle();
    this.now.replaceChildren(h('b', {}, nameOf(m, this.o.names, this.o.notes)), pistons(m), lips(m, this.o.names));
  }
  flash(m: number, cls: 'ok' | 'bad') { flashOn(this.pads.get(m), cls); flashOn(this.now, cls); }
  hint(ms: number[]) { if (ms.length) this.show(ms); else this.idle(); }
  target(ms: number[]) { if (this.o.guide) this.show(ms); }
  /** A fingering chart for the notes of a figure. */
  mark(ms: number[], label?: (m: number) => string) {
    this.el.querySelector('.vl-chart')?.remove();
    this.el.append(h('div', { class: 'vl-chart' }, [...new Set(ms)].filter(m => valvesOf(m)).map(m =>
      h('div', { class: 'vl-card' }, h('b', {}, label ? label(m) : nameOf(m, this.o.names)), pistons(m), h('small', {}, valveText(valvesOf(m)!)), lips(m, this.o.names)))));
  }
  destroy() { this.el.remove(); }
}
