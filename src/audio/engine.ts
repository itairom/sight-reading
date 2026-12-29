import { renderNote, type VoiceName } from './voices';

type Playing = { src: AudioBufferSourceNode; g: GainNode };

/** Everything that makes a sound. One AudioContext, created on the first tap. */
class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode; private wet!: GainNode;
  private bufs = new Map<string, AudioBuffer>();
  private held = new Map<number, Playing>();
  private queue: string[] = []; private warming = false;
  private noise!: AudioBuffer;
  private live = new Set<AudioScheduledSourceNode>();
  voice: VoiceName = 'piano';
  enabled = true;
  /** Semitones from written to sounding pitch for the instrument being learnt. */
  shift = 0;
  /** True while the microphone is judging: the speaker must not feed it. */
  silent = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master = c.createGain(); this.master.gain.value = 0.9;
      this.master.connect(comp).connect(c.destination);
      const ir = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = lp * Math.exp((-i / d.length) * 5.5); } }
      const rev = c.createConvolver(); rev.buffer = ir;
      this.wet = c.createGain(); this.wet.gain.value = 0.16;
      this.wet.connect(rev).connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate);
      const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  /** Clock for judging, in seconds, shifted to what the player actually hears. */
  heard(): number {
    const c = this.ctx;
    return c ? c.currentTime - (c.outputLatency || c.baseLatency || 0) : performance.now() / 1000;
  }
  now() { return this.ctx?.currentTime ?? performance.now() / 1000; }

  // One rendered buffer serves three neighbouring keys, re-pitched.
  private base(midi: number) { return Math.round(midi / 3) * 3; }
  private buffer(voice: VoiceName, base: number): AudioBuffer {
    const k = `${voice}:${base}`;
    let b = this.bufs.get(k);
    if (!b) {
      const sr = this.ctx!.sampleRate, x = renderNote(voice, base, sr);
      b = this.ctx!.createBuffer(1, x.length, sr);
      b.getChannelData(0).set(x);
      this.bufs.set(k, b);
    }
    return b;
  }
  /** Prepare notes ahead of time in small slices so the first key press is instant. */
  warm(midis: number[]) {
    if (!this.ctx) return;
    for (const written of midis) { const m = written + this.shift, k = `${this.voice}:${this.base(m)}`; if (!this.bufs.has(k) && !this.queue.includes(k)) this.queue.push(k); }
    if (this.warming) return;
    this.warming = true;
    const step = () => {
      const k = this.queue.shift();
      if (!k) { this.warming = false; return; }
      const [v, b] = k.split(':');
      this.buffer(v as VoiceName, Number(b));
      setTimeout(step, 12);
    };
    setTimeout(step, 60);
  }

  play(midi: number, o: { vel?: number; when?: number; dur?: number; voice?: VoiceName; force?: boolean } = {}): Playing | null {
    if (!this.enabled || (this.silent && !o.force) || !this.ctx) return null;
    // a caller that names its own voice is making a sound effect or a backing part: already at pitch
    if (!o.voice) midi += this.shift;
    const c = this.ctx, voice = o.voice ?? this.voice, base = this.base(midi), when = Math.max(o.when ?? 0, c.currentTime);
    const src = c.createBufferSource(); src.buffer = this.buffer(voice, base);
    src.playbackRate.value = 2 ** ((midi - base) / 12);
    const g = c.createGain(), vol = (o.vel ?? 0.7) * 0.55;
    g.gain.setValueAtTime(vol, when);
    src.connect(g); g.connect(this.master); g.connect(this.wet);
    src.start(when);
    if (o.dur) { g.gain.setValueAtTime(vol, when + o.dur); g.gain.setTargetAtTime(0, when + o.dur, 0.07); src.stop(when + o.dur + 0.5); }
    this.track(src);
    return { src, g };
  }
  private track(s: AudioScheduledSourceNode) { this.live.add(s); s.onended = () => this.live.delete(s); }
  down(midi: number, vel = 0.7) { this.up(midi); const p = this.play(midi, { vel }); if (p) this.held.set(midi, p); }
  up(midi: number) {
    const p = this.held.get(midi);
    if (!p || !this.ctx) return;
    this.held.delete(midi);
    p.g.gain.setTargetAtTime(0, this.ctx.currentTime + 0.05, 0.12);
    p.src.stop(this.ctx.currentTime + 1);
  }
  /** Cancel everything that is scheduled or ringing. */
  hush() {
    if (!this.ctx) return;
    for (const s of this.live) { try { s.stop(); } catch { /* already over */ } }
    this.live.clear(); this.held.clear();
  }

  private tone(f: number, when: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, when);
    if (to) o.frequency.exponentialRampToValueAtTime(to, when + dur);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(this.master); o.start(when); o.stop(when + dur + 0.02); this.track(o);
  }
  private hiss(when: number, dur: number, vol: number, freq: number) {
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter();
    s.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = freq;
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(hp).connect(g).connect(this.master); s.start(when); s.stop(when + dur + 0.02); this.track(s);
  }
  click(when: number, strong: boolean, force = false) {
    if (!this.ctx || (this.silent && !force)) return;
    this.tone(strong ? 1760 : 1175, when, 0.06, strong ? 0.3 : 0.18, 'triangle');
  }
  /** Soft drums: easier to stay with than a bare click. */
  drum(when: number, kind: 'kick' | 'hat' | 'rim') {
    if (!this.ctx || this.silent || !this.enabled) return;
    if (kind === 'kick') this.tone(130, when, 0.22, 0.5, 'sine', 45);
    else if (kind === 'hat') this.hiss(when, 0.05, 0.09, 7000);
    else { this.tone(820, when, 0.05, 0.16, 'triangle'); this.hiss(when, 0.06, 0.08, 2500); }
  }

  sfx(kind: 'ok' | 'bad' | 'combo' | 'win' | 'star' | 'tick' | 'chest' | 'lose', n = 0) {
    if (!this.ctx || !this.enabled || this.silent) return;
    const t = this.ctx.currentTime + 0.005;
    if (kind === 'ok') this.tone(1318, t, 0.09, 0.07, 'sine');
    else if (kind === 'bad') this.tone(150, t, 0.16, 0.22, 'triangle', 90);
    else if (kind === 'tick') this.tone(900, t, 0.04, 0.08, 'triangle');
    else if (kind === 'combo') [0, 4, 7, 12].forEach((s, i) => this.tone(659 * 2 ** ((s + Math.min(n, 5) * 2) / 12), t + i * 0.055, 0.16, 0.09, 'triangle'));
    else if (kind === 'star') this.tone(784 * 2 ** ((n * 4) / 12), t, 0.35, 0.16, 'triangle');
    else if (kind === 'win') [[60, 0], [64, 0.1], [67, 0.2], [72, 0.3], [76, 0.42], [79, 0.42], [84, 0.42]].forEach(([m, d]) => this.play(m!, { when: t + d!, dur: 0.9, vel: 0.55, voice: 'piano' }));
    else if (kind === 'chest') [72, 76, 79, 84, 88, 91].forEach((m, i) => this.play(m, { when: t + i * 0.07, dur: 0.8, vel: 0.45, voice: 'musicbox' }));
    else [67, 63, 60].forEach((m, i) => this.play(m, { when: t + i * 0.16, dur: 0.5, vel: 0.4, voice: 'piano' }));
  }
}
export const audio = new AudioEngine();
export const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };
