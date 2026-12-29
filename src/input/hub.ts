import { audio } from '../audio/engine';
import { heardAs, type InstId, TRANSPOSE } from '../music/instrument';
import { NoteTracker } from './detect';

export type Source = 'touch' | 'keys' | 'midi' | 'mic';
export interface Press { midi: number; t: number; src: Source; vel: number }
type Listener = (p: Press) => void;
export type LinkState = 'off' | 'on' | 'blocked' | 'missing' | 'unsupported';

/** One stream of "a note was struck", whichever way it was struck. */
class InputHub {
  private subs = new Set<Listener>();
  private changed = new Set<() => void>();
  midi: LinkState = 'off'; midiName = '';
  mic: LinkState = 'off'; micLevel = 0;
  /** Play MIDI notes through the app: for controllers with no sound of their own. */
  midiSound = false;
  private access: MIDIAccess | null = null;
  private inst: InstId = 'piano';
  private buf = new Float32Array(8192);
  setInstrument(inst: InstId) {
    this.inst = inst;
    if (this.tracker) this.tracker.snap = (m, e) => heardAs(this.inst, m, e);
  }
  get transpose() { return TRANSPOSE[this.inst]; }
  /** The sounding pitch right now, for the tuner. Null while quiet or unclear. */
  pitchNow() { return this.tracker && this.tracker.level > this.tracker.gate ? this.tracker.pitch(this.buf) : null; }
  private stream: MediaStream | null = null; private poll = 0; tracker: NoteTracker | null = null;

  on(f: Listener) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  onChange(f: () => void) { this.changed.add(f); return () => { this.changed.delete(f); }; }
  private ping() { this.changed.forEach(f => f()); }

  press(midi: number, src: Source, vel = 0.7, t = audio.heard()) {
    if (src !== 'mic' && (src !== 'midi' || this.midiSound)) audio.down(midi, vel);
    [...this.subs].forEach(f => f({ midi, t, src, vel }));
  }
  release(midi: number) { audio.up(midi); }

  // ---- MIDI
  async startMidi(): Promise<LinkState> {
    if (!navigator.requestMIDIAccess) { this.midi = 'unsupported'; this.ping(); return this.midi; }
    try { this.access ??= await navigator.requestMIDIAccess(); } catch { this.midi = 'blocked'; this.ping(); return this.midi; }
    const wire = () => {
      const ins = [...this.access!.inputs.values()].filter(i => i.state === 'connected');
      for (const i of ins) i.onmidimessage = e => this.midiMessage(e);
      this.midi = ins.length ? 'on' : 'missing'; this.midiName = ins[0]?.name ?? '';
      this.ping();
    };
    this.access.onstatechange = wire;
    wire();
    return this.midi;
  }
  /** Reconnect without a prompt when permission was given before. */
  async resumeMidi() {
    try {
      const p = await navigator.permissions.query({ name: 'midi' as PermissionName });
      if (p.state === 'granted') await this.startMidi();
    } catch { /* the browser cannot tell us: wait for a tap */ }
  }
  private midiMessage(e: MIDIMessageEvent) {
    const d = e.data;
    if (!d || d.length < 3) return;
    const cmd = d[0]! & 0xf0;
    if (cmd === 0x90 && d[2]! > 0) this.press(d[1]!, 'midi', 0.25 + (d[2]! / 127) * 0.7);
    else if (cmd === 0x80 || cmd === 0x90) this.release(d[1]!);
  }

  // ---- Microphone
  async startMic(): Promise<LinkState> {
    if (this.stream) return this.mic;
    audio.unlock();
    if (!navigator.mediaDevices?.getUserMedia || !audio.ctx) { this.mic = 'unsupported'; this.ping(); return this.mic; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { this.mic = (e as Error).name === 'NotFoundError' ? 'missing' : 'blocked'; this.ping(); return this.mic; }
    const c = audio.ctx, an = c.createAnalyser(), buf = this.buf;
    an.fftSize = 8192;
    c.createMediaStreamSource(this.stream).connect(an);
    this.tracker = new NoteTracker(c.sampleRate);
    this.setInstrument(this.inst);
    let last = 0;
    const loop = () => {
      const t = c.currentTime;
      if (t - last < 0.012) return;
      last = t;
      an.getFloatTimeDomainData(buf);
      const heard = this.tracker!.process(buf, t);
      this.micLevel = this.tracker!.level;
      for (const h of heard) this.press(h.midi - this.transpose, 'mic', 0.7, h.t - 0.02);
    };
    // a timer, not animation frames: listening must not slow down when drawing does
    this.poll = window.setInterval(loop, 15);
    this.mic = 'on'; this.ping();
    return this.mic;
  }
  stopMic() {
    clearInterval(this.poll);
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null; this.tracker = null; this.mic = 'off'; this.micLevel = 0; this.ping();
  }
  expect(midis: number[], poly: boolean) { this.tracker?.expect(midis.map(m => m + this.transpose), poly); }
}
export const input = new InputHub();
