// Cube Away: every block can leave only along its arrow. Built by taking the
// shape apart: each block gets a direction that was open when it came off, and
// taking blocks away never closes a path, so no level can get stuck.
import { makeRng } from '../core/rng.js';

export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => x + ',' + y + ',' + z;

// Rows of letters, top first. Each letter is a color and says how deep it goes:
// a number of blocks, 'mid' for one in the middle, 'face' for only front and back.
const extrude = (rows, deep, inks, depth = {}) => {
  const out = [];
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    for (let z = 0; z < deep; z++) {
      const d = depth[ch];
      if (d === 'mid' && z !== Math.floor(deep / 2)) continue;
      const inside = Array.isArray(d) && z > 0 && z < deep - 1; // [what it is behind its face]
      out.push([i, rows.length - 1 - j, z, inks[inside ? d[0] : ch]]);
    }
  }));
  return out;
};
const box = (a, b, c, keep = () => true) => {
  const out = [];
  for (let x = 0; x < a; x++) for (let y = 0; y < b; y++) for (let z = 0; z < c; z++) { const k = keep(x, y, z); if (k) out.push(k === true ? [x, y, z] : [x, y, z, k]); }
  return out;
};
const disc = (x, z, m, r) => Math.hypot(x - m, z - m) < r;

const R = '#f0566b';
const P = '#ff9ab8';
const Y = '#ffcf4f';
const W = '#fff3dc';
const G = '#5dbb7d';
const D = '#3f8f5f';
const B = '#5aa9ea';
const N = '#b57a4a';
const O = '#ff9a55';
const V = '#a98bf0';
const K = '#4a4066';

// hollow: room left in the middle for something to find
const hollow = (list, from, to) => list.filter(([x, y, z]) => ![x, y, z].every((v, i) => v >= from[i] && v <= to[i]));

export const SHAPES = [
  { name: 'little cube', cells: () => box(2, 2, 2) },
  { name: 'heart', cells: () => extrude(['.R.R.', 'RRPRR', '.RRR.', '..R..'], 2, { R, P }) },
  { name: 'cube', cells: () => box(3, 3, 3) },
  { name: 'mushroom', cells: () => box(5, 5, 5, (x, y, z) => (y < 2 ? disc(x, z, 2, 1.2) && W : y < 4 ? disc(x, z, 2, 2.5) && ((x + z * 2 + y * 3) % 7 === 0 ? W : R) : disc(x, z, 2, 1.5) && (x === 2 && z === 2 ? W : R))) },
  { name: 'cat', cells: () => extrude(['O...O', 'OO.OO', 'OKOKO', 'OOPOO', '.WWW.'], 2, { O, K, P, W }) },
  { name: 'present', find: [2, 1.5, 2], cells: () => [...hollow(box(5, 4, 5, (x, y, z) => (x === 2 || z === 2 ? Y : B)), [1, 1, 1], [3, 2, 3]), [1, 4, 2, Y], [2, 4, 2, Y], [3, 4, 2, Y]] },
  { name: 'fir tree', cells: () => box(5, 7, 5, (x, y, z) => { const m = Math.abs(x - 2) + Math.abs(z - 2); return y === 0 ? m === 0 && N : y === 1 ? m < 4 && ((x * 3 + z) % 5 === 0 ? R : G) : y === 2 ? m < 3 && G : y === 3 ? m < 3 && ((x + z * 3) % 5 === 1 ? Y : D) : y === 4 ? m < 2 && G : y === 5 ? m < 1 && D : m < 1 && Y; }) },
  { name: 'big cube', find: [1.5, 1.5, 1.5], cells: () => hollow(box(4, 4, 4), [1, 1, 1], [2, 2, 2]) },
  { name: 'duck', cells: () => extrude(['....YYY..', '....YKY..', '....YYYOO', 'Y...YYY..', 'YYYYYYYY.', 'YWWWYYYY.', '.YWYYYY..'], 2, { Y, K, O, W }) },
  { name: 'cake', cells: () => box(5, 5, 5, (x, y, z) => (y === 4 ? (x === 2 && z === 2) && R : y === 3 ? disc(x, z, 2, 1.5) && P : disc(x, z, 2, 2.5) && [N, W, P][y])) },
  { name: 'house', cells: () => extrude(['...R...', '..RRR..', '.RRRRR.', 'RRRRRRR', '.WBWBW.', '.WWNWW.', '.WWNWW.'], 3, { R, W, B, N }, { B: ['W'], N: ['W'] }) },
  { name: 'sailboat', cells: () => extrude(['...W....', '...WW...', '...PPP..', '...WWWW.', '...N....', 'NNNNNNNN', '.BBBBBB.'], 3, { W, P, N, B }, { W: 'mid', P: 'mid' }).filter(([x, y, z]) => !(x === 3 && y === 2 && z !== 1)) },
  { name: 'ring', cells: () => box(6, 3, 6, (x, y, z) => { const d = Math.hypot(x - 2.5, z - 2.5); return d > 1.2 && d < 3.3 && (y === 2 ? ((x * 2 + z * 3) % 5 === 0 ? B : (x + z * 2) % 5 === 1 ? Y : P) : N); }) },
  { name: 'rocket', cells: () => box(5, 8, 5, (x, y, z) => { const m = Math.abs(x - 2) + Math.abs(z - 2); const q = Math.max(Math.abs(x - 2), Math.abs(z - 2)); return y === 0 ? m === 0 && O : y === 1 ? (x === 2 || z === 2 ? R : q < 2 && W) : y < 6 ? q < 2 && (y === 4 && m === 1 ? B : W) : y === 6 ? m < 2 && R : m === 0 && R; }) },
  { name: 'ball', find: [2, 2, 2], cells: () => hollow(box(5, 5, 5, (x, y, z) => Math.hypot(x - 2, y - 2, z - 2) < 2.6 && [R, W, B][(y + (x > 2 ? 1 : 0)) % 3]), [1.5, 1.5, 1.5], [2.5, 2.5, 2.5]) },
  { name: 'tulip', cells: () => extrude(['P.P.P', 'PPPPP', 'PPPPP', '.PPP.', '..G..', 'D.G.D', 'DDGDD', '.OOO.', '.OOO.'], 3, { P, G, D, O }, { G: 'mid', D: 'mid' }) },
  { name: 'pyramid', cells: () => box(5, 5, 5, (x, y, z) => Math.max(Math.abs(x - 2), Math.abs(z - 2)) <= 2 - Math.floor(y / 2) && [Y, O][y % 2]) },
  { name: 'mug', cells: () => extrude(['VVVVV.', 'VVVVVV', 'VWVW.V', 'VVVVVV', 'VVVVV.'], 5, { V, W }, { W: ['V'] }).filter(([x, y, z]) => (x < 5 ? !(x > 0 && x < 4 && z > 0 && z < 4 && y > 0) : z === 2)).map(q => (q[0] === 4 && q[1] === 2 && q[3] === undefined ? [q[0], q[1], q[2], V] : q)) },
  { name: 'robot', cells: () => extrude(['..Y..', '.BBB.', '.KBK.', '.BWB.', 'V.V.V', 'VVVVV', 'VVRVV', '.VVV.', '.K.K.'], 3, { Y, B, K, W, V, R }, { Y: 'mid', K: ['B'], W: ['B'], R: ['V'] }) },
  { name: 'big present', find: [2, 2, 2], cells: () => [...hollow(box(5, 5, 5, (x, y, z) => (x === 2 || z === 2 ? W : R)), [1, 1, 1], [3, 3, 3]), [1, 5, 2, Y], [2, 5, 2, Y], [3, 5, 2, Y]] },
  { name: 'snow globe', find: [2.5, 3, 2.5], cells: () => hollow(box(6, 6, 6, (x, y, z) => (y === 0 ? disc(x, z, 2.5, 3) && N : Math.hypot(x - 2.5, y - 3, z - 2.5) < 3.05 && (y === 1 ? W : B))), [1.4, 1.9, 1.4], [3.6, 4.1, 3.6]) },
];

export function clearPath(filled, [x, y, z], d, size) {
  const [dx, dy, dz] = DIRS[d];
  for (let k = 1; k <= size; k++) if (filled.has(key(x + dx * k, y + dy * k, z + dz * k))) return k - 1;
  return -1; // open all the way
}

export const PRIZES = ['duck', 'teddy-bear', 'cupcake', 'crown', 'bell', 'yarn', 'doughnut', 'strawberry', 'butterfly', 'crystal-ball', 'trophy', 'nesting-dolls'];

export function makeLevel(n) {
  const r = makeRng('cubes:' + n);
  const shape = n <= SHAPES.length ? SHAPES[n - 1] : r.pick(SHAPES.slice(5));
  const cells = [];
  const seen = new Set();
  for (const c of shape.cells()) { const k = key(...c); if (!seen.has(k)) { seen.add(k); cells.push(c); } }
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
  return { cells: cells.map(c => c.slice(0, 3)), tints: cells.map(c => c[3] || null), dirs, order, palette: r.int(0, 5), name: shape.name, find: shape.find ? { at: shape.find, item: r.pick(PRIZES) } : null };
}

export { key as cellKey };
