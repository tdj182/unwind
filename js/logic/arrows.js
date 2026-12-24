// Arrow Out: bent arrows lie tangled on a grid, and each slides out head first
// if nothing is ahead of it. Laid down last to first: a new arrow's way out is
// clear of everything already there, so the reverse order always works, and
// removing an arrow never blocks another.
import { makeRng } from '../core/rng.js';

export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const MASKS = {
  heart: (u, v) => { const x = u * 2.4 - 1.2; const y = 1.15 - v * 2.35; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0.02; },
  circle: (u, v) => Math.hypot(u - 0.5, v - 0.5) <= 0.51,
  diamond: (u, v) => Math.abs(u - 0.5) + Math.abs(v - 0.5) <= 0.56,
  cat: (u, v) => Math.hypot(u - 0.5, (v - 0.6) * 1.15) <= 0.47 || (v < 0.5 && v > Math.abs(Math.abs(u - 0.5) - 0.36) * 2.2),
};

export function makeLevel(n) {
  const r = makeRng('arrows:' + n);
  const w = Math.min(6 + Math.floor(n * 0.7), 15);
  let h = Math.min(7 + Math.floor(n * 0.9), 19);
  let mask = null;
  if (n >= 5 && n % 3 === 2) { mask = Object.keys(MASKS)[Math.floor(n / 3) % 4]; h = Math.round(w * 1.1); }
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (!mask || MASKS[mask]((x + 0.5) / w, (y + 0.5) / h));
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
  return { w, h, arrows, order: arrows.map((_, i) => arrows.length - 1 - i) };
}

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
