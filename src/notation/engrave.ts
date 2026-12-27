import { type Clef, keyAlter, type NameMode, type Pitch, pitchName, staffPos } from '../music/pitch';
import { type Ev, type Hand, isCompound, measureTicks, noteId, type Score } from '../music/score';
import { type GlyphName, GLYPHS } from './glyphs';

/** All coordinates are in hundredths of a staff space. */
export interface EngraveOpts {
  width: number;             // px
  sp: number;                // px per staff space
  labels?: NameMode;         // write note names under the notes
  names?: (p: Pitch) => string;
  noTime?: boolean;          // no time signature, no rests, no bar lines: a plain row of notes
  maxBars?: number;          // most bars on one line
  fingers?: boolean;
}
export interface Engraved {
  svg: string; w: number; h: number; scale: number;
  notes: Map<string, { x: number; y: number; sys: number }>;
  systems: { top: number; bottom: number; x0: number; x1: number; from: number; to: number }[];
  /** Playhead position in px for a tick. */
  at(tick: number): { sys: number; x: number };
}

const HEAD = 118, STEM = 13;
const f = (n: number) => String(Math.round(n * 10) / 10);
const glyph = (g: GlyphName, x: number, y: number, cls = '') => `<path${cls ? ` class="${cls}"` : ''} transform="translate(${f(x)} ${f(y)})" d="${GLYPHS[g].d}"/>`;
const rect = (x: number, y: number, w: number, h: number, cls = '') => `<rect${cls ? ` class="${cls}"` : ''} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/>`;
const headOf = (d: number): GlyphName => (d >= 96 ? 'headW' : d >= 48 ? 'headH' : 'headB');
const isDotted = (d: number) => [18, 36, 72].includes(d);
const beamsOf = (d: number) => (d < 8 ? 2 : d < 24 ? 1 : 0);
const accGlyph = (a: number): GlyphName => (a === 1 ? 'sharp' : a === -1 ? 'flat' : a === 2 ? 'dsharp' : a === -2 ? 'dflat' : 'nat');
const restOf = (d: number): GlyphName => (d >= 96 ? 'rW' : d >= 48 ? 'rH' : d >= 24 ? 'rQ' : d >= 8 ? 'r8' : 'r16');
const ideal = (d: number) => 150 + 90 * Math.log2(Math.max(d, 6) / 3);
const KEY_POS = { G: { s: [8, 5, 9, 6, 3, 7, 4], f: [4, 7, 3, 6, 2, 5, 1] }, F: { s: [6, 3, 7, 4, 1, 5, 2], f: [2, 5, 1, 4, 0, 3, -1] } };

interface PEv {
  ev: Ev; i: number; tick: number; pos: number[]; up: boolean;
  shift: number[];           // horizontal offset of each head
  acc: { k: number; a: number; col: number }[];
  left: number; right: number; x: number;
  group?: PEv[]; tip?: number;
}

/** Split a bar into beam groups: by beat, or by half bar when it is all plain eighths. */
function beamGroups(evs: PEv[], time: [number, number]): PEv[][] {
  const unit = isCompound(time) || time[1] === 8 ? 36 : 24, groups: PEv[][] = [];
  let cur: PEv[] = [], key = -1;
  const flush = () => { if (cur.length > 1) groups.push(cur); cur = []; };
  for (const e of evs) {
    const k = Math.floor(e.tick / unit);
    if (!e.ev.p.length || !beamsOf(e.ev.d)) { flush(); key = -1; continue; }
    if (k !== key) { flush(); key = k; }
    cur.push(e);
  }
  flush();
  if (time[0] === 4 && time[1] === 4) for (let i = 0; i + 1 < groups.length; i++) {
    const a = groups[i]!, b = groups[i + 1]!;
    if (a.length === 2 && b.length === 2 && [...a, ...b].every(e => e.ev.d === 12) && a[0]!.tick % 48 === 0 && b[0]!.tick === a[0]!.tick + 24) groups.splice(i, 2, [...a, ...b]);
  }
  return groups;
}

export function engrave(s: Score, o: EngraveOpts): Engraved {
  const U = o.sp / 100, W = o.width / U, len = measureTicks(s.time);
  const lineOnly = s.staves === 'x';
  const hands: Hand[] = s.staves === 'both' ? ['r', 'l'] : s.staves === 'l' ? ['l'] : ['r'];
  const clefOf = (h: Hand): Clef => s.clefs[h];

  // ---- 1. Each event: head positions, stem direction, accidentals, extents.
  const bars = s.m.map((bar, mi) => {
    const staffs = new Map<Hand, PEv[]>();
    for (const h of hands) {
      const state = new Map<number, number>();
      let tick = 0;
      const prevBar = s.m[mi - 1]?.[h];
      const evs = bar[h].map((ev, i): PEv => {
        const pos = ev.p.map(p => (lineOnly ? 4 : staffPos(p.step, clefOf(h))));
        const hi = Math.max(...pos), lo = Math.min(...pos);
        const up = lineOnly ? true : hi - 4 < 4 - lo;
        const tiedFrom = i ? bar[h][i - 1] : prevBar?.at(-1);
        const acc: PEv['acc'] = [];
        if (!lineOnly) for (let k = ev.p.length - 1; k >= 0; k--) {
          const p = ev.p[k]!, cur = state.get(p.step) ?? keyAlter(s.fifths, p.step);
          if (tiedFrom?.tie && tiedFrom.p.some(q => q.step === p.step && q.alter === p.alter)) continue;
          if (p.alter === cur) continue;
          state.set(p.step, p.alter);
          let col = 0;
          while (acc.some(a => a.col === col && Math.abs(pos[a.k]! - pos[k]!) < 6)) col++;
          acc.push({ k, a: p.alter, col });
        }
        const shift = pos.map(() => 0);
        if (up) for (let k = 1; k < pos.length; k++) { if (pos[k]! - pos[k - 1]! === 1 && !shift[k - 1]) shift[k] = HEAD - STEM; }
        else for (let k = pos.length - 2; k >= 0; k--) if (pos[k + 1]! - pos[k]! === 1 && !shift[k + 1]) shift[k] = -(HEAD - STEM);
        const cols = acc.length ? Math.max(...acc.map(a => a.col)) + 1 : 0;
        const hw = GLYPHS[ev.p.length ? headOf(ev.d) : restOf(ev.d)].w;
        const e: PEv = {
          ev, i, tick, pos, up, shift, acc, x: 0,
          left: cols * 108 + (cols ? 20 : 0) - Math.min(0, ...shift),
          right: hw + Math.max(0, ...shift) + (isDotted(ev.d) ? 65 : 0),
        };
        tick += ev.d;
        return e;
      });
      for (const g of beamGroups(evs, s.time)) {
        const all = g.flatMap(e => e.pos), far = Math.max(...all) - 4 >= 4 - Math.min(...all);
        for (const e of g) {
          e.group = g;
          const up = lineOnly || !far;
          if (up !== e.up) { e.up = up; e.shift = e.shift.map(x => -x); } // seconds flip with the stem
        }
      }
      for (const e of evs) if (!e.group && e.up && e.ev.p.length && beamsOf(e.ev.d)) e.right += 75;
      staffs.set(h, evs);
    }
    // columns shared by both staves
    const ticks = [...new Set([...staffs.values()].flatMap(v => v.map(e => e.tick)))].sort((a, b) => a - b);
    const cols = ticks.map((t, i) => {
      const es = [...staffs.values()].flatMap(v => v.filter(e => e.tick === t));
      return { t, gap: (ticks[i + 1] ?? len) - t, left: Math.max(0, ...es.map(e => e.left)), right: Math.max(...es.map(e => e.right)) };
    });
    const adv = cols.map((c, i) => Math.max(ideal(c.gap), c.right + (cols[i + 1]?.left ?? 0) + 45));
    const lead = 90 + cols[0]!.left;
    const min = lead + cols.reduce((a, c, i) => a + Math.max(ideal(c.gap) * 0.8, c.right + (cols[i + 1]?.left ?? 0) + 40), 0);
    return { staffs, cols, adv, lead, min: Math.max(min, 420) };
  });

  // ---- 2. Vertical room.
  // heads plus an estimate of where stems and beams will reach
  const posOf = (h: Hand) => bars.flatMap(b => b.staffs.get(h)!.flatMap(e => {
    if (!e.pos.length || e.ev.d >= 96) return e.pos;
    const all = e.group ? e.group.flatMap(q => q.pos) : e.pos, reach = e.group ? 6.2 : 5.4;
    return [...e.pos, e.up ? Math.max(...all) + reach : Math.min(...all) - reach];
  }));
  const ext = (h: Hand) => { const p = posOf(h); return { hi: p.length ? Math.max(...p) : 4, lo: p.length ? Math.min(...p) : 4 }; };
  const label = o.labels || o.names ? 190 : 0;
  const above = (h: Hand) => Math.max(170, (ext(h).hi - 8) * 50 + 90) + (o.fingers !== false && h === 'r' && bars.some(b => b.staffs.get(h)!.some(e => e.ev.f)) ? 90 : 0);
  const below = (h: Hand) => Math.max(170, -ext(h).lo * 50 + 90) + label;
  const staffTop: Record<Hand, number> = { r: 0, l: 0 };
  let sysH: number;
  if (lineOnly) { staffTop.r = 100; sysH = 520; }
  else if (hands.length === 2) {
    staffTop.r = above('r');
    staffTop.l = staffTop.r + 400 + Math.max(520, below('r') + above('l') + 60);
    sysH = staffTop.l + 400 + below('l');
  } else { staffTop[hands[0]!] = above(hands[0]!); sysH = staffTop[hands[0]!] + 400 + below(hands[0]!); }

  // ---- 3. Break into systems and justify.
  const brace = hands.length === 2 ? 60 : 0;
  const x0 = brace + 10, keyW = Math.abs(s.fifths) * (s.fifths > 0 ? 100 : 88);
  const headW = (first: boolean) => (lineOnly ? 40 : 60 + 275 + (keyW ? keyW + 40 : 0)) + (first && !o.noTime ? 60 + 190 : 0) + (lineOnly && first ? 0 : 20);
  const right = W - 12;
  const lines: number[][] = [];
  let line: number[] = [], room = 0;
  bars.forEach((b, i) => {
    if (!line.length || b.min > room || (o.maxBars && line.length >= o.maxBars)) { line = []; lines.push(line); room = right - x0 - headW(lines.length === 1); }
    line.push(i); room -= b.min;
  });
  // avoid a lonely last bar when the previous line can spare one
  if (lines.length > 1 && lines.at(-1)!.length === 1 && lines.at(-2)!.length > 2) lines.at(-1)!.unshift(lines.at(-2)!.pop()!);

  const out: string[] = [], notes: Engraved['notes'] = new Map(), systems: Engraved['systems'] = [];
  const track: { tick: number; x: number; sys: number }[] = [];
  const ties: { id: string; sys: number; x: number; y: number; up: boolean; hand: Hand; p: Pitch }[] = [];
  const gapY = 130;

  lines.forEach((idx, si) => {
    const top = si * (sysH + gapY), Y = (h: Hand, pos: number) => top + staffTop[h] + 400 - pos * 50;
    const first = si === 0, start = x0 + headW(first), avail = right - start;
    const nat = idx.reduce((a, i) => a + bars[i]!.lead + bars[i]!.adv.reduce((x, y) => x + y, 0), 0);
    const loose = si === lines.length - 1 && nat < avail * 0.62;
    const lineEnd = loose ? start + nat * 1.25 : right;
    const scale = (lineEnd - start) / nat;
    let g = '';

    // staves, clef, signatures
    for (const h of hands) {
      if (lineOnly) g += rect(x0, Y(h, 4) - 7, lineEnd - x0, 14, 'ln');
      else for (let k = 0; k < 5; k++) g += rect(x0, Y(h, k * 2) - 6, lineEnd - x0, 12, 'ln');
      if (!lineOnly) {
        const c = clefOf(h);
        g += `<g class="clef">${glyph(c === 'G' ? 'gClef' : 'fClef', x0 + 45, Y(h, c === 'G' ? 2 : 6))}</g>`;
        const kx = x0 + 60 + 290;
        for (let k = 0; k < Math.abs(s.fifths); k++) g += glyph(s.fifths > 0 ? 'sharp' : 'flat', kx + k * (s.fifths > 0 ? 100 : 88), Y(h, KEY_POS[c][s.fifths > 0 ? 's' : 'f'][k]!), 'ks');
      }
      if (first && !o.noTime) {
        const tx = lineOnly ? x0 + 60 : x0 + 60 + 275 + (keyW ? keyW + 40 : 0) + 30;
        s.time.forEach((n, k) => { const G = `t${n}` as GlyphName; g += glyph(G, tx + (180 - GLYPHS[G].w) / 2, Y(h, k ? 2 : 6), 'ts'); });
      }
    }
    if (hands.length === 2) {
      const a = Y('r', 8), b = Y('l', 0), m = (a + b) / 2, h = (b - a) / 2;
      g += rect(x0 - 6, a, 14, b - a);
      g += `<path d="M${f(x0 - 18)} ${f(a)}C${f(x0 - 75)} ${f(a + h * 0.35)} ${f(x0 - 5)} ${f(m - h * 0.35)} ${f(x0 - 62)} ${f(m)}C${f(x0 - 5)} ${f(m + h * 0.35)} ${f(x0 - 75)} ${f(b - h * 0.35)} ${f(x0 - 18)} ${f(b)}C${f(x0 - 48)} ${f(b - h * 0.35)} ${f(x0 + 18)} ${f(m + h * 0.3)} ${f(x0 - 62)} ${f(m)}C${f(x0 + 18)} ${f(m - h * 0.3)} ${f(x0 - 48)} ${f(a + h * 0.35)} ${f(x0 - 18)} ${f(a)}Z"/>`;
    }

    let x = start;
    for (const mi of idx) {
      const b = bars[mi]!, bx = x;
      let cx = x + b.lead * Math.min(scale, 1.3) + (b.lead * scale - b.lead * Math.min(scale, 1.3)) / 2;
      const colX = new Map<number, number>();
      const flex = bx + (b.lead + b.adv.reduce((p, q) => p + q, 0)) * scale;
      const inner = (flex - cx) / b.adv.reduce((p, q) => p + q, 0);
      b.cols.forEach((c, i) => { colX.set(c.t, cx); track.push({ tick: mi * len + c.t, x: cx + HEAD / 2, sys: si }); cx += b.adv[i]! * inner; });
      x = flex;
      let mg = '';

      for (const h of hands) {
        const evs = b.staffs.get(h)!;
        for (const e of evs) {
          e.x = colX.get(e.tick)!;
          const id = (k: number) => noteId(h, mi, e.i, k);
          if (!e.ev.p.length) {
            if (o.noTime) continue;
            const whole = e.ev.d === len, G = whole ? 'rW' : restOf(e.ev.d);
            const rx = whole ? (bx + flex) / 2 - 56 : e.x, y = lineOnly ? Y(h, 4) : Y(h, G === 'rW' ? 6 : 4);
            mg += `<g class="rest">${glyph(G, rx, y)}${!whole && isDotted(e.ev.d) ? glyph('dot', rx + GLYPHS[G].w + 28, Y(h, 5)) : ''}</g>`;
            continue;
          }
          const G = headOf(e.ev.d), hw = GLYPHS[G].w, ys = e.pos.map(p => Y(h, p));
          let eg = '';
          if (!lineOnly) {
            const hx = e.x + Math.min(0, ...e.shift) - 38, hw2 = hw + Math.max(...e.shift, 0) - Math.min(0, ...e.shift) + 76;
            for (let p = -2; p >= Math.min(...e.pos); p -= 2) eg += rect(hx, Y(h, p) - 8, hw2, 16, 'lg');
            for (let p = 10; p <= Math.max(...e.pos); p += 2) eg += rect(hx, Y(h, p) - 8, hw2, 16, 'lg');
          }
          e.ev.p.forEach((p, k) => {
            const nx = e.x + e.shift[k]!, a = e.acc.find(q => q.k === k);
            let ng = glyph(G, nx, ys[k]!);
            if (a) { const A = accGlyph(a.a); ng += glyph(A, e.x + Math.min(0, ...e.shift) - 22 - a.col * 108 - GLYPHS[A].w, ys[k]!, 'acc'); }
            if (isDotted(e.ev.d)) ng += glyph('dot', e.x + hw + Math.max(0, ...e.shift) + 28, ys[k]! - (e.pos[k]! % 2 === 0 ? 50 : 0));
            eg += `<g class="n" data-id="${id(k)}">${ng}</g>`;
            notes.set(id(k), { x: (nx + hw / 2) * U, y: ys[k]! * U, sys: si });
            // ties: close one that arrives here, open one that leaves
            const ti = ties.findIndex(t => t.hand === h && t.p.step === p.step && t.p.alter === p.alter);
            if (ti >= 0) {
              const t = ties.splice(ti, 1)[0]!;
              if (t.sys === si) mg += tie(t.x, nx - 12, ys[k]!, t.up);
              else mg += tie(start - 40, nx - 12, ys[k]!, t.up);
            }
            if (e.ev.tie) ties.push({ id: id(k), sys: si, x: nx + hw + 12, y: ys[k]!, up: e.up, hand: h, p });
          });
          if (e.ev.f && o.fingers !== false) {
            const fy = h === 'r' ? Math.min(Y(h, 8), Math.min(...ys) - (e.up ? 350 : 60)) - 50 : Math.max(Y(h, 0), Math.max(...ys) + (e.up ? 60 : 350)) + 150;
            eg += `<text class="fg" x="${f(e.x + hw / 2)}" y="${f(fy)}">${e.ev.f}</text>`;
          }
          if (label) {
            const txt = e.ev.p.map(p => (o.names ? o.names(p) : pitchName(p, o.labels!))).join(' ');
            eg += `<text class="lb" x="${f(e.x + hw / 2)}" y="${f(top + staffTop[h] + 400 + below(h) - 35)}">${txt}</text>`;
          }
          if (!e.group && e.ev.d < 96) {
            const near = e.up ? Math.min(...ys) : Math.max(...ys), far = e.up ? Math.max(...ys) : Math.min(...ys);
            const mid = Y(h, 4), tip = lineOnly ? near - 330 : e.up ? Math.min(near - 340, mid) : Math.max(near + 340, mid);
            const sx = e.up ? e.x + HEAD - STEM : e.x;
            eg += rect(sx, Math.min(tip, far + (e.up ? -17 : 17)), STEM, Math.abs(tip - far - (e.up ? -17 : 17)), 'st');
            const nb = beamsOf(e.ev.d);
            if (nb) eg += glyph(nb === 2 ? (e.up ? 'f16u' : 'f16d') : e.up ? 'f8u' : 'f8d', sx, tip);
          }
          mg += `<g class="ev">${eg}</g>`;
        }
        // beams
        const seen = new Set<PEv[]>();
        for (const e of evs) {
          const gr = e.group;
          if (!gr || seen.has(gr)) continue;
          seen.add(gr);
          const up = gr[0]!.up, sg = up ? -1 : 1, two = gr.some(q => beamsOf(q.ev.d) === 2);
          const sx = (q: PEv) => (up ? q.x + HEAD - STEM : q.x);
          const near = (q: PEv) => (up ? Y(h, Math.max(...q.pos)) : Y(h, Math.min(...q.pos)));
          const far = (q: PEv) => (up ? Y(h, Math.min(...q.pos)) : Y(h, Math.max(...q.pos)));
          const A = gr[0]!, Z = gr.at(-1)!, span = sx(Z) - sx(A);
          const rise = Math.max(-90, Math.min(90, (near(Z) - near(A)) * 0.45)), k = span ? rise / span : 0;
          const need = two ? 330 : 300;
          let base = up ? Infinity : -Infinity;
          for (const q of gr) { const v = near(q) + sg * need - k * (sx(q) - sx(A)); base = up ? Math.min(base, v) : Math.max(base, v); }
          if (!lineOnly) { const mid = Y(h, 4), atMid = (base + base + rise) / 2; if (up ? atMid > mid : atMid < mid) base += mid - atMid; }
          const by = (px: number) => base + k * (px - sx(A));
          let bg = '';
          for (const q of gr) { const a = by(sx(q)), z = far(q) + (up ? -17 : 17); bg += rect(sx(q), Math.min(a, z), STEM, Math.abs(z - a), 'st'); }
          const bar = (xa: number, xb: number, lvl: number) => {
            const off = -sg * lvl * 75, t = -sg * 50;
            return `<path d="M${f(xa)} ${f(by(xa) + off)}L${f(xb)} ${f(by(xb) + off)}L${f(xb)} ${f(by(xb) + off + t)}L${f(xa)} ${f(by(xa) + off + t)}Z"/>`;
          };
          bg += bar(sx(A), sx(Z) + STEM, 0);
          for (let i = 0; i < gr.length; i++) {
            if (beamsOf(gr[i]!.ev.d) < 2) continue;
            let j = i;
            while (j + 1 < gr.length && beamsOf(gr[j + 1]!.ev.d) === 2) j++;
            if (j > i) bg += bar(sx(gr[i]!), sx(gr[j]!) + STEM, 1);
            else bg += i ? bar(sx(gr[i]!) - 95, sx(gr[i]!) + STEM, 1) : bar(sx(gr[i]!), sx(gr[i]!) + STEM + 95, 1);
            i = j;
          }
          if (gr.every(q => q.ev.tri)) bg += `<text class="tr" x="${f((sx(A) + sx(Z)) / 2)}" y="${f(by((sx(A) + sx(Z)) / 2) + (up ? -45 : 130))}">3</text>`;
          mg += `<g class="bm">${bg}</g>`;
        }
        for (let t = ties.length - 1; t >= 0; t--) if (ties[t]!.hand === h && mi === idx.at(-1) && ties[t]!.sys === si) mg += tie(ties[t]!.x, flex + 10, ties[t]!.y, ties[t]!.up);
      }
      g += `<g class="bar" data-m="${mi}">${mg}</g>`;
      if (!o.noTime) {
        const yT = lineOnly ? Y('r', 6) : Y(hands[0]!, 8), yB = lineOnly ? Y('r', 2) : Y(hands.at(-1)!, 0);
        if (mi === s.m.length - 1) g += rect(flex - 90, yT, 14, yB - yT) + rect(flex - 50, yT, 50, yB - yT);
        else g += rect(flex - 14, yT, 14, yB - yT);
      }
    }
    track.push({ tick: (idx.at(-1)! + 1) * len, x, sys: si });
    systems.push({ top: top * U, bottom: (top + sysH) * U, x0: x0 * U, x1: lineEnd * U, from: idx[0]! * len, to: (idx.at(-1)! + 1) * len });
    out.push(`<g class="sys" data-sys="${si}">${g}</g>`);
  });

  const H = lines.length * (sysH + gapY) - gapY;
  const at = (tick: number) => {
    const sys = Math.max(0, systems.findIndex(q => tick < q.to)), last = tick >= systems.at(-1)!.to;
    const pts = track.filter(p => p.sys === (last ? systems.length - 1 : sys));
    let i = 0;
    while (i + 1 < pts.length && pts[i + 1]!.tick <= tick) i++;
    const a = pts[i]!, b = pts[i + 1], k = b && b.tick > a.tick ? Math.max(0, tick - a.tick) / (b.tick - a.tick) : 0;
    return { sys: a.sys, x: (a.x + (b ? (b.x - a.x) * k : 0)) * U };
  };
  // a short exercise does not fill the line: report the width that was actually drawn
  const inkW = Math.min(o.width, Math.max(...systems.map(q => q.x1)) + 10);
  const svg = `<svg class="score" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(inkW / U)} ${f(H)}" width="${f(inkW)}" height="${f(H * U)}" fill="currentColor" direction="ltr">${out.join('')}</svg>`;
  return { svg, w: inkW, h: H * U, scale: U, notes, systems, at };
}

function tie(x1: number, x2: number, y: number, stemUp: boolean) {
  const s = stemUp ? 1 : -1, y0 = y + s * 62, d = Math.min(90, 30 + (x2 - x1) * 0.08), m = (x1 + x2) / 2;
  return `<path class="tie" d="M${f(x1)} ${f(y0)}Q${f(m)} ${f(y0 + s * d * 2)} ${f(x2)} ${f(y0)}Q${f(m)} ${f(y0 + s * (d * 2 - 28))} ${f(x1)} ${f(y0)}Z"/>`;
}
