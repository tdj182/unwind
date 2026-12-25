// Shelf Sort: three spots to a cubby, more rows waiting behind. Three alike in
// one cubby go in the bag; an emptied cubby brings its next row forward.
import { makeRng, fitting, tough } from '../core/rng.js';

export const GOODS = ['teapot', 'cupcake', 'strawberry', 'cactus', 'honey-pot', 'potted-plant', 'teddy-bear', 'candle', 'books', 'avocado', 'soft-ice-cream', 'doughnut', 'mushroom', 'bubble-tea', 'sunflower', 'wrapped-gift', 'duck', 'lotion-bottle', 'yarn', 'backpack', 'camera', 'watermelon', 'lemon', 'peach', 'cherries', 'glass-of-milk', 'cookie', 'nesting-dolls', 'crystal-ball', 'pancakes', 'croissant', 'pretzel', 'alarm-clock', 'pineapple', 'grapes', 'popcorn', 'trophy', 'balloon', 'crown', 'bell'];

// A shelf is a list of rows, front first; a row is three items or nulls.
const bare = row => row.every(v => v === null);
const alike = row => row[0] !== null && row[0] === row[1] && row[1] === row[2];
export const copy = shelves => shelves.map(s => s.map(row => row.slice()));
export const done = shelves => shelves.every(s => s.every(bare));
export const countLeft = shelves => shelves.reduce((t, s) => t + s.reduce((u, row) => u + row.filter(v => v !== null).length, 0), 0);

// Some cubbies sit behind a locked glass door until so many threes are packed.
// How many are still to go for cubby j (0: open).
export const locked = (level, shelves, j) => { const n = level?.locks?.[j]; return n ? Math.max(0, n - Math.floor((level.total - countLeft(shelves)) / 3)) : 0; };

// Clears triples and brings rows forward. Changes `shelves`; says what happened.
export function settle(shelves, j) {
  const out = [];
  const s = shelves[j];
  for (;;) {
    if (alike(s[0])) { out.push({ clear: j, item: s[0][0] }); s[0] = [null, null, null]; }
    if (bare(s[0]) && s.length > 1) { s.shift(); out.push({ forward: j }); continue; }
    return out;
  }
}

export function move(shelves, from, a, to, b) {
  const v = shelves[from][0][a];
  if (v === null || shelves[to][0][b] !== null) return null;
  shelves[from][0][a] = null;
  shelves[to][0][b] = v;
  return from === to ? settle(shelves, to) : [...settle(shelves, to), ...settle(shelves, from)];
}

const slots = (shelves, shut) => {
  const free = [];
  shelves.forEach((s, j) => !shut[j] && s[0].forEach((v, b) => { if (v === null) free.push([j, b]); }));
  return free;
};

// One sensible bundle of moves: finish a triple if possible, else dig.
function bundle(shelves, r, level) {
  const shut = shelves.map((_, j) => (level?.locks ? locked(level, shelves, j) : 0));
  const free = slots(shelves, shut);
  const where = new Map();
  shelves.forEach((s, j) => !shut[j] && s[0].forEach((v, a) => { if (v !== null) where.set(v, [...(where.get(v) || []), [j, a]]); }));
  let best = null;
  for (const [v, spots] of where) {
    if (spots.length < 3) continue;
    shelves.forEach((s, j) => {
      if (shut[j]) return;
      const has = s[0].filter(q => q === v).length;
      const others = s[0].map((q, a) => [q, a]).filter(([q]) => q !== null && q !== v);
      const room = free.filter(([k]) => k !== j).length;
      if (others.length > room) return;
      const cost = (3 - has) + others.length * 1.6 + r() * 0.9;
      if (!best || cost < best.cost) best = { cost, v, j, others };
    });
  }
  if (best) {
    const { v, j, others } = best;
    const moves = [];
    const spare = r.shuffle(free.filter(([k]) => k !== j));
    // park blockers away from other cubbies' last free spot when possible
    others.forEach(([, a], i) => moves.push([j, a, ...spare[i]]));
    const holes = [0, 1, 2].filter(b => shelves[j][0][b] !== v);
    where.get(v).filter(([k]) => k !== j).slice(0, holes.length).forEach(([k, a], i) => moves.push([k, a, j, holes[i]]));
    return moves;
  }
  const digs = [];
  shelves.forEach((s, j) => {
    if (s.length < 2 || shut[j]) return;
    const items = s[0].map((q, a) => [q, a]).filter(([q]) => q !== null);
    const spare = free.filter(([k]) => k !== j);
    if (items.length && items.length <= spare.length) digs.push({ j, items, spare, cost: items.length + r() * 1.5 });
  });
  if (!digs.length) return null;
  digs.sort((a, b) => a.cost - b.cost);
  const d = digs[0];
  const to = r.shuffle(d.spare);
  return d.items.map(([, a], i) => [d.j, a, ...to[i]]);
}

export function solve(start, { tries = 80, seed = 1, budget = Infinity, level = null } = {}) {
  const r = makeRng(seed);
  const until = Date.now() + budget;
  let best = null;
  for (let t = 0; t < tries && Date.now() < until; t++) {
    const s = copy(start);
    const path = [];
    for (let k = 0; k < 200 && !done(s); k++) {
      const b = bundle(s, r, level);
      if (!b) break;
      let ok = true;
      for (const m of b) {
        if (!move(s, ...m)) { ok = false; break; }
        path.push(m);
      }
      if (!ok) break; // a row came forward part way: plan again from here
    }
    if (done(s) && (!best || path.length < best.length)) { best = path; if (t > 6) break; }
  }
  return best;
}

// Tricky: only three free spots however big the cabinet, more kinds, and rows
// behind from the start.
export function makeLevel(n, tricky = false) {
  if (!tricky) return build(n, false, 0);
  let at = 0;
  const easy = (lv, k) => { let won = 0; for (let t = 0; t < 12; t++) if (solve(lv.shelves, { tries: 1, seed: k * 50 + t + 900, level: lv })) won++; return won ? won / 12 : 1; }; // never won: too hard for the hints as well
  return fitting(n, () => { const lv = build(n, true, at); at = lv.at + 1; delete lv.at; return lv; }, easy, 6, tough(n));
}
function build(n, tricky, from) {
  const count = tricky ? Math.min(7 + Math.floor(n * 0.8), 15) : Math.min(4 + Math.floor(n * 0.6), 15); // cubbies
  const kinds = tricky ? Math.min(9 + n, 30) : Math.min(3 + n, 26);
  const deep = tricky ? (n <= 3 ? 2 : 3) : n <= 2 ? 1 : n <= 6 ? 2 : 3;
  for (let k = from; ; k++) {
    const r = makeRng((tricky ? 'shelf tricky:' : 'shelf:') + n + ':' + k);
    const free = tricky ? 3 : Math.max(3, Math.min(6, Math.round(count * 0.4)));
    const names = r.sample(GOODS, kinds);
    const room = count * 3 - free;
    let triples = Math.max(kinds, Math.floor(room / 3));
    if (deep > 1) triples = Math.max(kinds, Math.floor((room + count * 3 * (deep - 1) * 0.55) / 3));
    const bag = [];
    for (let i = 0; i < triples; i++) bag.push(...[0, 0, 0].map(() => names[i % names.length]));
    let pile = r.shuffle(bag);
    const shelves = Array.from({ length: count }, () => [[null, null, null]]);
    // front row first, leaving the free spots, then rows behind
    const spots = r.shuffle(Array.from({ length: count * 3 }, (_, i) => i)).slice(0, Math.min(room, pile.length));
    for (const i of spots) shelves[Math.floor(i / 3)][0][i % 3] = pile.pop();
    let j = 0;
    const lanes = r.shuffle(shelves.map((_, i) => i));
    while (pile.length) {
      const row = [null, null, null];
      const take = Math.min(pile.length, r.pick([2, 3, 3]));
      r.sample([0, 1, 2], take).forEach(b => { row[b] = pile.pop(); });
      shelves[lanes[j++ % count]].push(row);
    }
    if (shelves.some(s => bare(s[0]) && s.length > 1)) shelves.forEach(s => { if (bare(s[0]) && s.length > 1) s.shift(); });
    if (shelves.some(s => s.some(alike))) continue;
    const level = { shelves, total: triples * 3, locks: null };
    if (n >= (tricky ? 5 : 8) && n % 3 === 2) { // locked doors, on cubbies with nothing free in front
      const doors = r.shuffle(shelves.map((_, j) => j).filter(j => !shelves[j][0].includes(null))).slice(0, n < 17 ? 1 : 2);
      if (!doors.length) continue;
      level.locks = Object.fromEntries(doors.map((j, i) => [j, 2 + i * 2 + r.int(0, 1)]));
    }
    if (solve(shelves, { tries: 40, seed: k + 1, level })) {
      if (!tricky) return level;
      if (solve(shelves, { tries: 200, seed: 7, level })) return { ...level, at: k }; // as the game's hints look for it
    }
  }
}
