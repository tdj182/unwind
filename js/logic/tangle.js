// Untangle: pins joined by cords. Made flat, with no two cords crossing, then
// the pins are moved about. The board is 100 by 100.
import { makeRng } from '../core/rng.js';

const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
// do two cords cross (or lie on each other)? cords that share a pin only do if they overlap
export function crosses(pins, [a, b], [c, d]) {
  if (a === c || a === d || b === c || b === d) {
    const s = a === c || a === d ? a : b;
    const p = pins[s];
    const q = pins[a === s ? b : a];
    const r = pins[c === s ? d : c];
    const u = { x: q.x - p.x, y: q.y - p.y };
    const v = { x: r.x - p.x, y: r.y - p.y };
    const cross = u.x * v.y - u.y * v.x;
    return u.x * v.x + u.y * v.y > 0 && Math.abs(cross) < 0.02 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  }
  const [A, B, C, D] = [pins[a], pins[b], pins[c], pins[d]];
  const s1 = side(A, B, C);
  const s2 = side(A, B, D);
  const s3 = side(C, D, A);
  const s4 = side(C, D, B);
  return s1 * s2 <= 0 && s3 * s4 <= 0 && !(s1 === 0 && s2 === 0 && s3 === 0 && s4 === 0 && (Math.max(A.x, B.x) < Math.min(C.x, D.x) || Math.max(C.x, D.x) < Math.min(A.x, B.x)));
}
// for every cord, how many it crosses
export function tangles(pins, cords) {
  const n = cords.map(() => 0);
  for (let i = 0; i < cords.length; i++) for (let j = i + 1; j < cords.length; j++) if (crosses(pins, cords[i], cords[j])) { n[i]++; n[j]++; }
  return n;
}
export const total = (pins, cords) => tangles(pins, cords).reduce((t, v) => t + v, 0) / 2;

const near = (p, a, b) => { // distance from p to the line a b
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
};

export function makeLevel(n) {
  const pinsN = Math.min(5 + Math.round(n * 0.85), 26);
  for (let k = 0; ; k++) {
    const r = makeRng(`tangle:${n}:${k}`);
    // pins spread out, then joined to near ones while nothing crosses
    const gap = 78 / Math.sqrt(pinsN);
    const home = [];
    for (let t = 0; t < 4000 && home.length < pinsN; t++) { const p = { x: r.range(7, 93), y: r.range(7, 93) }; if (home.every(q => Math.hypot(q.x - p.x, q.y - p.y) > gap)) home.push(p); }
    if (home.length < pinsN) continue;
    const all = [];
    for (let i = 0; i < pinsN; i++) for (let j = i + 1; j < pinsN; j++) all.push([i, j, Math.hypot(home[i].x - home[j].x, home[i].y - home[j].y) * r.range(0.8, 1.25)]);
    all.sort((a, b) => a[2] - b[2]);
    const cords = [];
    const deg = home.map(() => 0);
    const most = Math.round(pinsN * Math.min(1.1 + n * 0.035, 1.75));
    const root = home.map((_, i) => i);
    const find = i => (root[i] === i ? i : (root[i] = find(root[i])));
    const fits = ([i, j]) => cords.every(c => !crosses(home, [i, j], c)) && home.every((p, q) => q === i || q === j || near(p, home[i], home[j]) > 5);
    for (const e of all) { if (find(e[0]) === find(e[1]) || !fits(e)) continue; cords.push([e[0], e[1]]); deg[e[0]]++; deg[e[1]]++; root[find(e[0])] = find(e[1]); }
    if (cords.length < pinsN - 1) continue;
    for (const e of all) { if (cords.length >= most) break; if (deg[e[0]] > 4 || deg[e[1]] > 4 || cords.some(c => c[0] === e[0] && c[1] === e[1]) || !fits(e)) continue; cords.push([e[0], e[1]]); deg[e[0]]++; deg[e[1]]++; }
    // no loose ends, so nothing is solved for free
    for (const e of all) { if (deg[e[0]] > 1 && deg[e[1]] > 1) continue; if (cords.some(c => c[0] === e[0] && c[1] === e[1]) || !fits(e)) continue; cords.push([e[0], e[1]]); deg[e[0]]++; deg[e[1]]++; }
    // some pins are nailed down where they belong
    const nailed = n >= 7 ? r.sample(home.map((_, i) => i), Math.min(1 + Math.floor((n - 5) / 5), 5)) : [];
    const loose = home.map((_, i) => i).filter(i => !nailed.includes(i));
    // round a ring, so it looks properly tangled and no pins sit on each other
    const need = Math.min(3 + n * 1.6, 60);
    let best = null;
    for (let t = 0; t < 30; t++) {
      const spots = [];
      for (let q = 0; q < 3000 && spots.length < loose.length; q++) { const a = r() * 6.283; const d = r.range(0.72, 1); const p = { x: 50 + Math.cos(a) * 44 * d, y: 50 + Math.sin(a) * 44 * d }; const g = q < 1500 ? 11 : 7; if ([...spots, ...nailed.map(i => home[i])].every(z => Math.hypot(z.x - p.x, z.y - p.y) > g)) spots.push(p); }
      while (spots.length < loose.length) spots.push({ x: r.range(8, 92), y: r.range(8, 92) });
      const pins = home.map(p => ({ ...p }));
      r.shuffle(loose).forEach((i, q) => { pins[i] = spots[q]; });
      const c = total(pins, cords);
      if (!best || c > best.c) best = { c, pins };
      if (c >= need) break;
    }
    if (best.c < Math.min(2, n)) continue;
    return { home, pins: best.pins, cords, nailed };
  }
}

// One pin to move and where to: the pin whose home undoes the most, given where
// the others are now. Moving every pin home always solves it.
export function hint({ home, cords, nailed }, pins) {
  const now = total(pins, cords);
  if (!now) return null;
  let best = null;
  for (let i = 0; i < pins.length; i++) {
    if (nailed.includes(i) || Math.hypot(pins[i].x - home[i].x, pins[i].y - home[i].y) < 1.5) continue;
    const was = pins[i];
    pins[i] = home[i];
    const c = total(pins, cords);
    pins[i] = was;
    if (!best || c < best.c) best = { i, to: home[i], c };
  }
  return best;
}
