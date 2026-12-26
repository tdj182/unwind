// Rug designs, endless and seeded. Drawn with canvas calls on any 2D context,
// for washing in Rug Wash and for the cottage floors.
import { makeRng } from '../core/rng.js';
import { DRAWINGS, Sheet, mandala } from './pictures.js';

const TAU = Math.PI * 2;
export const RUG_SETS = [
  ['#a83246', '#f3dfb8', '#2f4a7a', '#e0a34a', '#6d1f33'],
  ['#2f6f74', '#f5e8cc', '#e58a5c', '#f0c35a', '#1f4a52'],
  ['#c4668a', '#fbeadd', '#5f8f86', '#f0b46a', '#7d3558'],
  ['#4a5fa8', '#f1ecdf', '#e2836f', '#a9c7e6', '#2c3766'],
  ['#6f8f4f', '#f7eed2', '#c9653f', '#e9c46a', '#3f5a34'],
  ['#d08a3c', '#fdf1d8', '#8c3d3d', '#5b9a94', '#6b3d22'],
  ['#7a5aa6', '#f4e9f3', '#e7a0b4', '#f2cf74', '#472f6d'],
  ['#e9dcc3', '#5b4a42', '#b5573f', '#8aa08a', '#c9b28d'],
];
export const STYLES = ['medallion', 'kilim', 'diamonds', 'flowers', 'picture', 'checks', 'waves', 'round'];

const poly = (c, pts, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); };
const dia = (c, x, y, a, b, f) => poly(c, [x, y - b, x + a, y, x, y + b, x - a, y], f);

export function drawSheet(c, sheet, x, y, size) {
  c.save();
  c.beginPath(); c.rect(x, y, size, size); c.clip();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  for (const s of sheet.shapes) {
    c.fillStyle = c.strokeStyle = s.color;
    c.lineWidth = 0.35;
    for (const p of s.polys) {
      c.beginPath();
      for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
      c.closePath();
      c.fill('evenodd');
      c.stroke();
    }
  }
  c.restore();
}

function flower(c, x, y, r, a, b, n = 6) {
  for (let i = 0; i < n; i++) { const t = i / n * TAU; oval(c, x + Math.cos(t) * r * 0.58, y + Math.sin(t) * r * 0.58, r * 0.42, r * 0.42, a); }
  oval(c, x, y, r * 0.36, r * 0.36, b);
}

// bands round the edge; returns what is left in the middle
function border(c, w, h, col, r) {
  const u = Math.min(w, h);
  let m = 0;
  const band = (t, f) => { c.fillStyle = f; c.fillRect(m, m, w - m * 2, h - m * 2); m += t; };
  band(u * 0.022, col[4]);
  const t = u * 0.085;
  const at = m;
  band(t, col[0]);
  const kind = r.int(0, 2);
  const run = (len, put) => { const n = Math.max(4, Math.round(len / (t * 1.25)) | 1); for (let i = 0; i < n; i++) put((i + 0.5) / n * len, i); };
  const motif = (x, y, i) => {
    if (kind === 0) { dia(c, x, y, t * 0.46, t * 0.36, i % 2 ? col[3] : col[1]); dia(c, x, y, t * 0.2, t * 0.16, col[4]); } else if (kind === 1) flower(c, x, y, t * 0.38, i % 2 ? col[1] : col[3], col[4], 5);
    else { c.save(); c.translate(x, y); poly(c, [-t * 0.5, t * 0.36, 0, -t * 0.36, t * 0.5, t * 0.36], i % 2 ? col[3] : col[1]); c.restore(); }
  };
  const mid = at + t / 2;
  run(w - at * 2, (d, i) => { motif(at + d, mid, i); motif(w - at - d, h - mid, i); });
  run(h - at * 2 - t * 2, (d, i) => { for (const [x, y] of [[mid, at + t + d], [w - mid, h - at - t - d]]) motif(x, y, i); });
  band(u * 0.016, col[1]);
  band(u * 0.014, col[4]);
  return m;
}

const inside = {
  medallion(c, x, y, w, h, col, r) {
    c.fillStyle = col[2]; c.fillRect(x, y, w, h);
    const u = Math.min(w, h);
    for (let j = 0; j < 14; j++) for (let i = 0; i < 9; i++) flower(c, x + (i + (j % 2 ? 1 : 0.5)) * w / 9.5, y + (j + 0.5) * h / 14, u * 0.018, col[3], col[1], 4);
    const lobes = (rad, f, n) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU; const k = rad * (1 + 0.09 * Math.cos(a * n)); c.lineTo(x + w / 2 + Math.cos(a) * k * 0.86, y + h / 2 + Math.sin(a) * k * Math.min(1.35, h / w)); } c.fill(); };
    const n = r.pick([8, 10, 12]);
    lobes(u * 0.44, col[1], n); lobes(u * 0.41, col[0], n); lobes(u * 0.29, col[4], n); lobes(u * 0.27, col[1], n); lobes(u * 0.17, col[2], n);
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; flower(c, x + w / 2 + Math.cos(a) * u * 0.3, y + h / 2 + Math.sin(a) * u * 0.35 * Math.min(1.35, h / w), u * 0.045, col[3], col[1], 5); }
    flower(c, x + w / 2, y + h / 2, u * 0.14, col[3], col[0], 8);
    flower(c, x + w / 2, y + h / 2, u * 0.07, col[1], col[4], 6);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      oval(c, x + a * w, y + b * h, u * 0.27, u * 0.27, col[1]); oval(c, x + a * w, y + b * h, u * 0.245, u * 0.245, col[0]); oval(c, x + a * w, y + b * h, u * 0.12, u * 0.12, col[3]); oval(c, x + a * w, y + b * h, u * 0.09, u * 0.09, col[4]);
      c.restore();
    }
  },
  kilim(c, x, y, w, h, col, r) {
    let at = y;
    let last = -1;
    while (at < y + h) {
      const t = Math.min(y + h - at, h * r.range(0.05, 0.12));
      let k = r.int(0, 4);
      if (k === last) k = (k + 1) % 5;
      last = k;
      const f = col[(k + 1) % 5];
      const g = col[(k + 3) % 5];
      c.fillStyle = f; c.fillRect(x, at, w, t + 1);
      const n = Math.round(w / Math.max(t, w * 0.07));
      const q = w / n;
      const kind = r.int(0, 4);
      if (kind === 0) for (let i = 0; i < n; i++) dia(c, x + (i + 0.5) * q, at + t / 2, q * 0.42, t * 0.38, g);
      else if (kind === 1) for (let i = 0; i < n; i++) poly(c, [x + i * q, at + t, x + (i + 0.5) * q, at + t * 0.1, x + (i + 1) * q, at + t], g);
      else if (kind === 2) for (let i = 0; i < n * 2; i++) { c.fillStyle = g; if (i % 2) c.fillRect(x + i * q / 2, at + t * 0.22, q / 2, t * 0.56); }
      else if (kind === 3) { c.strokeStyle = g; c.lineWidth = t * 0.2; c.lineJoin = 'miter'; c.beginPath(); for (let i = 0; i <= n * 2; i++) c.lineTo(x + i * q / 2, at + (i % 2 ? t * 0.25 : t * 0.75)); c.stroke(); }
      c.fillStyle = col[4]; c.fillRect(x, at + t - h * 0.006, w, h * 0.006);
      at += t;
    }
  },
  diamonds(c, x, y, w, h, col, r) {
    c.fillStyle = col[1]; c.fillRect(x, y, w, h);
    const n = r.pick([3, 4, 5]);
    const q = w / n;
    const m = Math.round(h / (q * 1.35));
    const p = h / m;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) for (const o of [0, 0.5]) {
      const X = x + (i + o) * q;
      const Y = y + (j + o) * p;
      const f = o ? col[0] : col[2];
      dia(c, X, Y, q * 0.44, p * 0.44, f); dia(c, X, Y, q * 0.32, p * 0.32, col[1]); dia(c, X, Y, q * 0.22, p * 0.22, o ? col[3] : col[4]); dia(c, X, Y, q * 0.1, p * 0.1, col[1]);
    }
    c.restore();
  },
  flowers(c, x, y, w, h, col, r) {
    c.fillStyle = r.pick([col[1], col[4]]); c.fillRect(x, y, w, h);
    const u = Math.min(w, h);
    const put = [];
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    for (let i = 0; i < 260 && put.length < 34; i++) {
      const k = u * r.range(0.05, 0.12);
      const p = [r.range(x, x + w), r.range(y, y + h), k];
      if (put.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > (q[2] + k) * 1.15)) put.push(p);
    }
    for (const [a, b, k] of put) {
      const t = r() * TAU;
      for (const s of [0, 2.1, 4.2]) { c.save(); c.translate(a, b); c.rotate(t + s); oval(c, k * 1.25, 0, k * 0.5, k * 0.2, col[2]); c.restore(); }
      flower(c, a, b, k, r.pick([col[0], col[3]]), col[1], r.pick([5, 6, 8]));
    }
    c.restore();
  },
  picture(c, x, y, w, h, col, r) {
    const d = r.pick(DRAWINGS);
    c.fillStyle = d.sky[1]; c.fillRect(x, y, w, h);
    const s = new Sheet(false);
    d.draw(s);
    const k = Math.min(w, h) * 0.94;
    if (h > w * 1.2) for (const [t, b] of [[y, 0], [y + h, 1]]) {
      const n = 7;
      for (let i = 0; i < n; i++) flower(c, x + (i + 0.5) * w / n, t + (b ? -1 : 1) * (h - k) * 0.24, w * 0.045, i % 2 ? col[0] : col[3], col[1], 5);
    }
    drawSheet(c, s, x + (w - k) / 2, y + (h - k) / 2, k);
  },
  checks(c, x, y, w, h, col, r) {
    const n = r.pick([4, 5, 6]);
    const q = w / n;
    const m = Math.round(h / q);
    const p = h / m;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const X = x + i * q;
      const Y = y + j * p;
      const odd = (i + j) % 2;
      c.fillStyle = odd ? col[0] : col[1]; c.fillRect(X, Y, q + 1, p + 1);
      if (odd) flower(c, X + q / 2, Y + p / 2, q * 0.28, col[3], col[1], 6);
      else { dia(c, X + q / 2, Y + p / 2, q * 0.36, p * 0.36, col[2]); dia(c, X + q / 2, Y + p / 2, q * 0.18, p * 0.18, col[1]); }
    }
  },
  waves(c, x, y, w, h, col, r) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    const n = r.int(9, 14);
    for (let i = -1; i <= n; i++) {
      c.fillStyle = col[((i + 5) * 2) % 5];
      c.beginPath();
      for (let k = 0; k <= 40; k++) c.lineTo(x + k / 40 * w, y + i / n * h + Math.sin(k / 40 * TAU * 2 + (i % 2) * 0.5) * h * 0.024);
      c.lineTo(x + w, y + h); c.lineTo(x, y + h);
      c.fill();
    }
    c.restore();
  },
};

// Paint a rug filling w by h. look: { style, col, seed }
export function paintRug(c, w, h, { style, col, seed }) {
  const r = makeRng('rug:' + seed);
  c.save();
  if (style === 'round') {
    c.beginPath(); c.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7); c.clip();
    drawSheet(c, mandala('rug' + seed), 0, 0, Math.min(w, h));
    c.lineWidth = w * 0.05; c.strokeStyle = col[4];
    c.beginPath(); c.arc(w / 2, h / 2, w * 0.485, 0, 7); c.stroke();
    c.lineWidth = w * 0.012; c.strokeStyle = col[1];
    c.beginPath(); c.arc(w / 2, h / 2, w * 0.462, 0, 7); c.stroke();
  } else {
    const m = border(c, w, h, col, r);
    inside[style](c, m, m, w - m * 2, h - m * 2, col, r);
  }
  c.restore();
}

export const DIRT = [
  { id: 'mud', name: 'muddy', tint: '#5d4128', blots: '#432c1a' },
  { id: 'dust', name: 'dusty', tint: '#8d8577', blots: '#6b6458' },
  { id: 'algae', name: 'mossy', tint: '#5c6b34', blots: '#3f4c22' },
  { id: 'cocoa', name: 'cocoa', tint: '#4a2c22', blots: '#2f1913' },
];

export function makeLevel(n) {
  const r = makeRng('rugs:' + n);
  const style = n <= STYLES.length ? ['picture', 'kilim', 'medallion', 'round', 'flowers', 'diamonds', 'checks', 'waves'][n - 1] : r.pick(STYLES);
  return {
    style, col: r.pick(RUG_SETS), seed: n, round: style === 'round',
    shape: style === 'round' ? [1, 1] : r.pick([[1, 1.45], [1, 1.35], [1, 1.55]]),
    dirt: r.pick(DIRT), heavy: Math.min(1, 0.55 + n * 0.03), stains: Math.min(2 + Math.floor(n / 3), 6),
    fringe: style !== 'round' && r.chance(0.75),
  };
}

// What lifts what. Every spot is one or two of these, the top one last.
export const CURES = { coffee: 'vinegar', grease: 'soda', gum: 'ice' };
export const WIDE = 300; // a rug's width in its own units

// The work on a rug besides its mud: clumps that need the jet held on them, and
// spots to treat. From level 4 some spots lie on top of another.
export function jobs(level) {
  const r = makeRng('rugjobs:' + level.seed);
  const h = WIDE * level.shape[1];
  const taken = [];
  const place = (edge, gap) => {
    for (let t = 0; ; t++) {
      const p = { x: r.range(edge, WIDE - edge), y: r.range(edge, h - edge) };
      if (level.round && Math.hypot(p.x - WIDE / 2, p.y - h / 2) > WIDE / 2 - edge) continue;
      if (t < 400 && taken.some(q => Math.hypot(q.x - p.x, q.y - p.y) < gap)) continue;
      taken.push(p);
      return p;
    }
  };
  const kinds = r.shuffle(Object.keys(CURES));
  const spots = Array.from({ length: level.stains }, (_, i) => {
    const top = kinds[i % 3];
    const two = level.seed >= 4 && r.chance(0.4);
    return { ...place(44, 72), kinds: two ? [r.pick(kinds.filter(k => k !== top)), top] : [top], seed: r.int(1, 1e6) };
  });
  taken.length = 0;
  const clods = Array.from({ length: Math.min(3 + Math.floor(level.seed / 3), 7) }, () => ({ ...place(34, 62), r: r.range(17, 23), seed: r.int(1, 1e6) }));
  return { spots, clods };
}
