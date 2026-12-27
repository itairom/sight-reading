import { describe, expect, test } from 'bun:test';
import { chestReady, questsFor } from '../src/game/challenges';
import { LESSONS, WORLDS } from '../src/game/curriculum';
import { emptyDay, emptyState } from '../src/game/state';
import { generate, generateRhythm } from '../src/music/generate';
import { parsePitch } from '../src/music/pitch';
import { onsetsOf, parseLine } from '../src/music/score';
import { songScore, SONGS } from '../src/music/songs';
import { engrave } from '../src/notation/engrave';

const pool = (s: string) => s.trim().split(/[\s+]+/).map(parsePitch);

describe('curriculum', () => {
  test('ids are unique and every world ends with a song', () => {
    expect(new Set(LESSONS.map(l => l.id)).size).toBe(LESSONS.length);
    for (const w of WORLDS) expect(w.lessons.at(-1)!.boss).toBe(true);
    expect(new Set(LESSONS.filter(l => l.song).map(l => l.song)).size).toBe(SONGS.length);
  });
  for (const l of LESSONS) test(`${l.id} ${l.title}: every step can be built and engraved`, () => {
    for (const s of l.steps) {
      if ('fig' in s && s.fig) { const f = s.fig; if (f.k === 'keys') pool(f.mark); else if (f.k === 'notes') { if (f.r) pool(f.r); if (f.l) pool(f.l); } else if (f.k === 'score') { if (f.r) parseLine(f.r); if (f.l) parseLine(f.l); } else parseLine(f.line); }
      if (s.t === 'quiz') for (const q of s.qs) expect(q.o).toContain(q.a);
      if (s.t === 'read' || s.t === 'name') { if (s.r) pool(s.r); if (s.l) pool(s.l); expect(!!(s.r || s.l)).toBe(true); }
      if (s.t === 'find' || s.t === 'move') pool(s.pool);
      if (s.t === 'rhythm') for (let i = 0; i < 20; i++) {
        const sc = generateRhythm(s.time ?? [4, 4], s.cells, s.bars ?? 2, i, s.bpm, s.must);
        expect(onsetsOf(sc).length).toBeGreaterThan(0);
        expect(engrave(sc, { width: 360, sp: 9 }).svg).not.toContain('NaN');
      }
      if (s.t === 'play' || s.t === 'flash') for (let i = 0; i < 20; i++) {
        const sc = generate(s.gen, i);
        for (const width of [340, 900]) {
          const e = engrave(sc, { width, sp: 8 });
          expect(e.svg).not.toMatch(/NaN|Infinity|undefined/);
          for (const o of onsetsOf(sc)) for (const n of o.notes) { const at = e.notes.get(n.id)!; expect(at.x).toBeGreaterThan(0); expect(at.x).toBeLessThan(width); }
        }
      }
      if (s.t === 'song') expect(engrave(songScore(s.id), { width: 360, sp: 7.5 }).svg).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
  test('the playhead always moves forward inside a line', () => {
    const sc = songScore('minuet'), e = engrave(sc, { width: 380, sp: 8 });
    let prev = { sys: 0, x: -1 };
    for (let t = 0; t < 16 * 72; t++) { const p = e.at(t); if (p.sys === prev.sys) expect(p.x).toBeGreaterThanOrEqual(prev.x); else expect(p.sys).toBe(prev.sys + 1); prev = p; }
  });
});

test('three different quests a day, chest opens when all are done', () => {
  const s = emptyState('a'), day = '2026-05-05', q = questsFor(s, day);
  expect(new Set(q.map(x => x.id)).size).toBe(3);
  expect(chestReady(s, day)).toBe(false);
  s.days[day] = { a: { ...emptyDay(), xp: 1, notes: 999, lessons: 9, combo: 99, rush: 99, daily: 1, secs: 9999, pieces: 9 } };
  expect(chestReady(s, day)).toBe(true);
  s.chests[day] = 1;
  expect(chestReady(s, day)).toBe(false);
});

test('intervals are called second, third, fourth..., never by their Latin names in Hebrew', async () => {
  for await (const f of new Bun.Glob('src/**/*.{ts,html}').scan('.')) expect(`${f}: ${/סקונד|טרצ|תרצה|קוור?ט|קווינט|סקסט|ספטימ|אוקטב/.exec(await Bun.file(f).text())?.[0] ?? 'ok'}`).toBe(`${f}: ok`);
});
