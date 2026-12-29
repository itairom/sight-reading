import { audio } from '../audio/engine';
import type { Coll } from '../cloud/types';
import { type Account, currentAccount, enterAccount, leaveAccount, newDevice, saveKey } from '../game/accounts';
import { badgesFor } from '../game/challenges';
import { type Lesson, notesIn } from '../game/curriculum';
import { INSTRUMENTS } from '../game/instruments';
import { type InstId, VOICE_OF } from '../music/instrument';
import { type DayRow, dayKey, emptyDay, emptyState, HANDS_ON, merge, needOf, only, rankOf, recordSkill, type State, totals } from '../game/state';
import { input } from '../input/hub';
import { parsePitch, pitchName } from '../music/pitch';
import { loadCloud } from './cloud';

type Sync = 'local' | 'connecting' | 'ok' | 'error';

declare global { interface Window { claude?: { use?(n: string): Promise<unknown> } } }

class Store {
  /** Everything that is saved. Its top level is the piano's progress and the shared settings. */
  root: State;
  sync: Sync;
  /** Who is signed in on this device with Google; null for a guest. */
  readonly account: Account | null = currentAccount();
  private key = saveKey(this.account);
  private subs = new Set<() => void>();
  private push: (() => void) | null = null;
  private fresh = true; // nothing remembered here and nothing chosen yet
  constructor() {
    this.sync = this.account ? 'connecting' : 'local';
    let saved: State | null = null;
    try {
      const raw = localStorage.getItem(this.key);
      saved = JSON.parse(raw ?? 'null');
      // a copy of the save as it was before guitar and trumpet existed, written once
      const backup = `${this.key}.before-instruments`;
      if (raw && saved && !saved.settings?.instrument && !localStorage.getItem(backup)) localStorage.setItem(backup, raw);
    } catch { /* storage is off: play without saving */ }
    const blank = emptyState(saved?.device ?? newDevice());
    this.root = saved ? { ...merge(blank, saved), settings: { ...blank.settings, ...saved.settings }, lag: saved.lag ?? {} } : blank;
    this.fresh = !saved;
    this.apply();
  }
  on(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  apply() {
    const o = this.root.settings;
    input.setInstrument(this.id);
    audio.enabled = o.sound; audio.voice = VOICE_OF[this.id] ?? o.voice; audio.shift = input.transpose; input.midiSound = o.midiSound;
  }
  private keep() { try { localStorage.setItem(this.key, JSON.stringify(this.root)); } catch { /* full or blocked */ } }

  // ---- the instrument being learnt: each has its own lessons, streak, notes and songs
  get id(): InstId { return this.root.settings.instrument; }
  get inst() { return INSTRUMENTS[this.id]; }
  /** Progress on the current instrument. Settings and learnt delays are shared by all of them. */
  get s(): State {
    const r = this.root;
    if (this.id === 'piano') return r;
    const p = ((r.more ??= {})[this.id] ??= emptyState(r.device));
    p.device = r.device; p.settings = r.settings; p.lag = r.lag; p.onboarded = r.onboarded;
    return p;
  }
  setInstrument(id: InstId) {
    if (id === this.id) return;
    input.stopMic();
    this.root.settings.instrument = id; this.save();
  }
  /** How this instrument is played here. Guitar and trumpet start on the microphone. */
  get input(): 'touch' | 'midi' | 'mic' { const o = this.root.settings; return this.id === 'piano' ? o.input : o.others[this.id] ?? 'mic'; }
  setInput(v: 'touch' | 'midi' | 'mic') {
    const o = this.root.settings;
    if (this.id === 'piano') o.input = v; else o.others = { ...o.others, [this.id]: v === 'mic' ? 'mic' : 'touch' };
    this.root.setAt = Date.now(); this.save();
  }
  save() { this.fresh = false; this.keep(); this.apply(); this.subs.forEach(f => f()); this.push?.(); }

  /** Today's counters for this device. */
  today(): DayRow { const d = (this.s.days[dayKey()] ??= {}); return (d[this.s.device] ??= emptyDay()); }
  get xp() { return totals(this.s).xp; }
  get rank() { return rankOf(this.xp); }
  skill(key: string, ok: boolean, ms: number) { recordSkill(this.s, key, ok, ms); }
  need(key: string) { return needOf(this.s.skills[key]); }

  /** Add badges that have just been earned and return them. */
  claimBadges() {
    const fresh = badgesFor(this.inst.worlds, this.inst.levels.length).filter(b => !this.s.badges[b.id] && b.got(this.s));
    for (const b of fresh) this.s.badges[b.id] = Date.now();
    return fresh;
  }

  // ---- what is open
  /** Where the player chose to continue from, as a position in the course; -1 when they never chose. */
  private startAt(): number { return this.inst.lessons.findIndex(l => l.id === this.s.start?.id); }
  startFrom(l: Lesson | null) { this.s.start = { id: l?.id ?? '', at: Math.max(Date.now(), (this.s.start?.at ?? 0) + 1) }; this.save(); }
  unlocked(l: Lesson): boolean {
    const all = this.inst.lessons, i = all.indexOf(l);
    return i === 0 || i <= this.startAt() || !!this.s.lessons[l.id] || !!this.s.lessons[all[i - 1]!.id] || (l.index === 0 && !!this.s.open[l.world]);
  }
  /** The lesson to play next: the first unfinished one after the furthest finished or opened point. */
  next(): Lesson | undefined {
    const all = this.inst.lessons, done = this.s.lessons;
    let from = Math.max(0, this.startAt());
    all.forEach((l, i) => { if (done[l.id] && !done[l.id]!.early) from = Math.max(from, i + 1); });
    this.inst.worlds.forEach(w => { if (this.s.open[w.n - 1]) from = Math.max(from, all.indexOf(w.lessons[0]!)); });
    return all.slice(from).find(l => !done[l.id]) ?? all.find(l => !done[l.id]);
  }
  /** Every note met so far. */
  known(): string[] {
    const seen = notesIn(this.inst.lessons.filter(l => this.s.lessons[l.id]));
    return seen.length ? seen : this.inst.firstNotes;
  }

  // ---- moving progress by hand
  exportCode() { const { settings: _s, lag: _l, ...rest } = this.root; return btoa(unescape(encodeURIComponent(JSON.stringify(rest)))); }
  importCode(code: string): boolean {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (o?.v !== 1 || typeof o.lessons !== 'object' || typeof o.days !== 'object') return false;
      this.root = merge(this.root, o); this.save();
      return true;
    } catch { return false; }
  }

  // ---- accounts. Each has its own save, so switching starts the app over.
  async signIn() {
    const cloud = await loadCloud();
    if (!cloud) throw new Error('cloud.js is not available');
    const who = await cloud.signIn();
    enterAccount(who); location.reload();
  }
  async signOut() {
    await (await loadCloud())?.signOut();
    leaveAccount(); location.reload();
  }

  /** The private per-person store: claude.ai's when hosted there, Firestore when signed in with Google. */
  private async remote(): Promise<Coll | null> {
    if (window.claude?.use) {
      this.sync = 'connecting';
      const [db, user] = (await Promise.all([window.claude.use('db'), window.claude.use('user')])) as [{ collection(p: string): Coll } | null, { id(): Promise<string | null> } | null];
      const id = await user?.id();
      return db && id ? db.collection(`data/users/${id}`) : null;
    }
    if (!this.account) return null;
    this.sync = 'connecting';
    const cloud = await loadCloud();
    // out of reach (offline on a first visit) is not the same as signed out
    if (!cloud) { this.sync = 'error'; return null; }
    return (await cloud.userId()) === this.account.id ? cloud.collection(`data/users/${this.account.id}`) : null;
  }

  /** Each device writes only its own document and merges everyone else's, so nothing is overwritten. */
  async connect(): Promise<void> {
    const col = await this.remote();
    if (!col) { if (this.sync === 'connecting') this.sync = 'local'; this.subs.forEach(f => f()); return; }
    const mine = `dev-${this.s.device}`, kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'desk';
    let ready = false, busy = false, dirty = false, timer = 0, last = '';
    const write = async () => {
      if (!ready) { dirty = true; return; }
      if (busy) { dirty = true; return; }
      const { lag: _l, ...state } = this.root, body = JSON.stringify(state);
      if (body === last) return;
      busy = true;
      try { await col.doc(mine).set({ state: JSON.parse(body), kind }); last = body; this.sync = 'ok'; }
      catch { this.sync = 'error'; }
      busy = false;
      if (dirty) { dirty = false; this.push!(); }
    };
    this.push = () => { clearTimeout(timer); timer = window.setTimeout(write, 1500); };
    addEventListener('visibilitychange', () => { if (document.hidden && timer) { clearTimeout(timer); void write(); } });
    addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); void write(); } });
    // resolves once the other devices have been heard, or cannot be
    await new Promise<void>(done => {
    const late = setTimeout(() => { if (!ready) { this.sync = 'error'; this.subs.forEach(f => f()); done(); } }, 10000);
    col.onSnapshot(snap => {
      let merged = this.root; const was = this.sync;
      for (const d of snap.docs) { const st = d.data()?.state as Partial<State> | undefined; if (st) merged = merge(merged, st); }
      // a browser that forgot everything is set up again the way this person last used this kind of device
      if (this.fresh && !snap.metadata.fromCache) {
        const same = snap.docs.map(d => d.data() as { kind?: string; state?: Partial<State> } | undefined).filter(d => d?.kind === kind && d.state?.setAt).sort((a, b) => b!.state!.setAt! - a!.state!.setAt!)[0];
        if (same?.state?.settings) merged = { ...merged, settings: { ...merged.settings, ...only(same.state.settings, HANDS_ON) } };
        this.fresh = false;
      }
      const changed = JSON.stringify(merged) !== JSON.stringify(this.root);
      if (changed) { this.root = merged; this.keep(); this.apply(); }
      if (!snap.metadata.fromCache) {
        clearTimeout(late); this.sync = 'ok';
        if (!ready) { ready = true; if (dirty || this.root.onboarded) { dirty = false; this.push!(); } }
      }
      // our own saves echo back here: redraw only when something really changed
      if (changed || was !== this.sync) this.subs.forEach(f => f());
      if (ready) done();
    }, () => { clearTimeout(late); this.sync = 'error'; this.subs.forEach(f => f()); done(); });
    });
  }
}
export const store = new Store();

/** Fill {C}, {F#} in lesson text with the player's note names. */
export const say = (t: string) => t.replace(/\{([A-G](?:#|b)?)\}/g, (_, n: string) => pitchName(parsePitch(`${n}4`), store.s.settings.names));
