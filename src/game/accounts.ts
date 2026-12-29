// Which save on this device is in use: the guest's, or a signed-in person's own.
// The guest save is only ever read here, never removed or rewritten.
import { emptyState, merge, type State } from './state';

export interface Account { id: string; name: string }
export const GUEST_KEY = 'prima-vista.v1';
const CURRENT = 'prima-vista.account';
/** The first account that took over the guest progress on this device. */
const OWNER = 'prima-vista.guest-owner';

export const newDevice = () => Math.random().toString(36).slice(2, 10);
export const saveKey = (a: Account | null) => (a ? `${GUEST_KEY}:${a.id}` : GUEST_KEY);
const read = (key: string): State | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
export const currentAccount = (): Account | null => read(CURRENT) as unknown as Account | null;

/**
 * Should what was played here as a guest join the account that is signing in now?
 * `owner` is the account that already took the guest progress, or null if none has.
 */
export function adoptsGuest(guest: State, owner: string | null, uid: string): boolean {
  // The first account takes it, and keeps taking what is played here as a guest later.
  // Anyone else signing in on the same device starts clean.
  return owner === null || owner === uid;
}

export function enterAccount(a: Account, adopts: typeof adoptsGuest = adoptsGuest) {
  const guest = read(GUEST_KEY), owner = localStorage.getItem(OWNER);
  if (guest && adopts(guest, owner, a.id)) {
    const mine = read(saveKey(a));
    // a new device id keeps what the account plays apart from what the guest plays, so XP is never counted twice
    const next = mine ? merge({ ...emptyState(mine.device), ...mine }, guest) : { ...guest, device: newDevice() };
    localStorage.setItem(saveKey(a), JSON.stringify(next));
    if (!owner) localStorage.setItem(OWNER, a.id);
  }
  localStorage.setItem(CURRENT, JSON.stringify(a));
}
export const leaveAccount = () => localStorage.removeItem(CURRENT);
