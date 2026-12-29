import { afterAll, beforeEach, expect, test } from 'bun:test';
import { currentAccount, enterAccount, GUEST_KEY, leaveAccount, saveKey } from '../src/game/accounts';
import { emptyDay, emptyState, totals } from '../src/game/state';

const mem = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.localStorage ??= { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
const ls = () => g.localStorage as Storage;
const dana = { id: 'dana', name: 'Dana' }, noa = { id: 'noa', name: 'Noa' };
const load = (key: string) => JSON.parse(ls().getItem(key)!);
const guest = () => { const s = emptyState('g'); s.days['2026-01-01'] = { g: { ...emptyDay(), xp: 40 } }; s.settings.goal = 100; return JSON.stringify(s); };

const wipe = () => { for (const k of [GUEST_KEY, saveKey(dana), saveKey(noa), 'prima-vista.account', 'prima-vista.guest-owner']) ls().removeItem(k); };
beforeEach(wipe);
afterAll(wipe);

test('signing in and out never touches the guest save', () => {
  const before = guest(); ls().setItem(GUEST_KEY, before);
  enterAccount(dana, () => true);
  expect(currentAccount()).toEqual(dana);
  leaveAccount();
  expect(currentAccount()).toBeNull();
  expect(ls().getItem(GUEST_KEY)).toBe(before);
});

test('adopted progress arrives with its settings, under a new device id, and is not counted twice', () => {
  ls().setItem(GUEST_KEY, guest());
  enterAccount(dana, () => true);
  enterAccount(dana, () => true);
  const s = load(saveKey(dana));
  expect(s.device).not.toBe('g');
  expect(s.settings.goal).toBe(100);
  expect(totals(s).xp).toBe(40);
});

test('the rule is told who already took the guest progress, and a refusal leaves the account empty', () => {
  ls().setItem(GUEST_KEY, guest());
  enterAccount(dana, () => true);
  let seen: string | null = null;
  enterAccount(noa, (_, owner) => { seen = owner; return false; });
  expect(seen as string | null).toBe('dana');
  expect(ls().getItem(saveKey(noa))).toBeNull();
});

test('the first account takes the guest progress, including what is played later; a second one starts clean', () => {
  ls().setItem(GUEST_KEY, guest());
  enterAccount(dana);
  leaveAccount();
  const later = load(GUEST_KEY); later.days['2026-01-02'] = { g: { ...emptyDay(), xp: 15 } }; ls().setItem(GUEST_KEY, JSON.stringify(later));
  enterAccount(dana);
  expect(totals(load(saveKey(dana))).xp).toBe(55);
  leaveAccount();
  enterAccount(noa);
  expect(ls().getItem(saveKey(noa))).toBeNull();
});
