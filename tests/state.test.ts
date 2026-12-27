import { describe, expect, test } from 'bun:test';
import { dayTotal, emptyDay, emptyState, fluency, freezesLeft, merge, rankOf, recordSkill, rescue, shiftDay, type State, streak, totals } from '../src/game/state';

const T = '2026-03-10';
const withDays = (...ks: string[]): State => { const s = emptyState('a'); for (const k of ks) s.days[k] = { a: { ...emptyDay(), xp: 10 } }; return s; };

describe('streak', () => {
  test('counts back from today, or from yesterday if today is still open', () => {
    expect(streak(withDays(T, '2026-03-09', '2026-03-08'), T)).toBe(3);
    expect(streak(withDays('2026-03-09', '2026-03-08'), T)).toBe(2);
    expect(streak(withDays('2026-03-08'), T)).toBe(0);
    expect(streak(emptyState('a'), T)).toBe(0);
  });
  test('crosses months and clock changes', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    let k = '2026-01-01'; const seen = new Set<string>();
    for (let i = 0; i < 365; i++) { seen.add(k); k = shiftDay(k, 1); }
    expect(seen.size).toBe(365); expect(k).toBe('2027-01-01');
  });
  test('a freeze covers one missed day and is spent', () => {
    const s = withDays('2026-03-08', '2026-03-07');
    expect(rescue(s, 1, T)).toEqual(['2026-03-09']);
    expect(freezesLeft(s)).toBe(0);
    expect(streak(s, T)).toBe(2);
    expect(rescue(s, 1, T)).toEqual([]);
  });
  test('a freeze is not wasted on a streak it cannot save', () => {
    const s = withDays('2026-03-05');
    expect(rescue(s, 1, T)).toEqual([]);
    expect(freezesLeft(s)).toBe(1);
    expect(rescue(emptyState('a'), 1, T)).toEqual([]);
  });
});

describe('two devices', () => {
  const phone = emptyState('phone'), mac = emptyState('mac');
  phone.days[T] = { phone: { ...emptyDay(), xp: 30, notes: 40, combo: 12 } };
  mac.days[T] = { mac: { ...emptyDay(), xp: 20, notes: 10, combo: 30 } };
  phone.lessons['1-1'] = { stars: 2, best: 0.9, n: 1, at: 5 }; mac.lessons['1-1'] = { stars: 3, best: 1, n: 1, at: 4 }; mac.lessons['1-2'] = { stars: 1, best: 0.7, n: 1, at: 6 };
  test('adds up work done on both', () => {
    const m = merge(phone, mac);
    expect(dayTotal(m, T)).toMatchObject({ xp: 50, notes: 50, combo: 30 });
    expect(m.lessons['1-1']!.stars).toBe(3); expect(m.lessons['1-2']!.stars).toBe(1);
    expect(m.device).toBe('phone');
  });
  test('is idempotent and symmetric', () => {
    const m = merge(phone, mac), n = merge(mac, phone);
    expect(merge(m, mac)).toEqual(m); expect(merge(m, m)).toEqual(m);
    const strip = (s: State) => ({ ...s, device: '', settings: null });
    expect(strip(m)).toEqual(strip(n));
  });
  test('accepts an older, partial save', () => expect(merge(phone, { lessons: {} }).lessons).toEqual(phone.lessons));
});

test('ranks climb with xp', () => {
  expect(rankOf(0).i).toBe(0); expect(rankOf(80).i).toBe(1); expect(rankOf(99999).next).toBeUndefined();
  expect(totals(withDays(T, '2026-03-09')).xp).toBe(20);
});
test('fluency grows with quick right answers and drops on mistakes', () => {
  const s = emptyState('a');
  for (let i = 0; i < 10; i++) recordSkill(s, 'G:C4', true, 1000, i * 1e9);
  const good = fluency(s.skills['G:C4']);
  expect(good).toBeGreaterThan(0.75);
  recordSkill(s, 'G:C4', false, 1000, 1e11);
  expect(fluency(s.skills['G:C4'])).toBeLessThan(good);
});

test('a freeze spent on a day that was played on another device comes back', () => {
  const phone = withDays('2026-03-08'); rescue(phone, 1, T);
  expect(freezesLeft(phone)).toBe(0);
  const mac = emptyState('mac'); mac.days['2026-03-09'] = { mac: { ...emptyDay(), xp: 10 } };
  const both = merge(phone, mac);
  expect(freezesLeft(both)).toBe(1); expect(streak(both, T)).toBe(2);
});
