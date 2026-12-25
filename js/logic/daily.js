// Three small puzzles a day, the same for everyone. Each finished one sews part
// of that day's patch on the month's quilt. Any past day can still be played.
import { makeRng } from '../core/rng.js';

const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const FIRST = '2026-12-01'; // the first quilt

// games that make a good short puzzle, with a level range that is neither
// trivial nor long
const POOL = [
  ['unravel', 4, 14], ['cubes', 3, 12], ['tidy', 3, 16], ['arrows', 5, 14], ['pour', 5, 12], ['shelf', 4, 11],
  ['buttons', 4, 11], ['blocks', 2, 6], ['rugs', 2, 30], ['patches', 4, 14], ['drop', 2, 9], ['tangle', 4, 13],
];

export function puzzles(key) {
  const r = makeRng('day:' + key);
  return r.sample(POOL, 3).map(([game, lo, hi]) => ({ game, level: r.int(lo, hi) }));
}

const FABRICS = ['#e2557b', '#f5b83d', '#57b487', '#4f9fdc', '#8a6bd1', '#ee7b5b', '#4fa9a0', '#f392ab', '#c4362f', '#34427d'];
export const BLOCKS = 9;
// what this day's patch looks like: a quilt block design and three fabrics
export function patchOf(key) {
  const month = makeRng('month:' + key.slice(0, 7));
  const set = month.sample(FABRICS, 5);
  const r = makeRng('patch:' + key);
  const [a, b] = r.sample(set, 2);
  return { design: r.int(0, BLOCKS - 1), a, b, c: '#fff6e0' };
}

// weeks of a month as rows of day keys, with nulls outside it (weeks start Sunday)
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: first.getDay() }, () => null);
  for (let d = 1; d <= days; d++) cells.push(dayKey(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return cells;
}
