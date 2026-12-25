// Unravel: a knitted picture comes apart from the bottom. A spool on the rack
// winds in every stitch of its color that hangs at the bottom of a column,
// and leaves once it is full.
import { makeRng, fitting } from '../core/rng.js';
import { stitched, DRAWINGS } from './pictures.js';

export const SLOTS = 5;

export class Yarn {
  constructor(pic, spools, slots = SLOTS) {
    this.pic = pic;
    this.spools = spools; // [{ color, need }]
    this.slots = slots;
    this.low = new Int8Array(pic.size).fill(pic.size - 1); // lowest stitch left in each column
    this.active = []; // [{ id, got }] in the order they were tapped
    this.left = pic.size * pic.size;
  }
  clone() {
    const c = Object.create(Yarn.prototype);
    Object.assign(c, this);
    c.low = this.low.slice();
    c.active = this.active.map(a => ({ ...a }));
    return c;
  }
  get full() { return this.active.length >= this.slots; }
  // Put a spool on the rack and wind until nothing more comes loose.
  // Returns what happened, in order: { id, x, y } per stitch.
  tap(id) {
    this.active.push({ id, got: 0 });
    return this.settle();
  }
  settle() {
    const { size, cells } = this.pic;
    const out = [];
    let busy = true;
    while (busy) {
      busy = false;
      for (const a of this.active.slice()) {
        const s = this.spools[a.id];
        let bx = -1;
        for (let x = 0; x < size; x++) {
          const y = this.low[x];
          if (y >= 0 && cells[y * size + x] === s.color && (bx < 0 || y > this.low[bx])) bx = x;
        }
        if (bx < 0) continue;
        out.push({ id: a.id, x: bx, y: this.low[bx] });
        this.low[bx]--;
        this.left--;
        a.got++;
        busy = true;
        if (a.got >= s.need) this.active.splice(this.active.indexOf(a), 1);
      }
    }
    return out;
  }
  // colors hanging loose right now, with how many
  loose() {
    const m = new Map();
    for (let x = 0; x < this.pic.size; x++) {
      const y = this.low[x];
      if (y >= 0) { const c = this.pic.cells[y * this.pic.size + x]; m.set(c, (m.get(c) || 0) + 1); }
    }
    return m;
  }
}

const EASY = [0, 22, 20, 2, 4, 27, 16, 3];

// Share of playouts won by tapping any front spool whose color hangs loose.
function winRate(level, seed) {
  const r = makeRng(seed + 99);
  const N = 14;
  let won = 0;
  for (let k = 0; k < N; k++) {
    const y = new Yarn(level.pic, level.spools);
    const ls = level.lanes.map(l => l.slice());
    while (y.left && !y.full) {
      const loose = y.loose();
      const open = ls.filter(l => l.length);
      const good = open.filter(l => loose.has(level.spools[l[0]].color));
      y.tap(r.pick(good.length ? good : open).shift());
    }
    if (!y.left) won++;
  }
  return won / N;
}

export const makeLevel = n => fitting(n, k => build(n, k), winRate);

function build(n, variant) {
  const r = makeRng('unravel:' + n + ':' + variant);
  const size = n <= 1 ? 16 : n <= 3 ? 18 : n <= 6 ? 20 : n <= 10 ? 22 : n <= 18 ? 24 : 26;
  let pick;
  if (n <= EASY.length) pick = EASY[n - 1];
  else {
    const lap = Math.floor((n - EASY.length - 1) / DRAWINGS.length);
    pick = makeRng('yarn lap ' + lap).shuffle(DRAWINGS.map((_, i) => i))[(n - EASY.length - 1) % DRAWINGS.length];
  }
  const pic = stitched(pick, size);
  const width = n <= 2 ? 2 : n <= 8 ? 3 : 4; // spools busy at once in the known solution
  const queues = n <= 1 ? 3 : n <= 12 ? 4 : 5;

  // Play it once with spools of open size, closing one whenever the rack
  // would overflow: what each wound in becomes its size, so this order works.
  const spools = [];
  const sim = new Yarn(pic, spools, 99);
  const close = a => {
    spools[a.id].need = a.got;
    sim.active.splice(sim.active.indexOf(a), 1);
  };
  while (sim.left > 0) {
    const busy = new Set(sim.active.map(a => spools[a.id].color));
    const loose = [...sim.loose()].filter(([c]) => !busy.has(c));
    if (sim.active.length >= width) {
      close(sim.active.reduce((a, b) => (b.got > a.got ? b : a)));
      continue;
    }
    const total = loose.reduce((t, [, k]) => t + Math.sqrt(k), 0);
    let roll = r() * total;
    let color = loose[0][0];
    for (const [c, k] of loose) { roll -= Math.sqrt(k); if (roll <= 0) { color = c; break; } }
    const want = r.pick(size <= 18 ? [10, 14, 18] : [12, 16, 20, 26]);
    // an unlimited spool would swallow a whole sky, so cap it as it winds
    spools.push({ color, need: want });
    sim.tap(spools.length - 1);
  }
  for (const a of sim.active.slice()) close(a);

  // Deal the spools into queues without changing their order inside a queue.
  const lanes = Array.from({ length: queues }, () => []);
  spools.forEach((_, id) => {
    const least = Math.min(...lanes.map(l => l.length));
    lanes[r.pick(lanes.map((_, i) => i).filter(i => lanes[i].length <= least + 1))].push(id);
  });
  // from level 9 some stay wrapped till they are at the front of their lane
  if (n >= 9) { const w = makeRng(`wrap:${n}:${variant}`); for (const l of lanes) l.forEach((id, k) => { if (k && w.chance(Math.min(0.14 + n * 0.006, 0.34))) spools[id].secret = true; }); }
  return { pic, spools, lanes, solution: spools.map((_, i) => i) };
}

// Fronts of the queues after these taps.
export function fronts(level, taps) {
  const gone = new Set(taps);
  return level.lanes.map(l => l.filter(id => !gone.has(id)));
}

// The best next spool: the known solution while still on it, else playouts.
export function hint(level, yarn, taps, rand = Math.random, budget = 120) {
  if (taps.every((t, i) => t === level.solution[i])) return level.solution[taps.length] ?? null;
  const lanes = fronts(level, taps);
  const open = lanes.filter(l => l.length).map(l => l[0]);
  if (!open.length || yarn.full) return null;
  let best = null;
  let score = -1;
  const until = Date.now() + budget;
  const tally = new Map(open.map(id => [id, 0]));
  do {
    for (const first of open) {
      const y = yarn.clone();
      const ls = lanes.map(l => l.slice());
      let id = first;
      while (id !== null) {
        ls.find(l => l[0] === id).shift();
        y.tap(id);
        if (y.full || !y.left) break;
        const loose = y.loose();
        const busy = new Set(y.active.map(a => level.spools[a.id].color));
        const opts = ls.filter(l => l.length).map(l => l[0]);
        const good = opts.filter(o => loose.has(level.spools[o].color) && !busy.has(level.spools[o].color));
        const from = good.length ? good : opts;
        id = from.length ? from[Math.floor(rand() * from.length)] : null;
      }
      const s = y.left === 0 ? 1e6 : level.pic.size ** 2 - y.left;
      tally.set(first, Math.max(tally.get(first), s));
    }
  } while (Date.now() < until && Math.max(...tally.values()) < 1e6);
  for (const [id, s] of tally) if (s > score) { score = s; best = id; }
  return best;
}
