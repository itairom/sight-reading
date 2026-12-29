import { audio, buzz } from '../audio/engine';
import { letterName, type Pitch, pitchName, spell } from '../music/pitch';
import { valvesOf, valveText } from '../music/instrument';
import { answerOf } from './answerKeys';
import { input } from '../input/hub';
import { defer, fill, h, replay } from './dom';
import { icon } from './icons';
import { type Board, makeBoard } from './boards';
import { store } from './store';

export interface Tally { hits: number; total: number; notes: number; maxCombo: number; ms: number[]; xp: number }

/** The play screen: a top bar, the music, and the keys or buttons below. Steps draw into it. */
export class Session {
  readonly el: HTMLElement;
  readonly stage = h('div', { class: 'stage' });
  readonly prompt = h('div', { class: 'prompt', role: 'status', 'aria-live': 'polite' });
  readonly foot = h('div', { class: 'foot' });
  readonly tally: Tally = { hits: 0, total: 0, notes: 0, maxCombo: 0, ms: [], xp: 0 };
  combo = 0;
  /** Finger positions get names on the keys only while they are new. */
  labels: 'all' | 'c' | 'none' = 'c';
  keyboard: Board | null = null;
  private ctl = new AbortController();
  private barEl = h('i'); private comboEl = h('div', { class: 'combo', 'aria-hidden': 'true' });
  private last = performance.now(); private secs = 0;
  private offs: (() => void)[] = [];

  constructor(colors: { bg: string; ink: string; acc: string }, private onQuit: () => void, extra?: Node) {
    this.el = h('section', { class: 'play', style: { '--wbg': colors.bg, '--wink': colors.ink, '--wacc': colors.acc } },
      h('header', { class: 'play-top' },
        h('button', { class: 'ib', 'aria-label': 'יציאה', onclick: () => this.quit() }, icon('x')),
        h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'התקדמות' }, this.barEl), extra ?? null, this.comboEl),
      this.prompt, this.stage, this.foot);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') this.quit(); };
    addEventListener('keydown', key);
    this.offs.push(() => removeEventListener('keydown', key), input.on(() => { this.last = performance.now(); }));
    const tick = setInterval(() => { if (!document.hidden && performance.now() - this.last < 25000) this.secs++; }, 1000);
    // on a phone, leaving for another app may be the last thing we hear
    const hide = () => { if (document.hidden) this.bank(); };
    document.addEventListener('visibilitychange', hide);
    this.offs.push(() => clearInterval(tick), () => document.removeEventListener('visibilitychange', hide));
  }
  get signal() { return this.ctl.signal; }
  get micOn() { return store.input === 'mic' && input.mic === 'on'; }
  progress(f: number) { this.barEl.style.width = `${Math.round(Math.min(1, f) * 100)}%`; }

  quit() { this.ctl.abort(); this.onQuit(); }
  /** Stop listening and bank the time and notes played. */
  close() {
    this.ctl.abort(); this.offs.forEach(f => f()); this.keyboard?.destroy();
    audio.silent = false; audio.hush(); input.stopMic();
    this.bank();
  }
  /** Save the time, notes and note memory gathered so far. */
  bank() {
    const d = store.today();
    d.secs += this.secs; d.notes += this.tally.notes; d.combo = Math.max(d.combo, this.tally.maxCombo);
    this.secs = 0; this.tally.notes = 0;
    store.save();
  }

  clear() { this.keyboard?.destroy(); this.keyboard = null; fill(this.stage); fill(this.prompt); fill(this.foot); this.foot.className = 'foot'; audio.silent = false; input.expect([], false); }
  say(...x: (Node | string)[]) { fill(this.prompt, ...x); }

  /** Mount the keys, fretboard or valves that cover these ranges. */
  keys(ranges: [number, number][], notes: Pitch[] = []) {
    this.keyboard?.destroy();
    const o = store.s.settings, labels = o.labels === 'always' ? 'all' : o.labels === 'never' ? 'none' : this.labels;
    const live = (store.input === 'midi' && input.midi === 'on') || this.micOn;
    this.keyboard = makeBoard(store.id, { ranges, labels, names: o.names, slim: live, guide: labels === 'all', notes });
    this.foot.append(this.keyboard.el);
    const all: number[] = [];
    for (const [a, b] of ranges) for (let m = a - 2; m <= b + 2; m++) all.push(m);
    audio.warm(all);
    return this.keyboard;
  }

  /** Score one attempt. `key` feeds the per-note memory. */
  hit(ok: boolean, o: { key?: string; ms?: number; quiet?: boolean } = {}) {
    this.tally.total++;
    if (o.key) store.skill(o.key, ok, o.ms ?? 4000);
    if (ok) {
      this.tally.hits++; this.tally.notes++; this.combo++;
      if (o.ms) this.tally.ms.push(o.ms);
      this.tally.maxCombo = Math.max(this.tally.maxCombo, this.combo);
      if (this.combo % 10 === 0) { if (!o.quiet) audio.sfx('combo', this.combo / 10); buzz([12, 30, 12]); }
    } else { this.combo = 0; if (!o.quiet) audio.sfx('bad'); buzz(45); replay(this.stage, 'shake'); }
    this.showCombo();
  }
  /** Live feedback while the beat runs. The attempt itself is scored at the end. */
  hitTempo(ok: boolean, key?: string, quiet = false) {
    if (ok) {
      this.tally.notes++; this.tally.maxCombo = Math.max(this.tally.maxCombo, this.combo);
      if (key && !quiet) store.skill(key, true, 1500);
      if (this.combo % 10 === 0) buzz([12, 30, 12]);
    } else { this.combo = 0; if (!quiet) buzz(30); }
    this.showCombo();
  }
  /** Pulse the frame with the beat: 0 = on the beat, 1 = just before the next. */
  beat(phase: number, n: number) { this.el.style.setProperty('--beat', String(Math.max(0, 1 - phase * 2.2))); this.el.classList.toggle('down1', n === 0); }
  private showCombo() {
    fill(this.comboEl, this.combo >= 3 ? h('b', {}, String(this.combo)) : null);
    this.comboEl.classList.toggle('hot', this.combo >= 10);
    if (this.combo >= 3) replay(this.comboEl, 'pop');
  }

  /**
   * Buttons to choose from; number keys and MIDI keys work too. `pcs` marks options that are note names.
   * `play` lets a question about one note be answered on the instrument: that note is right, any other is wrong.
   */
  async choose(options: string[], o: { right?: string; cls?: string; pcs?: number[]; play?: { midi: number; optionFor: (midi: number) => string | undefined } } = {}): Promise<string> {
    const d = defer<string>(this.signal);
    const bs = options.map((x, i) => h('button', { class: 'choice', onclick: () => done(x) }, x, h('kbd', {}, String(i + 1))));
    // with a keyboard plugged in, each button says which key presses it
    const midi = store.input === 'midi' && input.midi === 'on';
    if (midi && !o.pcs) bs.forEach((b, i) => { const k = b.querySelector('kbd')!; k.textContent = letterName(i, store.s.settings.names); k.classList.add('midi'); });
    const key = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (options[i] !== undefined) done(options[i]!); };
    const ear = o.play && this.micOn ? o.play : null, asked = audio.heard(), heard = h('p', { class: 'soft heard', role: 'status' });
    const off = input.on(p => {
      // a string still ringing from before the question was asked does not answer it
      if (p.src === 'mic') { if (ear && p.t >= asked) played(p.midi); return; }
      const i = p.src === 'midi' ? answerOf(p.midi, options.length, o.pcs) : -1;
      if (i >= 0) done(options[i]!);
    });
    const played = (midi: number) => {
      if (midi === ear!.midi) { done(o.right!); return; }
      const x = ear!.optionFor(midi);
      fill(heard, `ניגנתם ${pitchName(spell(midi), store.s.settings.names)}`);
      done(x === o.right ? '' : x ?? ''); // a wrong note is wrong even when no button stands for it
    };
    const done = (x: string) => {
      off(); removeEventListener('keydown', key); if (ear) input.expect([], false);
      bs.forEach((b, i) => { b.disabled = true; if (o.right) { if (options[i] === o.right) b.classList.add('right'); else if (options[i] === x) b.classList.add('wrong'); } });
      d.ok(x);
    };
    addEventListener('keydown', key);
    this.signal.addEventListener('abort', () => { off(); removeEventListener('keydown', key); }, { once: true });
    if (midi && o.pcs) this.say(...this.prompt.childNodes, h('span', { class: 'soft' }, ' אפשר גם לנגן אותו'));
    fill(this.foot, h('div', { class: `choices ${o.cls ?? ''}` }, bs));
    if (ear) { input.expect([ear.midi], false); this.say(...this.prompt.childNodes, h('span', { class: 'soft' }, ' אפשר גם לנגן אותו')); this.foot.append(heard); }
    return d.p;
  }
  /** One main button, also on Enter. Extra nodes sit beside it. */
  async go(label: string, where: HTMLElement = this.foot, ...extra: Node[]): Promise<void> {
    const d = defer<void>(this.signal);
    const b = h('button', { class: 'go', onclick: () => { audio.unlock(); d.ok(); } }, label);
    const key = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); audio.unlock(); d.ok(); } };
    addEventListener('keydown', key);
    const row = h('div', { class: 'go-row' }, ...extra, b);
    where.append(row);
    try { await d.p; } finally { removeEventListener('keydown', key); row.remove(); }
  }
}
