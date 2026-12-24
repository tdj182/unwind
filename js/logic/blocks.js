// Quilt Blocks: an eight by eight quilt; full rows and columns are stitched off.
import { makeRng } from '../core/rng.js';

export const N = 8;
const P = rows => rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? [x, y] : null)).filter(Boolean));

// weight: how often it turns up
const PIECES = [
  [P(['#']), 2], [P(['##']), 3], [P(['#', '#']), 3], [P(['###']), 4], [P(['#', '#', '#']), 4],
  [P(['####']), 3], [P(['#', '#', '#', '#']), 3], [P(['#####']), 1.5], [P(['#', '#', '#', '#', '#']), 1.5],
  [P(['##', '##']), 5], [P(['###', '###', '###']), 1.6], [P(['###', '###']), 3], [P(['##', '##', '##']), 3],
  [P(['##', '#.']), 3], [P(['##', '.#']), 3], [P(['#.', '##']), 3], [P(['.#', '##']), 3],
  [P(['###', '#..']), 1.6], [P(['###', '..#']), 1.6], [P(['#..', '###']), 1.6], [P(['..#', '###']), 1.6],
  [P(['##', '#.', '#.']), 1.6], [P(['##', '.#', '.#']), 1.6], [P(['#.', '#.', '##']), 1.6], [P(['.#', '.#', '##']), 1.6],
  [P(['###', '.#.']), 1.6], [P(['.#.', '###']), 1.6], [P(['#.', '##', '#.']), 1.6], [P(['.#', '##', '.#']), 1.6],
  [P(['##.', '.##']), 1.2], [P(['.##', '##.']), 1.2], [P(['#.', '##', '.#']), 1.2], [P(['.#', '##', '#.']), 1.2],
  [P(['###', '#..', '#..']), 1.2], [P(['###', '..#', '..#']), 1.2], [P(['#..', '#..', '###']), 1.2], [P(['..#', '..#', '###']), 1.2],
];

export const fits = (board, cells, x, y) => cells.every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < N && y + b < N && board[(y + b) * N + x + a] < 0);

export function put(board, cells, x, y, tint) {
  const b = board.slice();
  for (const [a, c] of cells) b[(y + c) * N + x + a] = tint;
  const rows = [];
  const cols = [];
  for (let i = 0; i < N; i++) {
    let row = true;
    let col = true;
    for (let j = 0; j < N; j++) { if (b[i * N + j] < 0) row = false; if (b[j * N + i] < 0) col = false; }
    if (row) rows.push(i);
    if (col) cols.push(i);
  }
  const before = b.slice();
  for (const i of rows) for (let j = 0; j < N; j++) b[i * N + j] = -1;
  for (const i of cols) for (let j = 0; j < N; j++) b[j * N + i] = -1;
  return { board: b, before, rows, cols };
}

export function places(board, cells) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(board, cells, x, y)) out.push([x, y]);
  return out;
}

const tidy = board => {
  // fewer lonely holes and rough edges is better
  let s = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const me = board[y * N + x] < 0;
    if (!me) s -= 2;
    let same = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [u, v] = [x + a, y + b];
      const other = u < 0 || v < 0 || u >= N || v >= N ? false : board[v * N + u] < 0;
      if (other === me) same++;
    }
    s += same * 0.6 - (me && same === 0 ? 4 : 0);
  }
  return s;
};

// The tidiest place for a piece: { x, y, score } or null.
export function bestPlace(board, cells) {
  let best = null;
  for (const [x, y] of places(board, cells)) {
    const p = put(board, cells, x, y, 0);
    const score = tidy(p.board) + (p.rows.length + p.cols.length) * 14;
    if (!best || score > best.score) best = { x, y, score, board: p.board };
  }
  return best;
}

// Three pieces that can all go down, one after the other, on this board.
export function dealThree(board, r) {
  const total = PIECES.reduce((t, p) => t + p[1], 0);
  const one = () => { let k = r() * total; for (let i = 0; i < PIECES.length; i++) { k -= PIECES[i][1]; if (k <= 0) return i; } return 0; };
  for (let t = 0; t < 60; t++) {
    const ids = [one(), one(), one()];
    let b = board;
    let ok = true;
    for (const id of ids) {
      const p = bestPlace(b, PIECES[id][0]);
      if (!p) { ok = false; break; }
      b = p.board;
    }
    if (ok) return r.shuffle(ids).map(id => ({ id, tint: r.int(0, 5) }));
  }
  return [0, 0, 0].map(id => ({ id, tint: r.int(0, 5) }));
}

export const cellsOf = id => PIECES[id][0];
export const goalOf = n => Math.min(4 + n * 2, 30);

export function makeLevel(n) {
  const r = makeRng('blocks:' + n);
  const board = new Array(N * N).fill(-1);
  // later quilts start with a few scraps already sewn on
  const scraps = Math.min(Math.max(0, n - 2) * 2, 18);
  for (let i = 0; i < scraps; i++) board[r.int(0, N * N - 1)] = r.int(0, 5);
  return { board, goal: goalOf(n) };
}
