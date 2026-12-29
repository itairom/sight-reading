import { expect, test } from 'bun:test';

// A tiny stand-in for the shared database: two devices, one account.
const docs = new Map<string, Record<string, unknown>>(), subs = new Set<(s: unknown) => void>();
const snap = () => ({ metadata: { fromCache: false }, docs: [...docs].map(([id, d]) => ({ id, exists: true, data: () => structuredClone(d) })) });
let path = '';
const col = { doc: (id: string) => ({ set: async (d: Record<string, unknown>) => { docs.set(id, structuredClone(d)); subs.forEach(f => f(snap())); } }), onSnapshot: (ok: (s: unknown) => void) => { subs.add(ok); queueMicrotask(() => ok(snap())); return () => {}; } };
const g = globalThis as Record<string, unknown>;
const mem = new Map<string, string>();
// another test file may have installed its storage first, so forget through whichever one is in place
const forget = () => (g.localStorage as Storage).removeItem('prima-vista.v1');
g.localStorage ??= { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
g.matchMedia ??= () => ({ matches: false }); g.addEventListener ??= () => {}; g.document ??= { hidden: false };
g.window = Object.assign(globalThis, { claude: { use: async (n: string) => (n === 'db' ? { collection: (p: string) => { path = p; return col; } } : { id: async () => 'u1' }) } });

test('progress made on the phone shows up on the computer, and both survive', async () => {
  const { store: phone } = await import('../src/ui/store');
  const Store = phone.constructor as new () => typeof phone;
  forget();
  const mac = new Store();
  expect(mac.s.device).not.toBe(phone.s.device);
  phone.s.lessons['1-1'] = { stars: 3, best: 1, n: 1, at: 1 }; phone.today().xp += 20; phone.save();
  mac.s.lessons['1-2'] = { stars: 2, best: 0.9, n: 1, at: 2 }; mac.today().xp += 15; mac.save();
  await phone.connect(); await mac.connect();
  phone.save(); mac.save();
  await Bun.sleep(1800);
  expect(path).toBe('data/users/u1');
  expect(docs.size).toBe(2);
  for (const s of [phone, mac]) { expect(Object.keys(s.s.lessons).sort()).toEqual(['1-1', '1-2']); expect(s.xp).toBe(35); expect(s.sync).toBe('ok'); }
});

const { store: any } = await import('../src/ui/store');
const Store = any.constructor as new () => typeof any;
const device = () => { forget(); return new Store(); };

test('a lesson left in the middle can be continued on the other device, and finishing it clears the bookmark', async () => {
  docs.clear(); subs.clear();
  const phone = device(), mac = device();
  await phone.connect(); await mac.connect();
  phone.s.onboarded = true; phone.s.resume = { id: '1-5', step: 2, hits: 10, total: 12, maxCombo: 6, ms: [900], at: 100 }; phone.save();
  await Bun.sleep(1700);
  expect(mac.s.resume).toMatchObject({ id: '1-5', step: 2, hits: 10 });
  mac.s.resume = { id: '', step: 0, hits: 0, total: 0, maxCombo: 0, ms: [], at: 200 }; mac.save();
  await Bun.sleep(1700);
  expect(phone.s.resume!.id).toBe('');
});

test('settings follow the person, but how a device is played stays with that kind of device', async () => {
  docs.clear(); subs.clear();
  const mac = device(); await mac.connect();
  Object.assign(mac.s.settings, { names: 'abc', goal: 100, input: 'midi' }); mac.s.setAt = 50; mac.s.onboarded = true; mac.save();
  await Bun.sleep(1700);
  g.matchMedia = () => ({ matches: true });
  const phone = device(); await phone.connect();
  expect(phone.s.onboarded).toBe(true);
  expect(phone.s.settings).toMatchObject({ names: 'abc', goal: 100, input: 'touch' });
  g.matchMedia = () => ({ matches: false });
  const macAgain = device(); await macAgain.connect(); // the browser forgot everything
  expect(macAgain.s.settings).toMatchObject({ names: 'abc', goal: 100, input: 'midi' });
});
