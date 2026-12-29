import { expect, test } from 'bun:test';

const { merge } = await import('../src/game/state');
const g = globalThis as Record<string, unknown>, mem = new Map<string, string>();
g.localStorage ??= { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
g.matchMedia ??= () => ({ matches: false }); g.addEventListener ??= () => {}; g.document ??= { hidden: false }; g.window ??= globalThis;
const { store } = await import('../src/ui/store');
const Store = store.constructor as new () => typeof store;

test('a lesson played ahead does not move the path, and each instrument keeps its own', () => {
  (g.localStorage as Storage).removeItem('prima-vista.v1');
  const s = new Store(), lessons = s.inst.lessons;
  s.s.lessons[lessons[0]!.id] = { stars: 3, best: 1, n: 1, at: 1 };
  s.s.lessons[lessons[20]!.id] = { stars: 2, best: 0.9, n: 1, at: 2, early: true };
  expect(s.next()).toBe(lessons[1]);
  s.setInstrument('guitar');
  expect(s.s.lessons).toEqual({});
  expect(s.next()).toBe(s.inst.lessons[0]);
  expect(s.input).toBe('mic');
  s.s.lessons['1-1'] = { stars: 1, best: 0.5, n: 1, at: 3 }; s.save();
  s.setInstrument('piano');
  expect(Object.keys(s.s.lessons)).toEqual([lessons[0]!.id, lessons[20]!.id]);
  const again = new Store();
  expect(again.s.lessons[lessons[0]!.id]!.stars).toBe(3);
  expect(again.root.more!.guitar!.lessons['1-1']!.stars).toBe(1);
});

test('continuing from a chosen lesson opens everything before it, and can be taken back', () => {
  (g.localStorage as Storage).removeItem('prima-vista.v1');
  const s = new Store(), lessons = s.inst.lessons;
  s.startFrom(lessons[20]!);
  expect(s.next()).toBe(lessons[20]);
  expect(lessons.slice(0, 21).every(l => s.unlocked(l))).toBe(true);
  expect(s.unlocked(lessons[22]!)).toBe(false);
  s.s.lessons[lessons[20]!.id] = { stars: 3, best: 1, n: 1, at: 1 };
  s.save();
  expect(new Store().next()).toBe(lessons[21]);
  // the newest choice wins between devices, including taking it back
  const other = structuredClone(s.root);
  s.startFrom(null);
  expect(merge(other, s.root).start!.id).toBe('');
  expect(merge(s.root, other).start!.id).toBe('');
});
