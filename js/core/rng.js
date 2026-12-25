// Seeded random numbers: the same level number always makes the same puzzle.
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// How often a careless but sensible player should win level n: nearly always
// at first, about half the time later on (undo and extras are free).
export const mercy = n => Math.max(0.45, Math.min(1, 1.12 - n * 0.04));

// The same for Tricky, but for a careful player: most games at first, then one in
// seven (undo and extras are as free as ever).
export const tough = n => Math.max(0.15, 0.75 - n * 0.04);

// Of several versions of a level, the one closest to how hard it should be.
export function fitting(n, make, winRate, tries = 10, goal = mercy(n)) {
  let best = null;
  let off = Infinity;
  for (let k = 0; k < tries; k++) {
    const level = make(k);
    const d = Math.abs(winRate(level, k) - goal);
    if (d < off) { off = d; best = level; }
    if (off < 0.1) break;
  }
  return best;
}

// Keeps following one solution while the player does: solving afresh after every
// move could send them back and forth between two equally good ideas.
export function planner(solve) {
  let path = [];
  let at = '';
  return state => {
    const now = JSON.stringify(state);
    if (now !== at || !path.length) { path = solve(state) || []; at = now; }
    const next = path[0] || null;
    return { next, follow: after => { path = path.slice(1); at = JSON.stringify(after); } };
  };
}

export function makeRng(seed) {
  let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.pick = list => list[Math.floor(r() * list.length)];
  r.chance = p => r() < p;
  r.shuffle = list => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  r.sample = (list, n) => r.shuffle(list).slice(0, n);
  return r;
}
