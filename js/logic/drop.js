// Yarn Drop: balls of yarn fall in a basket, two alike roll into the next size.
// The basket is W wide; y runs down from the rim at 0 to H at the bottom.
import { makeRng } from '../core/rng.js';

export const W = 300;
export const H = 392;
export const BALLS = [
  { r: 15, color: '#7a6fd0' }, { r: 20, color: '#4f9fdc' }, { r: 26.5, color: '#57b487' }, { r: 33, color: '#f5c542' }, { r: 40.5, color: '#ee8a4b' },
  { r: 49, color: '#e2557b' }, { r: 58, color: '#4fa9a0' }, { r: 68, color: '#b06bd1' }, { r: 80, color: '#c4362f' }, { r: 94, color: '#fff0d2' },
];
export const TOP = BALLS.length - 1;
const G = 1500;
const STEP = 1 / 180;

export class Sim {
  constructor(balls = []) { this.balls = balls.map(b => ({ vx: 0, vy: 0, a: 0, va: 0, age: 9, ...b, r: b.r || BALLS[b.k].r })); this.id = 1; this.over = 0; this.rest = 0; }
  add(k, x, y, more = {}) {
    const b = { k, x, y, vx: 0, vy: 0, a: 0, va: 0, r: BALLS[k].r, age: 0, id: this.id++, ...more };
    this.balls.push(b);
    return b;
  }
  // moves everything on by dt; calls say(event) for merges, knocks and thumps
  step(dt, say = () => {}) {
    const n = Math.max(1, Math.round(dt / STEP));
    for (let i = 0; i < n; i++) this.tick(dt / n, say);
  }
  tick(h, say) {
    const list = this.balls;
    for (const b of list) {
      b.age += h;
      if (b.k >= 0 && b.r < BALLS[b.k].r) b.r = Math.min(BALLS[b.k].r, b.r + BALLS[b.k].r * h * 3.4); // a new ball winds itself up to size
      b.px = b.x; b.py = b.y; b.pa = b.a;
      b.vy += G * h;
      b.x += b.vx * h; b.y += b.vy * h; b.a += b.va * h;
      b.m = 1 / (b.r * b.r);
    }
    let pairs = null;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const R = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= (R + 0.8) * (R + 0.8)) continue;
        if (it === 0 && a.k === b.k && a.k >= 0) (pairs ||= []).push([a, b]);
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const ny = dy / d;
        const push = (R - d) / (a.m + b.m) * 0.9;
        a.x -= nx * push * a.m; a.y -= ny * push * a.m;
        b.x += nx * push * b.m; b.y += ny * push * b.m;
        // grip: surfaces that rub drag and roll each other
        const slide = ((b.x - b.px) - (a.x - a.px)) * -ny + ((b.y - b.py) - (a.y - a.py)) * nx - (a.a - a.pa) * a.r - (b.a - b.pa) * b.r;
        const most = push * 0.5;
        const f = Math.max(-most, Math.min(most, slide / (3 * (a.m + b.m))));
        a.x += -ny * f * a.m; a.y += nx * f * a.m; b.x -= -ny * f * b.m; b.y -= nx * f * b.m;
        a.a += 2 * f * a.m / a.r; b.a += 2 * f * b.m / b.r;
      }
      for (const b of list) {
        if (b.x < b.r) this.wall(b, 1, 0, b.r - b.x);
        else if (b.x > W - b.r) this.wall(b, -1, 0, b.x - W + b.r);
        if (b.y > H - b.r) this.wall(b, 0, -1, b.y - H + b.r);
      }
    }
    let move = 0;
    for (const b of list) {
      const was = b.vy;
      b.vx = (b.x - b.px) / h * 0.9985; b.vy = (b.y - b.py) / h * 0.9985; b.va = (b.a - b.pa) / h * 0.994;
      const v = Math.hypot(b.vx, b.vy);
      if (v < 7) { b.vx *= 0.9; b.va *= 0.9; }
      if (v > 900) { b.vx *= 900 / v; b.vy *= 900 / v; }
      if (was - b.vy > 230 && b.age > 0.05 && !b.hit) { b.hit = 1; say({ thump: b, hard: was }); }
      move = Math.max(move, v);
    }
    this.move = move;
    if (pairs) for (const [a, b] of pairs) if (!a.dead && !b.dead) this.merge(a, b, say);
    if (pairs) this.balls = list.filter(b => !b.dead);
    // too full: something settled has been sticking out for a while
    this.over = this.balls.some(b => b.age > 0.9 && b.y - b.r < 0 && Math.abs(b.vy) < 60) ? this.over + h : 0;
    this.rest = move < 14 ? this.rest + h : 0;
  }
  wall(b, nx, ny, deep) {
    b.x += nx * deep; b.y += ny * deep;
    const slide = (b.x - b.px) * -ny + (b.y - b.py) * nx - (b.a - b.pa) * b.r; // along the wall
    const f = Math.max(-deep * 0.6, Math.min(deep * 0.6, slide / 3));
    b.x -= -ny * f; b.y -= nx * f;
    b.a += 2 * f / b.r;
  }
  merge(a, b, say) {
    a.dead = b.dead = true;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    if (a.k < TOP) this.balls.push({ k: a.k + 1, x, y, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2 - 30, a: a.a, va: (a.va + b.va) / 2, r: BALLS[a.k].r * 1.12, age: 0.3, hit: 1, id: this.id++ });
    const loose = this.balls.filter(q => q.k < 0 && !q.dead && Math.hypot(q.x - x, q.y - y) < q.r + a.r + b.r + 6);
    for (const q of loose) q.dead = true;
    say({ merge: a.k + 1, x, y, from: a.k, loose });
  }
  get high() { return Math.min(H, ...this.balls.map(b => b.y - b.r)); }
}

export const BUTTON = 17; // radius of the loose buttons that are in the way (k -1)

export function makeLevel(n) {
  const r = makeRng('drop:' + n);
  let k;
  let count = 1;
  if (n <= 3) k = 3 + n;
  else [k, count] = [[5, 2], [6, 2], [5, 4], [7, 1], [6, 3], [5, 5]][(n - 4) % 6];
  const start = [];
  const buttons = n >= 6 ? Math.min(1 + Math.floor((n - 4) / 4), 5) : 0;
  for (let i = 0; i < buttons; i++) start.push({ k: -1, r: BUTTON, x: W * (i + 0.5 + r.range(-0.2, 0.2)) / buttons, y: H - 30 - r() * 40 });
  if (n >= 4) for (let i = 0; i < Math.min(2 + Math.floor(n / 5), 7); i++) start.push({ k: r.int(0, 3), x: r.range(30, W - 30), y: H - 110 - i * 34 });
  return { goal: { k, count }, start, seed: r.int(1, 1e9) };
}

// which sizes come next: small ones, a little bigger as the basket grows up
export function dealer(seed, skip = 0) {
  const r = makeRng(seed);
  let bag = [];
  const next = () => { if (!bag.length) bag = r.shuffle([0, 0, 0, 1, 1, 1, 2, 2, 3]); return bag.pop(); };
  for (let i = 0; i < skip; i++) next();
  return next;
}

// Where a sensible player would drop size k (used by tests and the hint)
export function aim(sim, k) {
  const R = BALLS[k].r;
  let best = null;
  for (let x = R; x <= W - R; x += 6) {
    let top = H - R; // where it would come to rest, and on what
    let on = null;
    for (const b of sim.balls) {
      const dx = Math.abs(b.x - x);
      if (dx >= b.r + R) continue;
      const y = b.y - Math.sqrt((b.r + R) ** 2 - dx * dx);
      if (y < top) { top = y; on = b; }
    }
    let worth = top * 0.5;
    if (on?.k === k) worth += 400 - Math.abs(on.x - x) * 0.6;
    else if (on) worth -= on.k < 0 ? 20 : on.k < k ? 70 : (on.k - k) * 9;
    worth += Math.abs(x - W / 2) * 0.12 * (k > 1 ? 1 : 0.3);
    if (!best || worth > best.worth) best = { x, worth };
  }
  return best.x;
}
