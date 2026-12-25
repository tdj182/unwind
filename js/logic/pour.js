// Pour: four layers to a bottle, pour onto the same color or into an empty.
import { makeRng, fitting, tough } from '../core/rng.js';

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

// Share of games won by someone who takes a good looking pour every time and
// never undoes one.
export function winRate(start, r, games = 24) {
  let won = 0;
  for (let g = 0; g < games; g++) {
    let ts = start;
    for (let s = 0; s < 150 && !solved(ts); s++) {
      let best = null;
      ts.forEach((a, i) => {
        if (!a.length || finished(a)) return;
        const k = run(a);
        ts.forEach((b, j) => {
          if (!canPour(a, b) || (!b.length && k === a.length)) return;
          const fits = DEPTH - b.length >= k;
          const v = (b.length ? 6 : 0) + (fits ? 5 : 0) + (k === a.length ? 6 : 0) + run(b) + r() * 7;
          if (!best || v > best.v) best = { v, i, j };
        });
      });
      if (!best) break;
      ts = pour(ts, best.i, best.j).tubes;
    }
    if (solved(ts)) won++;
  }
  return won / games;
}

// Tricky: one empty bottle instead of two. Past eight colors hardly any such set
// can be sorted, so it stops there. Nothing is hidden: it is for planning ahead,
// not for guessing.
export function makeLevel(n, tricky = false) {
  if (!tricky) return build(n, false, 0);
  let at = 0;
  return fitting(n, () => { const lv = build(n, true, at); at = lv.at + 1; delete lv.at; return lv; }, (lv, k) => winRate(lv.tubes, makeRng(`pour try:${n}:${k}`)), 6, tough(n) - 0.15);
}
function build(n, tricky, from) {
  const colors = tricky ? Math.min(4 + Math.floor((n - 1) / 2), 8) : n <= 1 ? 3 : Math.min(3 + Math.ceil((n - 1) / 2), 12);
  for (let k = from; ; k++) {
    const r = makeRng((tricky ? 'pour tricky:' : 'pour:') + n + ':' + k);
    const all = [];
    for (let c = 0; c < colors; c++) for (let q = 0; q < DEPTH; q++) all.push(c);
    const mixed = r.shuffle(all);
    const tubes = [];
    for (let c = 0; c < colors; c++) tubes.push(mixed.slice(c * DEPTH, c * DEPTH + DEPTH));
    if (tubes.some(finished)) continue;
    tubes.push([]);
    if (!tricky) tubes.push([]);
    // from level 8 every third set hides what lies under the top of each bottle
    if (solve(tubes, 8000)) return { ...(tricky ? { at: k } : {}), tubes, colors, tints: r.shuffle(Array.from({ length: 12 }, (_, i) => i)).slice(0, colors), hidden: !tricky && n >= 8 && n % 3 === 2 };
  }
}
