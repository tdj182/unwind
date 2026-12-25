// Patch Match: patches in a pile, some lying on others. Take a free one, it goes
// on the ribbon; three alike are gone. Positions are in half patches: a patch
// covers x to x + 2 and y to y + 2.
import { makeRng, fitting, tough } from '../core/rng.js';

export const SLOTS = 7;
export const FACES = ['strawberry', 'cactus', 'teapot', 'cupcake', 'sunflower', 'mushroom', 'duck', 'cherries', 'teddy-bear', 'avocado', 'doughnut', 'butterfly', 'honey-pot', 'peach', 'tulip', 'watermelon', 'balloon', 'lemon', 'pretzel', 'bell'];

export const lies = (a, b) => a.z > b.z && Math.abs(a.x - b.x) < 1.9 && Math.abs(a.y - b.y) < 1.9; // a lies on b

// for every patch, the ones on top of it
export const aboveOf = tiles => tiles.map(t => tiles.flatMap((u, j) => (lies(u, t) ? [j] : [])));

const SHAPES = [
  () => true,
  (u, v) => Math.abs(u) + Math.abs(v) <= 1.15,
  (u, v) => Math.abs(u) < 0.45 || Math.abs(v) < 0.45,
  (u, v) => Math.max(Math.abs(u), Math.abs(v)) > 0.5,
  (u, v) => Math.hypot(u, v) < 1.12,
  (u, v) => Math.abs(u) > 0.34 || Math.abs(v) < 0.4,
  (u, v) => v > -0.35 ? Math.abs(u) + v * 0.95 <= 1.02 : Math.abs(u) > 0.12 && Math.hypot(Math.abs(u) - 0.5, v + 0.45) < 0.72,
  (u, v, i, j) => (i + j) % 2 === 0,
];

function pile(r, n) {
  const want = Math.min(5 + Math.round(n * 1.7), 34) * 3;
  const cols = Math.min(4 + Math.floor((n + 1) / 3), 7);
  const rows = Math.min(4 + Math.floor((n + 1) / 3), 7);
  const sides = n >= 6 ? Math.min(4 + Math.floor(n / 5), 8) : 0;
  const tiles = [];
  for (let z = 0; tiles.length < want - sides * 2 && z < 14; z++) {
    const less = (z % 2) + (z > 3 ? 2 * Math.floor(r() * 2) : 0);
    const w = Math.max(2, cols - less);
    const h = Math.max(2, rows - less);
    const f = z === 0 ? SHAPES[r.pick([0, 4, 1])] : r.pick(SHAPES);
    const miss = r.sample(Array.from({ length: Math.ceil(w / 2) * h }, (_, i) => i), z ? Math.floor(w * h * 0.08) : 0);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = w === 1 ? 0 : (i / (w - 1)) * 2 - 1;
      const v = h === 1 ? 0 : (j / (h - 1)) * 2 - 1;
      if (!f(u, v, i, j) || miss.includes(Math.min(i, w - 1 - i) * h + j)) continue;
      tiles.push({ x: cols - w + i * 2, y: rows - h + j * 2, z });
    }
  }
  while (tiles.length > want - sides * 2) tiles.pop();
  // two fanned stacks underneath
  for (let i = 0; i < sides; i++) for (const s of [0, 1]) tiles.push({ x: s ? cols * 2 - 2 - i * 0.36 : i * 0.36, y: rows * 2 + 0.7, z: i, side: 1 });
  while (tiles.length % 3) tiles.splice(tiles.findIndex(t => !t.side && t.z === Math.max(...tiles.filter(q => !q.side).map(q => q.z))), 1);
  return tiles;
}

// Give the patches faces in the order of one possible game, so that game wins
// and never has more than `most` on the ribbon.
function dress(tiles, above, r, names, most) {
  const on = above.map(a => a.length);
  const under = tiles.map((_, i) => above.flatMap((a, j) => (a.includes(i) ? [j] : [])));
  const free = tiles.flatMap((_, i) => (on[i] ? [] : [i]));
  const bag = r.shuffle(Array.from({ length: tiles.length / 3 }, (_, i) => names[i % names.length]));
  const open = [];
  let held = 0;
  while (free.length) {
    const i = free.splice(Math.floor(r() * free.length), 1)[0];
    for (const j of under[i]) if (--on[j] === 0) free.push(j);
    const room = bag.length && held + 1 < most && (open.length === 0 || r.chance(0.55));
    let g;
    if (room || !open.length) { g = { k: bag.pop(), n: 0 }; open.push(g); } else g = r.pick(open);
    tiles[i].k = g.k;
    held++;
    if (++g.n === 3) { open.splice(open.indexOf(g), 1); held -= 3; }
  }
}

// One game from here, sensible or careless. Returns the picks if it empties the pile.
function playOut(tiles, above, state, r, { slip = 0, cap = SLOTS } = {}) {
  const gone = state.gone.slice();
  const on = above.map((a, i) => (gone[i] ? 0 : a.reduce((t, j) => t + (gone[j] ? 0 : 1), 0)));
  const have = new Map();
  const picks = [];
  let held = 0;
  const add = k => { const v = (have.get(k) || 0) + 1; if (v === 3) { have.delete(k); held -= 2; } else { have.set(k, v); held++; } };
  for (const i of state.tray) add(tiles[i].k);
  const side = (state.aside || []).slice();
  const under = state.under;
  let free = tiles.flatMap((_, i) => (gone[i] || on[i] ? [] : [i]));
  free.push(...side);
  const take = i => {
    free = free.filter(j => j !== i);
    if (!side.includes(i)) for (const j of under[i]) if (!gone[j] && --on[j] === 0) free.push(j);
    gone[i] = 1;
    picks.push(i);
    add(tiles[i].k);
  };
  while (free.length) {
    if (held >= cap) return { picks, left: free.length };
    if (slip && r() < slip) { take(r.pick(free)); continue; }
    const by = new Map();
    for (const i of free) by.set(tiles[i].k, [...(by.get(tiles[i].k) || []), i]);
    let best = null;
    for (const [k, list] of by) {
      const need = 3 - (have.get(k) || 0);
      const worth = i => (side.includes(i) ? 0 : under[i].length);
      list.sort((a, b) => worth(b) - worth(a));
      let cost;
      let go;
      if (list.length >= need && held + need <= cap) { go = list.slice(0, need); cost = need - go.reduce((t, i) => t + worth(i), 0) * 0.14 + r() * 1.1; } else {
        if (held + 1 >= cap) continue;
        go = [list[0]];
        cost = 3.4 + need * 0.7 + held * 0.35 - worth(list[0]) * 0.3 + r() * 2;
      }
      if (!best || cost < best.cost) best = { cost, go };
    }
    if (!best) return { picks, left: free.length };
    for (const i of best.go) take(i);
  }
  return { picks, left: 0 };
}

export const underOf = above => above.map((_, i) => above.flatMap((a, j) => (a.includes(i) ? [j] : [])));

// The next picks towards an empty pile, or null
export function solve(tiles, above, state, { tries = 160, seed = 5, cap = SLOTS, budget = 200 } = {}) {
  const r = makeRng(seed);
  const s = { ...state, under: state.under || underOf(above) };
  const until = Date.now() + budget;
  for (let t = 0; t < tries && Date.now() < until; t++) {
    const p = playOut(tiles, above, s, r, { cap });
    if (!p.left) return p.picks;
  }
  return null;
}

export function shuffled(tiles, above, state, r, cap = SLOTS) {
  const still = tiles.flatMap((_, i) => (state.gone[i] ? [] : [i]));
  let last = tiles;
  for (let t = 0; t < 40; t++) {
    const ks = r.shuffle(still.map(i => tiles[i].k));
    last = tiles.map(q => ({ ...q }));
    still.forEach((i, n) => { last[i].k = ks[n]; });
    if (solve(last, above, state, { tries: 12, seed: t + 1, cap })) return last;
  }
  return last;
}

// Tricky: the ribbon holds six, and the piles start bigger with more kinds.
export const TIGHT = 6;
export function makeLevel(n, tricky = false) {
  const size = tricky ? n + 5 : n;
  const slots = tricky ? TIGHT : SLOTS;
  const kinds = tricky ? Math.min(7 + Math.round(n * 0.6), 16) : Math.min(3 + Math.round(n * 0.75), 15);
  const name = tricky ? 'patches tricky' : 'patches';
  const make = k => {
    const r = makeRng(`${name}:${n}:${k}`);
    const tiles = pile(r, size);
    const above = aboveOf(tiles);
    dress(tiles, above, r, r.sample(FACES, kinds), tricky ? 4 : Math.min(4 + Math.floor(n / 6), 6));
    // from level 8 some are folded over: no telling until they are free
    if (size >= 8) for (const [i, t] of tiles.entries()) if (above[i].length && r.chance(tricky ? 0.15 : Math.min(0.12 + n * 0.008, 0.35))) t.folded = 1;
    return { tiles, above, slots };
  };
  const winRate = slip => ({ tiles, above }, k) => {
    const r = makeRng(`try:${n}:${k}`);
    const s = { gone: tiles.map(() => 0), tray: [], under: underOf(above) };
    let won = 0;
    for (let t = 0; t < 20; t++) if (!playOut(tiles, above, s, r, { slip, cap: slots }).left) won++;
    return won / 20;
  };
  if (!tricky) return fitting(n, make, winRate(0.22), 6);
  // harder to win by luck, so make sure of it with a solver
  const sure = lv => solve(lv.tiles, lv.above, { gone: lv.tiles.map(() => 0), tray: [] }, { cap: slots, budget: Infinity });
  let at = 0;
  const good = () => { for (;;) { const lv = make(at++); if (sure(lv)) return lv; } };
  return fitting(n, good, winRate(0.03), 10, tough(n));
}
