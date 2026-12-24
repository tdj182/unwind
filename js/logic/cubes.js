// Cube Away: every block can leave only along its arrow. Built by taking the
// shape apart: each block gets a direction that was open when it came off, and
// taking blocks away never closes a path, so no level can get stuck.
import { makeRng } from '../core/rng.js';

export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => x + ',' + y + ',' + z;

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const HOUSE = ['...#...', '..###..', '.#####.', '#######', '.#####.', '.##.##.', '.##.##.'];
const MUG = ['######..', '########', '######.#', '######.#', '########', '######..'];
const CAT = ['#...#', '##.##', '#####', '#####', '.###.'];

const extrude = (rows, deep) => {
  const out = [];
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '#') for (let z = 0; z < deep; z++) out.push([i, rows.length - 1 - j, z]);
  }));
  return out;
};
const box = (a, b, c, keep = () => true) => {
  const out = [];
  for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) if (keep(x, y, z)) out.push([x, y, z]);
  return out;
};

export const SHAPES = [
  () => box(2, 2, 2),
  () => box(3, 3, 2),
  () => box(3, 3, 3),
  () => box(4, 4, 4, (x, y, z) => Math.hypot(x - 1.5, y - 1.5, z - 1.5) < 2.3),
  () => extrude(CAT, 2),
  () => box(4, 4, 3),
  () => extrude(HEART, 2),
  () => box(5, 5, 5, (x, y, z) => Math.max(Math.abs(x - 2), Math.abs(z - 2)) <= 2 - Math.floor(y / 2)),
  () => box(5, 5, 5, (x, y, z) => [x, y, z].filter(v => v === 2).length >= 2 || (x > 0 && x < 4 && y > 0 && y < 4 && z > 0 && z < 4)),
  () => box(4, 4, 4),
  () => extrude(HOUSE, 3),
  () => box(6, 3, 6, (x, y, z) => { const d = Math.hypot(x - 2.5, z - 2.5); return d > 1.2 && d < 3.3; }),
  () => box(5, 5, 5, (x, y, z) => Math.hypot(x - 2, y - 2, z - 2) < 2.6),
  () => box(5, 6, 5, (x, y, z) => x + z >= y - 1),
  () => extrude(MUG, 4),
  () => box(5, 5, 5),
  () => box(6, 6, 6, (x, y, z) => Math.hypot(x - 2.5, y - 2.5, z - 2.5) < 3.2),
];

export function clearPath(filled, [x, y, z], d, size) {
  const [dx, dy, dz] = DIRS[d];
  for (let k = 1; k <= size; k++) if (filled.has(key(x + dx * k, y + dy * k, z + dz * k))) return k - 1;
  return -1; // open all the way
}

export function makeLevel(n) {
  const r = makeRng('cubes:' + n);
  const cells = n <= SHAPES.length ? SHAPES[n - 1]() : SHAPES[6 + r.int(0, SHAPES.length - 7)]();
  const size = 12;
  const left = new Map(cells.map((c, i) => [key(...c), i]));
  const whole = new Set(left.keys());
  const dirs = new Array(cells.length).fill(-1);
  const order = [];
  while (left.size) {
    const open = [];
    for (const [k, i] of left) {
      for (let d = 0; d < 6; d++) {
        if (clearPath(left, cells[i], d, size) !== -1) continue;
        // how many blocks were in the way at the very start
        const [x, y, z] = cells[i];
        let deep = 0;
        for (let q = 1; q <= size; q++) if (whole.has(key(x + DIRS[d][0] * q, y + DIRS[d][1] * q, z + DIRS[d][2] * q))) deep++;
        open.push({ k, i, d, w: 1 + deep * 5 });
      }
    }
    let roll = r() * open.reduce((t, o) => t + o.w, 0);
    let got = open[0];
    for (const o of open) { roll -= o.w; if (roll <= 0) { got = o; break; } }
    dirs[got.i] = got.d;
    order.push(got.i);
    left.delete(got.k);
  }
  return { cells, dirs, order, palette: r.int(0, 5) };
}

export { key as cellKey };
