import type { VoiceName } from '../audio/voices';
import type { NameMode } from '../music/pitch';
import type { InstId } from '../music/instrument';

export interface Settings {
  names: NameMode; input: 'touch' | 'midi' | 'mic'; goal: number; sound: boolean; voice: VoiceName;
  midiSound: boolean; labels: 'auto' | 'always' | 'never'; octaveFree: boolean; headphones: boolean; speed: number;
  instrument: InstId;
  others: Partial<Record<InstId, 'touch' | 'mic'>>;      // how the non-piano instruments are played (`input` is the piano's)
}
export interface DayRow { xp: number; notes: number; secs: number; lessons: number; combo: number; rush: number; daily: number; pieces: number; perfect: number }
export interface Skill { n: number; ok: number; ms: number; lvl: number; due: number; at: number }
/** A lesson left in the middle: the next step to play and the score so far. An empty id means nothing is waiting. */
export interface Resume { id: string; step: number; hits: number; total: number; maxCombo: number; ms: number[]; at: number }
export interface State {
  v: 1; device: string; onboarded: boolean; settings: Settings;
  setAt: number;                                         // when the settings were last changed
  resume?: Resume;
  /** A lesson picked to continue the path from, skipping what comes before. An empty id means the choice was taken back. */
  start?: { id: string; at: number };
  /** `early` marks a lesson played while still locked: its stars count, but it does not move the path forward. */
  lessons: Record<string, { stars: number; best: number; n: number; at: number; early?: boolean }>;
  open: Record<string, number>;                          // worlds unlocked early by a jump exam
  days: Record<string, Record<string, DayRow>>;          // date -> device -> counters
  skills: Record<string, Skill>;
  freezes: { earned: Record<string, number>; used: Record<string, number> };
  chests: Record<string, number>;
  badges: Record<string, number>;
  rush: { best: number; at: number };
  reading: { rating: number; at: number; hist: [number, number][] };
  dailies: Record<string, { score: number; at: number }>;
  songs: Record<string, { best: number; at: number }>;
  lag: Record<string, number>;                           // learnt input delay per source, this device only
  /** Guitar and trumpet progress. The top level is the piano's, so old saves stay valid. */
  more?: Partial<Record<InstId, State>>;
}

export const emptyDay = (): DayRow => ({ xp: 0, notes: 0, secs: 0, lessons: 0, combo: 0, rush: 0, daily: 0, pieces: 0, perfect: 0 });
export const emptyState = (device: string): State => ({
  v: 1, device, onboarded: false, setAt: 0,
  settings: { names: 'do', input: 'touch', goal: 60, sound: true, voice: 'piano', midiSound: false, labels: 'auto', octaveFree: false, headphones: false, speed: 1, instrument: 'piano', others: {} },
  lessons: {}, open: {}, days: {}, skills: {}, freezes: { earned: { gift: 1 }, used: {} }, chests: {}, badges: {},
  rush: { best: 0, at: 0 }, reading: { rating: 1, at: 0, hist: [] }, dailies: {}, songs: {}, lag: {},
});

/** Local calendar day, never UTC. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDay = (key: string, by: number) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y!, m! - 1, d! + by, 12)); };

const keysOf = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])];
function join<T>(a: Record<string, T> = {}, b: Record<string, T> = {}, f: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of keysOf(a, b)) out[k] = a[k] === undefined ? b[k]! : b[k] === undefined ? a[k]! : f(a[k]!, b[k]!);
  return out;
}
/** Settings that belong to the person, and settings that belong to the device in front of them. */
export const TASTE = ['names', 'goal', 'sound', 'voice', 'labels', 'speed'] as const, HANDS_ON = ['input', 'midiSound', 'octaveFree', 'headphones', 'instrument', 'others'] as const;
export const only = (s: Partial<Settings>, keys: readonly (keyof Settings)[]) => Object.fromEntries(keys.filter(k => s[k] !== undefined).map(k => [k, s[k]])) as Partial<Settings>;
const oldest = (x: number, y: number) => Math.min(x, y);

/**
 * Merge progress from another device. Order never matters and merging twice changes nothing,
 * so the phone and the computer can both play offline and still agree afterwards.
 * Taste (note names, goal, sounds) follows the latest change; how this device is played stays local.
 */
export function merge(a: State, b: Partial<State>): State {
  const rows = (x: DayRow, y: DayRow): DayRow => Object.fromEntries(keysOf(x, y).map(k => [k, Math.max((x as never)[k] ?? 0, (y as never)[k] ?? 0)])) as unknown as DayRow;
  const more: State['more'] = {};
  for (const k of keysOf(a.more ?? {}, b.more ?? {}) as InstId[]) more[k] = merge(a.more?.[k] ?? emptyState(a.device), b.more?.[k] ?? {});
  return {
    ...a,
    ...(Object.keys(more).length ? { more } : {}),
    onboarded: a.onboarded || !!b.onboarded,
    settings: b.settings && (b.setAt ?? 0) > a.setAt ? { ...a.settings, ...only(b.settings, TASTE) } : a.settings,
    setAt: Math.max(a.setAt, b.setAt ?? 0),
    ...((b.resume?.at ?? 0) > (a.resume?.at ?? 0) ? { resume: b.resume } : {}),
    ...((b.start?.at ?? 0) > (a.start?.at ?? 0) ? { start: b.start } : {}),
    lessons: join(a.lessons, b.lessons, (x, y) => ({ stars: Math.max(x.stars, y.stars), best: Math.max(x.best, y.best), n: Math.max(x.n, y.n), at: Math.max(x.at, y.at), ...(x.early && y.early ? { early: true } : {}) })),
    open: join(a.open, b.open, oldest),
    days: join(a.days, b.days, (x, y) => join(x, y, rows)),
    skills: join(a.skills, b.skills, (x, y) => (y.at > x.at || (y.at === x.at && y.n > x.n) ? y : x)),
    freezes: { earned: join(a.freezes.earned, b.freezes?.earned, oldest), used: join(a.freezes.used, b.freezes?.used, oldest) },
    chests: join(a.chests, b.chests, oldest),
    badges: join(a.badges, b.badges, oldest),
    rush: b.rush && b.rush.best > a.rush.best ? b.rush : a.rush,
    reading: b.reading && b.reading.at > a.reading.at ? b.reading : a.reading,
    dailies: join(a.dailies, b.dailies, (x, y) => (x.at <= y.at ? x : y)),
    songs: join(a.songs, b.songs, (x, y) => (y.best > x.best ? y : x)),
  };
}

export function dayTotal(s: State, key: string): DayRow {
  const out = emptyDay();
  for (const r of Object.values(s.days[key] ?? {})) {
    out.xp += r.xp; out.notes += r.notes; out.secs += r.secs; out.lessons += r.lessons; out.pieces += r.pieces; out.perfect += r.perfect;
    out.combo = Math.max(out.combo, r.combo); out.rush = Math.max(out.rush, r.rush); out.daily = Math.max(out.daily, r.daily);
  }
  return out;
}
export const totals = (s: State) => Object.keys(s.days).reduce((a, k) => {
  const d = dayTotal(s, k);
  return { xp: a.xp + d.xp, notes: a.notes + d.notes, secs: a.secs + d.secs, combo: Math.max(a.combo, d.combo), perfect: a.perfect + d.perfect, pieces: a.pieces + d.pieces, days: a.days + (d.xp > 0 ? 1 : 0) };
}, { xp: 0, notes: 0, secs: 0, combo: 0, perfect: 0, pieces: 0, days: 0 });

// ---- streak
const active = (s: State, k: string) => dayTotal(s, k).xp > 0;
export function streak(s: State, today = dayKey()): number {
  let k = active(s, today) ? today : shiftDay(today, -1), n = 0;
  while (active(s, k) || s.freezes.used[k]) { if (active(s, k)) n++; k = shiftDay(k, -1); }
  return n;
}
/** A freeze spent on a day that turns out to have been played on another device comes back. */
export const freezesLeft = (s: State) => Math.max(0, Object.keys(s.freezes.earned).length - Object.keys(s.freezes.used).filter(k => !active(s, k)).length);
/** Cover missed days with freezes, but only if that really rescues a streak. Returns the days covered. */
export function rescue(s: State, now = Date.now(), today = dayKey()): string[] {
  const gap: string[] = [];
  let k = shiftDay(today, -1);
  while (!active(s, k) && !s.freezes.used[k] && gap.length <= freezesLeft(s)) { gap.push(k); k = shiftDay(k, -1); }
  if (!gap.length || gap.length > freezesLeft(s) || !(active(s, k) || s.freezes.used[k])) return [];
  for (const g of gap) s.freezes.used[g] = now;
  return gap;
}

// ---- rank: named after tempo markings, slow to fast
export const RANKS = [
  { name: 'לארגו', xp: 0 }, { name: 'אדג׳יו', xp: 80 }, { name: 'אנדנטה', xp: 220 }, { name: 'מודרטו', xp: 450 }, { name: 'אלגרטו', xp: 800 },
  { name: 'אלגרו', xp: 1300 }, { name: 'ויוואצ׳ה', xp: 2000 }, { name: 'פרסטו', xp: 3000 }, { name: 'פרסטיסימו', xp: 4500 }, { name: 'וירטואוזו', xp: 6500 },
];
export function rankOf(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && RANKS[i + 1]!.xp <= xp) i++;
  const cur = RANKS[i]!, next = RANKS[i + 1];
  return { i, name: cur.name, next, part: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}
export const VOICES: { id: VoiceName; name: string; rank: number }[] = [
  { id: 'piano', name: 'פסנתר כנף', rank: 0 }, { id: 'musicbox', name: 'תיבת נגינה', rank: 1 }, { id: 'epiano', name: 'פסנתר חשמלי', rank: 2 },
  { id: 'harpsi', name: 'צ׳מבלו', rank: 4 }, { id: 'organ', name: 'עוגב', rank: 5 },
];

// ---- spaced repetition for single notes
const GAPS = [30e3, 5 * 60e3, 60 * 60e3, 20 * 3600e3, 3 * 86400e3, 7 * 86400e3, 18 * 86400e3];
export function recordSkill(s: State, key: string, ok: boolean, ms: number, now = Date.now()) {
  const k = (s.skills[key] ??= { n: 0, ok: 0.5, ms: 4000, lvl: 0, due: 0, at: 0 });
  k.n++; k.at = now;
  k.ok += ((ok ? 1 : 0) - k.ok) * 0.25;
  if (ok) k.ms += (Math.min(ms, 8000) - k.ms) * 0.25;
  if (!ok) { k.lvl = Math.max(0, k.lvl - 2); k.due = now; }
  else if (ms < 3500 && now >= k.due) { k.lvl = Math.min(6, k.lvl + 1); k.due = now + GAPS[k.lvl]!; }
}
/** 0..1: how fluent this note is, blending accuracy and speed. */
export const fluency = (k?: Skill) => (!k || k.n < 2 ? 0 : Math.max(0, Math.min(1, k.ok * (1 - Math.max(0, k.ms - 900) / 4500))));
export const needOf = (k: Skill | undefined, now = Date.now()) => (!k ? 1.5 : 0.4 + (1 - fluency(k)) * 3 + (k.due < now ? 0.8 : 0));
