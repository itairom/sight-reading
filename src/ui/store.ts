import { audio } from '../audio/engine';
import { BADGES } from '../game/challenges';
import { LESSONS, type Lesson, notesIn, WORLDS } from '../game/curriculum';
import { type DayRow, dayKey, emptyDay, emptyState, HANDS_ON, merge, needOf, only, rankOf, recordSkill, type State, totals } from '../game/state';
import { input } from '../input/hub';
import { parsePitch, pitchName } from '../music/pitch';

const KEY = 'prima-vista.v1';
type Sync = 'local' | 'connecting' | 'ok' | 'error';

interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
interface Coll { doc(id: string): { set(d: Record<string, unknown>): Promise<void> }; onSnapshot(ok: (s: { docs: Snap[]; metadata: { fromCache: boolean } }) => void, no?: (e: { code: string }) => void): () => void }
declare global { interface Window { claude?: { use?(n: string): Promise<unknown> } } }

class Store {
  s: State;
  sync: Sync = 'local';
  private subs = new Set<() => void>();
  private push: (() => void) | null = null;
  private fresh = true; // nothing remembered here and nothing chosen yet
  constructor() {
    let saved: State | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* storage is off: play without saving */ }
    const blank = emptyState(saved?.device ?? Math.random().toString(36).slice(2, 10));
    this.s = saved ? { ...merge(blank, saved), settings: { ...blank.settings, ...saved.settings }, lag: saved.lag ?? {} } : blank;
    this.fresh = !saved;
    this.apply();
  }
  on(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  apply() {
    const o = this.s.settings;
    audio.enabled = o.sound; audio.voice = o.voice; input.midiSound = o.midiSound;
  }
  private keep() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* full or blocked */ } }
  save() { this.fresh = false; this.keep(); this.apply(); this.subs.forEach(f => f()); this.push?.(); }

  /** Today's counters for this device. */
  today(): DayRow { const d = (this.s.days[dayKey()] ??= {}); return (d[this.s.device] ??= emptyDay()); }
  get xp() { return totals(this.s).xp; }
  get rank() { return rankOf(this.xp); }
  skill(key: string, ok: boolean, ms: number) { recordSkill(this.s, key, ok, ms); }
  need(key: string) { return needOf(this.s.skills[key]); }

  /** Add badges that have just been earned and return them. */
  claimBadges() {
    const fresh = BADGES.filter(b => !this.s.badges[b.id] && b.got(this.s));
    for (const b of fresh) this.s.badges[b.id] = Date.now();
    return fresh;
  }

  // ---- what is open
  unlocked(l: Lesson): boolean {
    const i = LESSONS.indexOf(l);
    return i === 0 || !!this.s.lessons[l.id] || !!this.s.lessons[LESSONS[i - 1]!.id] || (l.index === 0 && !!this.s.open[l.world]);
  }
  /** The lesson to play next: the first unfinished one after the furthest finished or opened point. */
  next(): Lesson | undefined {
    let from = 0;
    LESSONS.forEach((l, i) => { if (this.s.lessons[l.id]) from = Math.max(from, i + 1); });
    WORLDS.forEach(w => { if (this.s.open[w.n - 1]) from = Math.max(from, LESSONS.indexOf(w.lessons[0]!)); });
    return LESSONS.slice(from).find(l => !this.s.lessons[l.id]) ?? LESSONS.find(l => !this.s.lessons[l.id]);
  }
  /** Every note met so far. */
  known(): string[] {
    const seen = notesIn(LESSONS.filter(l => this.s.lessons[l.id]));
    return seen.length ? seen : ['G:C4', 'G:D4', 'G:E4'];
  }

  // ---- moving progress by hand
  exportCode() { const { settings: _s, lag: _l, ...rest } = this.s; return btoa(unescape(encodeURIComponent(JSON.stringify(rest)))); }
  importCode(code: string): boolean {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
      if (o?.v !== 1 || typeof o.lessons !== 'object' || typeof o.days !== 'object') return false;
      this.s = merge(this.s, o); this.save();
      return true;
    } catch { return false; }
  }

  /**
   * Sync through the page's private per-person store when it is hosted on claude.ai.
   * Each device writes only its own document and merges everyone else's, so nothing is overwritten.
   */
  async connect(): Promise<void> {
    if (!window.claude?.use) return;
    this.sync = 'connecting';
    const [db, user] = (await Promise.all([window.claude.use('db'), window.claude.use('user')])) as [{ collection(p: string): Coll } | null, { id(): Promise<string | null> } | null];
    const id = await user?.id();
    if (!db || !id) { this.sync = 'local'; this.subs.forEach(f => f()); return; }
    const col = db.collection(`data/users/${id}`), mine = `dev-${this.s.device}`, kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'desk';
    let ready = false, busy = false, dirty = false, timer = 0, last = '';
    const write = async () => {
      if (!ready) { dirty = true; return; }
      if (busy) { dirty = true; return; }
      const { lag: _l, ...state } = this.s, body = JSON.stringify(state);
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
      let merged = this.s; const was = this.sync;
      for (const d of snap.docs) { const st = d.data()?.state as Partial<State> | undefined; if (st) merged = merge(merged, st); }
      // a browser that forgot everything is set up again the way this person last used this kind of device
      if (this.fresh && !snap.metadata.fromCache) {
        const same = snap.docs.map(d => d.data() as { kind?: string; state?: Partial<State> } | undefined).filter(d => d?.kind === kind && d.state?.setAt).sort((a, b) => b!.state!.setAt! - a!.state!.setAt!)[0];
        if (same?.state?.settings) merged = { ...merged, settings: { ...merged.settings, ...only(same.state.settings, HANDS_ON) } };
        this.fresh = false;
      }
      const changed = JSON.stringify(merged) !== JSON.stringify(this.s);
      if (changed) { this.s = merged; this.keep(); this.apply(); }
      if (!snap.metadata.fromCache) {
        clearTimeout(late); this.sync = 'ok';
        if (!ready) { ready = true; if (dirty || this.s.onboarded) { dirty = false; this.push!(); } }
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
