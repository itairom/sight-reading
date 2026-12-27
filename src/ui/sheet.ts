import type { Onset, Score } from '../music/score';
import { spell } from '../music/pitch';
import { engrave, type EngraveOpts, type Engraved } from '../notation/engrave';
import { GLYPHS } from '../notation/glyphs';
import { h } from './dom';

/** A piece of music on screen: keeps itself engraved to its box and carries marks across resizes. */
export class Sheet {
  readonly el: HTMLElement;
  eng!: Engraved;
  private paper: HTMLElement;
  private marks = new Map<string, Set<string>>();
  private cur: Onset | null = null; private sys = 0; private hidden = new Set<number>();
  private ro: ResizeObserver;
  private size = ''; private zoom = 1;
  private ph: SVGRectElement | null = null; private phTick: number | null = null;

  constructor(readonly score: Score, private opts: Partial<EngraveOpts> & { big?: boolean; fit?: boolean } = {}) {
    this.paper = h('div', { class: 'paper' });
    this.el = h('div', { class: 'sheet', dir: 'ltr', role: 'img', 'aria-label': 'דף תווים' }, this.paper);
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.el);
  }
  destroy() { this.ro.disconnect(); this.el.remove(); }

  private draw() {
    const W = this.el.clientWidth, H = this.el.clientHeight, size = `${W}x${H}`;
    if (!W || size === this.size) return;
    this.size = size;
    const width = Math.min(W, this.opts.big ? 860 : 1000), two = this.score.staves === 'both';
    let sp = this.opts.sp ?? (this.opts.big ? (width < 480 ? (two ? 10 : 11.5) : two ? 12 : 14) : width < 480 ? (two ? 7.6 : 9) : two ? 9.5 : 11);
    this.eng = engrave(this.score, { width, sp, ...this.opts });
    // a single line of music has to fit the height, whatever the phone's orientation
    for (let i = 0; i < 4 && H; i++) {
      const s0 = this.eng.systems[0]!, need = this.opts.fit ? this.eng.h : s0.bottom - s0.top;
      if (need <= H || sp < 5) break;
      sp *= Math.max(0.7, (H / need) * 0.98);
      this.eng = engrave(this.score, { width, ...this.opts, sp });
    }
    this.paper.innerHTML = this.eng.svg;
    // short exercises engrave narrower than the box: centre what was drawn, and fill the space with it
    const grow = this.opts.fit && this.eng.w < width * 0.75 ? Math.min(1.45, (width * 0.8) / this.eng.w, H ? H / this.eng.h : 1) : 1;
    this.paper.style.width = `${Math.min(width, this.eng.w)}px`;
    this.zoom = Math.max(1, grow);
    this.ph = null;
    for (const [id, cs] of this.marks) for (const c of cs) this.note(id)?.classList.add(c);
    for (const m of this.hidden) this.bar(m)?.classList.add('gone');
    this.scroll(this.sys, true);
    if (this.cur) this.cursor(this.cur);
    if (this.phTick !== null) this.playhead(this.phTick);
  }
  private get svg() { return this.paper.querySelector('svg'); }
  private note(id: string) { return this.paper.querySelector(`[data-id="${id}"]`); }
  private bar(m: number) { return this.paper.querySelector(`[data-m="${m}"]`); }
  private px(n: number) { return n / this.eng.scale; } // screen px to drawing units

  mark(id: string, cls: string) {
    if (!this.marks.has(id)) this.marks.set(id, new Set());
    this.marks.get(id)!.add(cls); this.note(id)?.classList.add(cls);
  }
  unmark(id: string, cls: string) { this.marks.get(id)?.delete(cls); this.note(id)?.classList.remove(cls); }
  clearMarks() { this.marks.clear(); this.paper.querySelectorAll('.n').forEach(n => n.setAttribute('class', 'n')); this.paper.querySelectorAll('.ghost').forEach(g => g.remove()); }
  hide(m: number) { this.hidden.add(m); this.bar(m)?.classList.add('gone'); }
  show(m?: number) { for (const k of m === undefined ? [...this.hidden] : [m]) { this.hidden.delete(k); this.bar(k)?.classList.remove('gone'); } }

  scroll(sys: number, now = false) {
    this.sys = sys;
    if (!this.eng) return;
    const H = this.el.clientHeight, s = this.eng.systems[sys]!;
    let y: number;
    if (this.eng.h <= H) y = (H - this.eng.h) / 2;
    else y = -Math.max(0, Math.min(this.eng.h - H, s.top - Math.min(24, Math.max(0, H - (s.bottom - s.top)) / 2)));
    if (now) this.paper.style.transition = 'none';
    this.paper.style.transform = `translateY(${y}px)${this.zoom > 1 ? ` scale(${this.zoom})` : ''}`;
    if (now) { void this.paper.offsetWidth; this.paper.style.transition = ''; }
  }

  /** Spotlight the notes to play now. */
  cursor(o: Onset | null) {
    this.cur = o;
    this.paper.querySelector('.spot')?.remove();
    this.paper.querySelectorAll('.n.now').forEach(n => n.classList.remove('now'));
    if (!o || !this.eng || !this.svg) return;
    const ps = o.notes.map(n => this.eng.notes.get(n.id)!), sys = ps[0]!.sys, s = this.eng.systems[sys]!;
    if (sys !== this.sys) this.scroll(sys);
    const lo = Math.min(...ps.map(p => p.x)), hi = Math.max(...ps.map(p => p.x)), r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'spot'); r.setAttribute('x', String(this.px(lo) - 130)); r.setAttribute('width', String(this.px(hi - lo) + 260));
    r.setAttribute('y', String(this.px(s.top) + 20)); r.setAttribute('height', String(this.px(s.bottom - s.top) - 40)); r.setAttribute('rx', '60');
    this.svg.prepend(r);
    o.notes.forEach(n => this.note(n.id)?.classList.add('now'));
  }

  /** Show, in place, the note that was actually played. */
  ghost(midi: number, o: Onset) {
    if (!this.eng || !this.svg || this.score.staves === 'x') return;
    const near = [...o.notes].sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0]!, at = this.eng.notes.get(near.id)!, p = spell(midi);
    const y = this.px(at.y) - (p.step - near.pitch.step) * 50;
    if (Math.abs(p.step - near.pitch.step) > 14) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'ghost');
    g.innerHTML = `<path transform="translate(${this.px(at.x) - 59} ${y})" d="${GLYPHS.headB.d}"/>${p.alter ? `<path transform="translate(${this.px(at.x) - 180} ${y})" d="${GLYPHS.sharp.d}"/>` : ''}`;
    this.svg.append(g);
    setTimeout(() => g.remove(), 900);
  }

  playhead(tick: number | null) {
    this.phTick = tick;
    if (tick === null) { this.ph?.remove(); this.ph = null; return; }
    if (!this.eng || !this.svg) return;
    if (!this.ph) { this.ph = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); this.ph.setAttribute('class', 'ph'); this.ph.setAttribute('width', '34'); this.ph.setAttribute('rx', '17'); this.svg.prepend(this.ph); }
    const a = this.eng.at(Math.max(0, tick)), s = this.eng.systems[a.sys]!;
    if (a.sys !== this.sys) this.scroll(a.sys);
    this.ph.setAttribute('x', String(this.px(a.x) - 17)); this.ph.setAttribute('y', String(this.px(s.top) + 20)); this.ph.setAttribute('height', String(this.px(s.bottom - s.top) - 40));
  }
}
