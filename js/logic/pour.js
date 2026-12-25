// Pour: four layers to a bottle, pour onto the same color or into an empty.
import { makeRng } from '../core/rng.js';

export const DEPTH = 4;

export const canPour = (a, b) => a !== b && a.length > 0 && b.length < DEPTH && (!b.length || b[b.length - 1] === a[a.length - 1]);
export const finished = t => t.length === DEPTH && t.every(c => c === t[0]);
export const solved = ts => ts.every(t => !t.length || finished(t));

export function run(t) {
  let k = 0;
  while (k < t.length && t[t.length - 1 - k] === t[t.length - 1]) k++;
  return k;
}

export function pour(ts, i, j) {
  const k = Math.min(run(ts[i]), DEPTH - ts[j].length);
  const out = ts.map(t => t.slice());
  for (let q = 0; q < k; q++) out[j].push(out[i].pop());
  return { tubes: out, count: k };
}

// Depth first with memory. Returns the moves to the end, or null.
export function solve(start, limit = 30000) {
  const seen = new Set();
  const path = [];
  let nodes = 0;
  const go = ts => {
    if (solved(ts)) return true;
    if (++nodes > limit) return false;
    const id = ts.map(t => t.join(',')).sort().join('|');
    if (seen.has(id)) return false;
    seen.add(id);
    const moves = [];
    let empty = false;
    ts.forEach((a, i) => {
      if (!a.length || finished(a)) return;
      const k = run(a);
      empty = false;
      ts.forEach((b, j) => {
        if (!canPour(a, b)) return;
        if (!b.length) {
          if (empty || k === a.length) return; // one empty is like another
          empty = true;
        }
        const fits = DEPTH - b.length >= k;
        moves.push({ i, j, v: (b.length ? 10 : 0) + (fits ? 5 : 0) + (k === a.length ? 6 : 0) + run(b) + (fits && k + b.length === DEPTH && run(b) === b.length ? 8 : 0) });
      });
    });
    moves.sort((a, b) => b.v - a.v);
    for (const m of moves) {
      path.push([m.i, m.j]);
      if (go(pour(ts, m.i, m.j).tubes)) return true;
      path.pop();
      if (nodes > limit) return false;
    }
    return false;
  };
  return go(start) ? path : null;
}

export function makeLevel(n) {
  const colors = n <= 1 ? 3 : Math.min(3 + Math.ceil((n - 1) / 2), 12);
  for (let k = 0; ; k++) {
    const r = makeRng('pour:' + n + ':' + k);
    const all = [];
    for (let c = 0; c < colors; c++) for (let q = 0; q < DEPTH; q++) all.push(c);
    const mixed = r.shuffle(all);
    const tubes = [];
    for (let c = 0; c < colors; c++) tubes.push(mixed.slice(c * DEPTH, c * DEPTH + DEPTH));
    if (tubes.some(finished)) continue;
    tubes.push([], []);
    // from level 8 every third set hides what lies under the top of each bottle
    if (solve(tubes, 8000)) return { tubes, colors, tints: r.shuffle(Array.from({ length: 12 }, (_, i) => i)).slice(0, colors), hidden: n >= 8 && n % 3 === 2 };
  }
}
