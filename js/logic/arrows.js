// Arrow Out: bent arrows lie tangled on a grid, and each slides out head first
// if nothing is ahead of it. Laid down last to first: a new arrow's way out is
// clear of everything already there, so the reverse order always works, and
// removing an arrow never blocks another.
import { makeRng } from '../core/rng.js';

export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const inPoly = (pts, x, y) => { let hit = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i]; const [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; } return hit; };
const oval = (u, v, x, y, rx, ry) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1;
const STAR = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 0.3 : 0.57; return [0.5 + Math.cos(a) * r, 0.54 + Math.sin(a) * r]; });

// Pages cut to a shape. in(u, v) over a 0 to 1 square, felt: its color.
export const MASKS = {
  heart: { felt: '#e2607a', in: (u, v) => { const x = u * 2.34 - 1.17; const y = 1.27 - v * 2.32; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0; } },
  cat: { felt: '#e9a15c', in: (u, v) => oval(u, v, 0.5, 0.6, 0.48, 0.4) || inPoly([[0.03, 0.5], [0.09, 0.01], [0.46, 0.26]], 0.5 - Math.abs(u - 0.5), v) },
  flower: { felt: '#ee8fb0', in: (u, v) => Math.hypot(u - 0.5, v - 0.5) < 0.3 || [0, 1, 2, 3, 4, 5].some(i => Math.hypot(u - 0.5 - Math.cos(i * 1.0472) * 0.29, v - 0.5 - Math.sin(i * 1.0472) * 0.29) < 0.21) },
  star: { felt: '#f3c64e', in: (u, v) => inPoly(STAR, u, v) },
  house: { felt: '#d98a6a', in: (u, v) => inPoly([[0.5, 0], [1, 0.42], [0.9, 0.42], [0.9, 1], [0.1, 1], [0.1, 0.42], [0, 0.42]], u, v) || (u > 0.7 && u < 0.86 && v > 0.04 && v < 0.4) },
  fish: { felt: '#5fb7b4', in: (u, v) => oval(u, v, 0.4, 0.5, 0.4, 0.36) || inPoly([[0.62, 0.5], [1, 0.12], [0.93, 0.5], [1, 0.88]], u, v) || inPoly([[0.25, 0.25], [0.5, 0], [0.62, 0.3]], u, v) },
  moon: { felt: '#8f9fe0', in: (u, v) => Math.hypot(u - 0.5, v - 0.5) <= 0.5 && Math.hypot(u - 0.86, v - 0.38) > 0.32 },
  butterfly: { felt: '#c58ae0', in: (u, v) => { const q = Math.abs(u - 0.5); const t = v - 0.3 + (q - 0.27) * 0.5; return ((q - 0.26) / 0.25) ** 2 + (t / 0.25) ** 2 <= 1 || ((q - 0.21) / 0.2) ** 2 + ((v - 0.73 - (q - 0.21) * 0.4) / 0.23) ** 2 <= 1 || oval(u, v, 0.5, 0.52, 0.09, 0.36); } },
  tree: { felt: '#6fae74', in: (u, v) => { const q = Math.abs(u - 0.5); return (v < 0.4 && q < v * 0.85 + 0.05) || (v >= 0.3 && v < 0.64 && q < (v - 0.3) * 0.75 + 0.18) || (v >= 0.55 && v < 0.86 && q < (v - 0.55) * 0.7 + 0.28) || (v >= 0.8 && q < 0.13); } },
  bunny: { felt: '#bda694', in: (u, v) => { const q = Math.abs(u - 0.5); return oval(u, v, 0.5, 0.69, 0.42, 0.31) || oval(q, v, 0.2, 0.25, 0.13, 0.27); } },
  circle: { felt: '#f0b64b', in: (u, v) => Math.hypot(u - 0.5, v - 0.5) <= 0.51 },
  mug: { felt: '#7fb8d8', in: (u, v) => (u > 0.02 && u < 0.74 && v > 0.1 && v < 0.96) || (Math.hypot((u - 0.72) * 1.05, v - 0.48) < 0.28 && Math.hypot((u - 0.72) * 1.05, v - 0.48) > 0.1) },
};
export const SHAPES = Object.keys(MASKS);

// a few versions of each page, and the fullest one is kept
export function makeLevel(n) {
  let best = null;
  for (let k = 0; k < 6; k++) { const lv = build(n, k); if (!best || lv.filled > best.filled) best = lv; }
  return best;
}

function build(n, version) {
  const r = makeRng('arrows:' + n + ':' + version);
  const w = Math.min(6 + Math.floor(n * 0.7), 15);
  let h = Math.min(7 + Math.floor(n * 0.9), 19);
  let mask = null;
  if (n >= 4 && n % 2 === 0) { mask = SHAPES[(n / 2 - 2) % SHAPES.length]; h = Math.round(w * 1.1); }
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (!mask || MASKS[mask].in((x + 0.5) / w, (y + 0.5) / h));
  const grid = new Int16Array(w * h).fill(-1);
  const longest = Math.min(4 + Math.floor(n / 2), 14);
  const arrows = [];

  const rayClear = (x, y, d, own) => {
    const [dx, dy] = DIRS[d];
    let len = 0;
    for (let a = x + dx, b = y + dy; a >= 0 && b >= 0 && a < w && b < h; a += dx, b += dy) {
      if (grid[b * w + a] !== -1 || own?.has(b * w + a)) return -1;
      len++;
    }
    return len;
  };

  for (;;) {
    const heads = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!inside(x, y) || grid[y * w + x] !== -1) continue;
      for (let d = 0; d < 4; d++) {
        const bx = x - DIRS[d][0];
        const by = y - DIRS[d][1];
        if (!inside(bx, by) || grid[by * w + bx] !== -1) continue;
        const len = rayClear(x, y, d);
        if (len >= 0) heads.push({ x, y, d, len });
      }
    }
    if (!heads.length) break;
    // start deep inside, so later ones lie across the way out
    heads.sort((a, b) => b.len - a.len);
    const { x, y, d } = heads[Math.floor(r() ** 2 * Math.min(heads.length, 24))];
    const ray = new Set();
    for (let a = x + DIRS[d][0], b = y + DIRS[d][1]; a >= 0 && b >= 0 && a < w && b < h; a += DIRS[d][0], b += DIRS[d][1]) ray.add(b * w + a);
    const body = [[x, y], [x - DIRS[d][0], y - DIRS[d][1]]];
    const own = new Set(body.map(([a, b]) => b * w + a));
    const goal = r.int(2, longest);
    let heading = (d + 2) % 4;
    while (body.length < goal) {
      const [cx, cy] = body[body.length - 1];
      const opts = [];
      for (let q = 0; q < 4; q++) {
        const nx = cx + DIRS[q][0];
        const ny = cy + DIRS[q][1];
        const k = ny * w + nx;
        if (!inside(nx, ny) || grid[k] !== -1 || own.has(k) || ray.has(k)) continue;
        opts.push(q, ...(q === heading ? [q, q] : []));
      }
      if (!opts.length) break;
      heading = r.pick(opts);
      const cell = [cx + DIRS[heading][0], cy + DIRS[heading][1]];
      body.push(cell);
      own.add(cell[1] * w + cell[0]);
    }
    const id = arrows.length;
    for (const [a, b] of body) grid[b * w + a] = id;
    arrows.push({ cells: body.reverse(), dir: d, tint: r.int(0, 5) }); // tail to head
  }

  // Fill single leftover cells by letting a neighbour's tail reach into them.
  for (let pass = 0; pass < 3; pass++) {
    arrows.forEach((a, id) => {
      const [tx, ty] = a.cells[0];
      const [hx, hy] = a.cells[a.cells.length - 1];
      for (const q of r.shuffle([0, 1, 2, 3])) {
        const nx = tx + DIRS[q][0];
        const ny = ty + DIRS[q][1];
        if (!inside(nx, ny) || grid[ny * w + nx] !== -1) continue;
        const ahead = DIRS[a.dir][0] ? ny === hy && (nx - hx) * DIRS[a.dir][0] > 0 : nx === hx && (ny - hy) * DIRS[a.dir][1] > 0;
        if (ahead) continue;
        // later arrows leave first, so only their own way out matters to them
        const late = arrows.some((b, j) => {
          if (j <= id) return false;
          const [bx, by] = b.cells[b.cells.length - 1];
          return DIRS[b.dir][0] ? ny === by && (nx - bx) * DIRS[b.dir][0] > 0 : nx === bx && (ny - by) * DIRS[b.dir][1] > 0;
        });
        if (late) continue;
        a.cells.unshift([nx, ny]);
        grid[ny * w + nx] = id;
        break;
      }
    });
  }
  const order = arrows.map((_, i) => arrows.length - 1 - i);
  // From level 7 some are pinned until so many others have left: never more
  // than have gone before it in the order above, so there is always a way.
  if (n >= 7) {
    const want = Math.min(1 + Math.floor((n - 7) / 5), 5);
    const late = r.shuffle(order.map((id, at) => ({ id, at })).filter(q => q.at >= 5 && arrows[q.id].cells.length > 2)).slice(0, want);
    for (const { id, at } of late) arrows[id].pin = r.int(4, Math.min(at, 6 + n));
  }
  return { w, h, arrows, order, mask, filled: arrows.reduce((t, a) => t + a.cells.length, 0) };
}

// how many must still leave before this one comes unpinned
export const pinned = (level, gone, id) => Math.max(0, (level.arrows[id].pin || 0) - gone.size);

// How far an arrow can slide: -1 all the way out, else the free cells ahead.
export function room(level, gone, id) {
  const grid = new Map();
  level.arrows.forEach((a, i) => { if (!gone.has(i) && i !== id) for (const [x, y] of a.cells) grid.set(y * 100 + x, i); });
  const a = level.arrows[id];
  let [x, y] = a.cells[a.cells.length - 1];
  const [dx, dy] = DIRS[a.dir];
  for (let k = 0; ; k++) {
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= level.w || y >= level.h) return { free: -1 };
    if (grid.has(y * 100 + x)) return { free: k, by: grid.get(y * 100 + x) };
  }
}
