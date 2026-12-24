// Pictures made of plain shapes on a 100 by 100 sheet. The same drawing can be
// read coarsely (stitches) or finely (color by number outlines).
import { makeRng } from '../core/rng.js';

const TAU = Math.PI * 2;

export class Sheet {
  constructor(fine = true) {
    this.fine = fine;
    this.shapes = []; // { color, polys: [[x, y, x, y...]] } painted in order
  }
  add(color, ...polys) { this.shapes.push({ color, polys }); return this; }
  poly(pts, c) { return this.add(c, pts); }
  rect(x, y, w, h, c, r = 0) {
    if (!r) return this.add(c, [x, y, x + w, y, x + w, y + h, x, y + h]);
    const p = [];
    for (const [cx, cy, a] of [[x + w - r, y + r, -TAU / 4], [x + w - r, y + h - r, 0], [x + r, y + h - r, TAU / 4], [x + r, y + r, TAU / 2]]) {
      for (let i = 0; i <= 8; i++) p.push(cx + Math.cos(a + (i / 8) * TAU / 4) * r, cy + Math.sin(a + (i / 8) * TAU / 4) * r);
    }
    return this.add(c, p);
  }
  ell(cx, cy, rx, ry, c, rot = 0) { return this.add(c, ellipse(cx, cy, rx, ry, rot)); }
  // a dark eye: round close up, a neat block of stitches from afar
  eye(cx, cy, rx, ry, c) {
    return this.fine ? this.ell(cx, cy, rx, ry, c) : this.rect(cx - rx * 0.8, cy - ry * 0.85, rx * 1.6, ry * 1.7, c);
  }
  // a wedge of a disc, angles in turns from 3 o'clock, clockwise
  pie(cx, cy, r, a0, a1, c) {
    const p = [];
    const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) * 72));
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * i / n) * TAU;
      p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    p.push(cx, cy);
    return this.add(c, p);
  }
  // a smooth closed curve through the points
  blob(pts, c) { return this.add(c, smooth(pts)); }
  line(pts, w, c) {
    const polys = [];
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, y0, x1, y1] = pts.slice(i, i + 4);
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = -(y1 - y0) / l * w / 2;
      const ny = (x1 - x0) / l * w / 2;
      polys.push([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny]);
    }
    for (let i = 0; i + 1 < pts.length; i += 2) polys.push(ellipse(pts[i], pts[i + 1], w / 2, w / 2, 0, 16));
    return this.add(c, ...polys);
  }
  // a leaf or petal starting at (x, y), pointing along angle (turns), len long
  petal(x, y, angle, len, wid, c, tip = 0.55) {
    const a = angle * TAU;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const p = [];
    const n = 14;
    const half = t => Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(tip))) * wid / 2;
    for (let i = 0; i <= n; i++) { const t = i / n; p.push(x + ux * len * t - uy * half(t), y + uy * len * t + ux * half(t)); }
    for (let i = n; i >= 0; i--) { const t = i / n; p.push(x + ux * len * t + uy * half(t), y + uy * len * t - ux * half(t)); }
    return this.add(c, p);
  }
  heart(cx, cy, s, c) {
    const p = [];
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * TAU;
      p.push(cx + s * Math.sin(t) ** 3, cy - s * (0.8125 * Math.cos(t) - 0.3125 * Math.cos(2 * t) - 0.125 * Math.cos(3 * t) - 0.0625 * Math.cos(4 * t)));
    }
    return this.add(c, p);
  }
  star(cx, cy, r, n, inner, c, rot = -0.25) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (rot + i / (n * 2)) * TAU;
      const k = i % 2 ? inner : r;
      p.push(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
    }
    return this.add(c, p);
  }
}

function ellipse(cx, cy, rx, ry, rot = 0, n = 56) {
  const p = [];
  const c = Math.cos(rot * TAU);
  const s = Math.sin(rot * TAU);
  for (let i = 0; i < n; i++) {
    const x = Math.cos((i / n) * TAU) * rx;
    const y = Math.sin((i / n) * TAU) * ry;
    p.push(cx + x * c - y * s, cy + x * s + y * c);
  }
  return p;
}

function smooth(pts) {
  const n = pts.length / 2;
  const P = i => [pts[((i + n) % n) * 2], pts[((i + n) % n) * 2 + 1]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      for (const j of [0, 1]) {
        out.push(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
      }
    }
  }
  return out;
}

// Paint the shapes into a size by size grid of shape numbers (0 is bare).
export function rasterize(sheet, size) {
  const ids = new Int16Array(size * size);
  const k = size / 100;
  sheet.shapes.forEach((shape, n) => {
    for (const p of shape.polys) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 1; i < p.length; i += 2) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
      const y0 = Math.max(0, Math.ceil(lo * k - 0.5));
      const y1 = Math.min(size - 1, Math.floor(hi * k - 0.5));
      for (let y = y0; y <= y1; y++) {
        const sy = (y + 0.5) / k;
        const xs = [];
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const ya = p[j + 1];
          const yb = p[i + 1];
          if ((ya > sy) !== (yb > sy)) xs.push(p[j] + (sy - ya) / (yb - ya) * (p[i] - p[j]));
        }
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const xa = Math.max(0, Math.ceil(xs[i] * k - 0.5));
          const xb = Math.min(size - 1, Math.floor(xs[i + 1] * k - 0.5));
          if (xb >= xa) ids.fill(n + 1, y * size + xa, y * size + xb + 1);
        }
      }
    }
  });
  return ids;
}

// Coarse version: every cell takes the color most of it is covered by.
export function stitches(sheet, size) {
  const S = 5;
  const big = rasterize(sheet, size * S);
  const colors = [];
  const at = new Map();
  const cells = new Int8Array(size * size).fill(-1);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const votes = new Map();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const id = big[(y * S + j) * size * S + x * S + i];
      if (id) { const c = sheet.shapes[id - 1].color; votes.set(c, (votes.get(c) || 0) + 1); }
    }
    let best = null;
    let most = 0;
    for (const [c, v] of votes) if (v > most) { most = v; best = c; }
    if (best === null) continue;
    if (!at.has(best)) { at.set(best, colors.length); colors.push(best); }
    cells[y * size + x] = at.get(best);
  }
  return { size, cells, colors };
}

const INK = '#33294f';
const WHITE = '#fffaf0';

// Each drawing fills the middle of the sheet; `s.fine` asks for small details.
export const DRAWINGS = [
  { name: 'Strawberry', sky: ['#bfe3ee', '#d8f0f2', '#a3d3e6'], draw(s) {
    s.blob([50, 92, 30, 76, 17, 52, 22, 34, 38, 28, 50, 32, 62, 28, 78, 34, 83, 52, 70, 76], '#e23e57');
    s.blob([50, 92, 60, 84, 70, 76, 83, 52, 78, 34, 72, 32, 74, 50, 64, 72], '#b92a4b');
    s.blob([28, 40, 34, 37, 34, 46, 28, 54, 25, 48], '#f77f86');
    if (s.fine) for (const [x, y] of [[40, 44], [54, 42], [66, 46], [34, 60], [47, 57], [60, 59], [73, 57], [42, 71], [55, 73], [50, 84]]) s.petal(x, y, 0.25, 5, 3, '#ffd86b');
    else for (const [x, y] of [[40, 46], [58, 46], [48, 60], [34, 60], [64, 62], [50, 76]]) s.rect(x, y, 4, 4, '#ffd86b');
    for (const a of [0.42, 0.55, 0.95, 0.08]) s.petal(50, 27, a, 28, 13, '#3f9a5b');
    s.petal(50, 25, 0.25, 19, 12, '#5cb870');
    s.line([50, 28, 52, 12], 5, '#2f7a4a');
  } },
  { name: 'Marmalade cat', sky: ['#cfd6f5', '#e2e6fb', '#b4bfec'], draw(s) {
    s.blob([26, 100, 24, 84, 34, 74, 50, 72, 66, 74, 76, 84, 74, 100], '#ee9443');
    if (s.fine) s.blob([40, 100, 40, 88, 50, 82, 60, 88, 60, 100], WHITE);
    s.poly([18, 14, 46, 32, 20, 52], '#ee9443');
    s.poly([82, 14, 54, 32, 80, 52], '#ee9443');
    s.poly([24, 23, 37, 33, 25, 42], '#f7b3a8');
    s.poly([76, 23, 63, 33, 75, 42], '#f7b3a8');
    s.ell(50, 54, 35, 28, '#ee9443');
    s.poly([44, 26, 56, 26, 50, 42], '#c96a2c');
    s.poly([15, 48, 28, 52, 16, 57], '#c96a2c');
    s.poly([85, 48, 72, 52, 84, 57], '#c96a2c');
    if (s.fine) {
      s.poly([17, 61, 29, 62, 21, 68], '#c96a2c');
      s.poly([83, 61, 71, 62, 79, 68], '#c96a2c');
      s.poly([32, 30, 39, 28, 40, 39], '#c96a2c');
      s.poly([68, 30, 61, 28, 60, 39], '#c96a2c');
    }
    s.ell(43, 67, 10, 8, WHITE);
    s.ell(57, 67, 10, 8, WHITE);
    s.eye(35, 53, 6, 7, INK);
    s.eye(65, 53, 6, 7, INK);
    if (s.fine) { s.ell(33, 50, 2.2, 2.6, WHITE); s.ell(63, 50, 2.2, 2.6, WHITE); }
    s.poly([44, 60, 56, 60, 50, 67], '#e2557b');
    s.rect(30, 80, 40, 6, '#3f9fd1', 3);
    s.ell(50, 86, 5, 5, '#ffd257');
  } },
  { name: 'Toadstools', sky: ['#d5ead0', '#e6f4e0', '#bcdcb8'], draw(s) {
    s.blob([-5, 105, -5, 86, 20, 80, 50, 84, 80, 79, 105, 86, 105, 105], '#5da35f');
    s.blob([38, 88, 41, 62, 40, 50, 60, 50, 59, 62, 62, 88, 50, 91], WHITE);
    s.blob([54, 50, 60, 50, 59, 62, 62, 88, 55, 90, 56, 70], '#e6d3bd');
    s.blob([10, 50, 14, 32, 30, 17, 50, 12, 70, 17, 86, 32, 90, 50, 70, 55, 50, 56, 30, 55], '#dd4a48');
    s.blob([72, 18, 86, 32, 90, 50, 74, 54, 78, 38], '#b2343f');
    s.ell(50, 27, 9, 7, WHITE);
    s.ell(27, 38, 6, 6, WHITE);
    s.ell(70, 41, 7, 5.5, WHITE);
    if (s.fine) { s.ell(47, 45, 5, 3.6, WHITE); s.ell(34, 24, 3.4, 3, WHITE); s.ell(68, 25, 4, 3.4, WHITE); s.ell(17, 48, 3, 2.4, WHITE); }
    s.blob([78, 92, 80, 80, 88, 80, 90, 92], WHITE);
    s.blob([69, 81, 74, 71, 84, 67, 94, 71, 99, 81, 84, 84], '#f08a4b');
    if (s.fine) {
      s.ell(80, 76, 2.6, 2.2, WHITE);
      s.ell(89, 76, 2.6, 2.2, WHITE);
      for (const [x, a] of [[10, 0.7], [16, 0.78], [24, 0.72], [30, 0.8]]) s.petal(x, 90, a, 15, 4.5, '#3c7f4d');
    } else s.petal(18, 92, 0.75, 16, 9, '#3c7f4d');
  } },
  { name: 'Rubber duck', sky: ['#9fd9e6', '#bfe8ef', '#83c8da'], draw(s) {
    s.blob([14, 52, 26, 60, 42, 56, 60, 58, 80, 52, 90, 42, 92, 62, 80, 82, 50, 88, 24, 82], '#ffcf3f');
    if (s.fine) s.blob([36, 14, 44, 5, 46, 14, 54, 11, 46, 19], '#ffcf3f');
    s.ell(36, 36, 22, 21, '#ffcf3f');
    s.blob([44, 66, 58, 60, 76, 60, 72, 74, 56, 78], '#f0a72d');
    s.blob([20, 34, 8, 36, 4, 42, 12, 47, 22, 44], '#f07f3c');
    if (s.fine) s.blob([20, 40, 10, 41, 5, 43, 12, 47, 22, 44], '#cf5c2a');
    s.eye(32, 31, 4.6, 5.4, INK);
    if (s.fine) { s.ell(30.6, 29, 1.7, 1.9, WHITE); s.ell(42, 41, 5, 3.4, '#ffb0a0'); }
    s.blob([-5, 82, 12, 78, 28, 84, 46, 79, 64, 84, 82, 78, 105, 83, 105, 105, -5, 105], '#3f9fd1');
    s.blob([-5, 92, 14, 88, 34, 94, 56, 88, 78, 94, 105, 89, 105, 105, -5, 105], '#2b7bb0');
    if (s.fine) { s.ell(80, 24, 7, 7, WHITE); s.ell(92, 12, 4, 4, WHITE); s.ell(70, 12, 3, 3, WHITE); }
  } },
  { name: 'Windowsill cactus', sky: ['#fbd9c0', '#fde7d6', '#f6c3a2'], draw(s) {
    s.rect(-2, 86, 104, 16, '#a9713f');
    s.blob([36, 66, 34, 34, 38, 18, 50, 12, 62, 18, 66, 34, 64, 66], '#4fa568');
    s.blob([54, 13, 62, 18, 66, 34, 64, 66, 56, 66, 58, 36], '#35814f');
    s.line([38, 48, 22, 48, 22, 32], 11, '#4fa568');
    s.line([64, 42, 80, 42, 80, 26], 11, '#35814f');
    s.ell(50, 12, 8, 6, '#ef6f8e');
    if (s.fine) {
      for (const [x, y] of [[44, 26], [44, 38], [44, 50], [52, 32], [52, 44], [52, 56], [60, 28], [60, 50], [22, 40], [80, 34]]) s.star(x, y, 2.8, 4, 1, '#fdf3c4');
      for (const a of [0.55, 0.65, 0.75, 0.85, 0.95]) s.petal(50, 13, a, 11, 6, '#ef6f8e');
      s.ell(50, 12, 3, 2.6, '#ffd257');
      s.ell(22, 25, 4, 3.4, '#ef6f8e');
    }
    s.poly([30, 68, 70, 68, 65, 92, 35, 92], '#d9643f');
    s.rect(27, 62, 46, 10, '#ee8659', 2);
    s.poly([32.7, 78, 67.3, 78, 66.3, 84, 33.7, 84], '#ffd257');
  } },
  { name: 'Sunflower', sky: ['#a9d6f0', '#c6e5f6', '#8cc5e6'], draw(s) {
    s.line([50, 50, 51, 104], 6, '#3f8d4e');
    s.petal(51, 88, 0.9, 32, 17, '#57ad63');
    s.petal(50, 94, 0.58, 32, 17, '#57ad63');
    const n = s.fine ? 14 : 10;
    for (let i = 0; i < n; i++) s.petal(50, 42, i / n + 0.5 / n, 39, 17, '#f29a2e');
    for (let i = 0; i < n; i++) s.petal(50, 42, i / n, 36, 15, '#ffcb3d');
    s.ell(50, 42, 17, 17, '#7d4a2d');
    s.ell(50, 42, 10, 10, '#5b321f');
    if (s.fine) for (let i = 0; i < 10; i++) s.ell(50 + Math.cos(i / 10 * TAU) * 13.5, 42 + Math.sin(i / 10 * TAU) * 13.5, 1.9, 1.9, '#d99348');
  } },
  { name: 'Little fish', sky: ['#7fcbe0', '#9fdaea', '#64b8d2'], draw(s) {
    s.poly([70, 50, 96, 26, 92, 50, 96, 74], '#e2557b');
    s.blob([36, 30, 48, 12, 66, 20, 66, 34], '#e2557b');
    s.blob([42, 70, 50, 86, 62, 82, 62, 68], '#e2557b');
    s.blob([8, 52, 20, 34, 42, 25, 64, 32, 80, 50, 64, 68, 42, 75, 20, 68], '#ffb53c');
    s.blob([37, 26, 47, 25.5, 50, 50, 46, 74.5, 36, 74, 41, 50], WHITE);
    s.blob([60, 30, 68, 35, 71, 50, 68, 65, 60, 70, 64, 50], WHITE);
    s.ell(24, 46, 6.5, 6.5, WHITE);
    s.eye(23, 46, 4, 4.4, INK);
    if (s.fine) {
      s.petal(52, 52, 0.02, 14, 12, '#ee8b2b');
      s.line([12, 59, 18, 61], 2, INK);
      s.ell(10, 24, 4, 4, WHITE);
      s.ell(17, 13, 3, 3, WHITE);
      s.ell(7, 10, 2.4, 2.4, WHITE);
      for (const [x, h] of [[12, 26], [20, 18], [82, 20], [90, 28]]) s.petal(x, 102, 0.75, h, 7, '#3c9c78');
    }
    s.blob([-4, 104, -4, 94, 24, 90, 56, 95, 84, 90, 104, 95, 104, 104], '#f0d49a');
  } },
  { name: 'Butterfly', sky: ['#f8d5dd', '#fce6ea', '#f1bcc9'], draw(s) {
    for (const m of [1, -1]) {
      const f = pts => pts.map((v, i) => (i % 2 ? v : 50 + (v - 50) * m));
      s.blob(f([52, 46, 62, 20, 80, 10, 94, 18, 92, 40, 76, 54, 58, 54]), '#5468c9');
      s.blob(f([52, 54, 70, 54, 86, 64, 84, 82, 70, 90, 58, 78]), '#8a6bd1');
      s.blob(f([60, 44, 68, 26, 80, 19, 87, 25, 84, 38, 72, 47]), '#6fc3e8');
      s.blob(f([60, 62, 72, 62, 78, 70, 74, 80, 64, 76]), '#ffc94d');
      if (s.fine) {
        s.ell(50 + 26 * m, 32, 4, 5, '#fff3d6');
        s.ell(50 + 20 * m, 70, 3, 3.6, '#e2557b');
        s.ell(50 + 40 * m, 17, 2.2, 2.2, WHITE);
        s.line(f([51, 26, 56, 14, 62, 9]), 1.8, INK);
        s.eye(50 + 12.5 * m, 8.5, 2.2, 2.2, INK);
      }
    }
    s.blob([50, 24, 54, 32, 53.5, 60, 50, 84, 46.5, 60, 46, 32], INK);
  } },
  { name: 'Rainbow', sky: ['#a8d8f2', '#c3e5f8', '#8dc8ea'], draw(s) {
    ['#e2557b', '#f28a45', '#ffd257', '#5cb870', '#3f9fd1', '#8a6bd1'].forEach((c, i) => s.pie(50, 76, 46 - i * 6, 0.5, 1, c));
    s.pie(50, 76, 10, 0.5, 1, '#c3e5f8');
    for (const x of [13, 87]) {
      s.ell(x - 9, 79, 10, 8, WHITE);
      s.ell(x + 8, 79, 10, 8, WHITE);
      s.ell(x, 73, 11, 10, WHITE);
    }
    s.blob([-4, 104, -4, 92, 26, 86, 60, 91, 104, 85, 104, 104], '#6cba6d');
    if (s.fine) for (const [x, y] of [[20, 95], [38, 94], [58, 97], [78, 93]]) {
      for (let i = 0; i < 5; i++) s.ell(x + Math.cos(i / 5 * TAU) * 2.6, y + Math.sin(i / 5 * TAU) * 2.6, 2, 2, '#fff3d6');
      s.ell(x, y, 1.7, 1.7, '#ffd257');
    }
  } },
  { name: 'Whale', sky: ['#cfe9f5', '#e0f2fa', '#b5dcee'], draw(s) {
    if (s.fine) {
      s.petal(38, 34, 0.68, 22, 9, '#8fd2ea');
      s.petal(38, 34, 0.82, 22, 9, '#8fd2ea');
      s.petal(38, 34, 0.75, 18, 7, '#6fbfe0');
    } else {
      s.line([38, 32, 38, 18], 4, '#6fbfe0');
      s.line([28, 14, 38, 18, 48, 14], 5, '#6fbfe0');
    }
    s.blob([78, 52, 74, 34, 62, 26, 80, 26, 86, 34, 92, 26, 102, 30, 94, 44, 90, 58], '#3d6db5');
    s.blob([8, 62, 14, 44, 34, 34, 58, 40, 74, 54, 92, 52, 84, 74, 60, 86, 28, 84, 12, 76], '#3d6db5');
    s.blob([10, 70, 28, 72, 52, 72, 66, 82, 46, 87, 24, 83], '#e6f0f7');
    if (s.fine) {
      for (const y of [75, 79]) s.line([20, y, 54, y + 1], 1.2, '#9db9d6');
      s.ell(32, 65, 3.4, 2.4, '#f39bb0');
    }
    s.blob([44, 68, 58, 68, 62, 84, 50, 82], '#2c5494');
    s.eye(25, 58, 3.8, 4.4, INK);
    s.blob([-5, 90, 12, 86, 30, 91, 50, 87, 70, 92, 88, 87, 105, 91, 105, 105, -5, 105], '#58b7c9');
  } },
  { name: 'Cottage', sky: ['#fbe1b8', '#fdeccf', '#f6d29a'], draw(s) {
    s.ell(84, 18, 9, 9, '#ff9d5c');
    s.blob([-5, 105, -5, 72, 20, 62, 50, 68, 80, 60, 105, 70, 105, 105], '#7cc07a');
    s.rect(64, 20, 9, 18, '#b5564a');
    s.rect(22, 48, 56, 38, WHITE);
    s.poly([12, 50, 32, 20, 68, 20, 88, 50], '#d9574f');
    if (s.fine) {
      s.poly([15, 45.5, 18.3, 40.5, 81.7, 40.5, 85, 45.5], '#b8414a');
      s.poly([22, 35, 25.3, 30, 74.7, 30, 78, 35], '#b8414a');
      for (const x of [22, 47, 73]) s.rect(x, 50, 4, 36, '#8b5a3c');
    }
    s.rect(43, 60, 14, 26, '#4a78b0', s.fine ? 5 : 0);
    s.rect(28, 56, 11, 12, '#8fd2ea');
    s.rect(61, 56, 11, 12, '#8fd2ea');
    if (s.fine) {
      for (const x of [28, 61]) {
        s.line([x + 5.5, 56, x + 5.5, 68], 1.3, '#8b5a3c');
        s.line([x, 62, x + 11, 62], 1.3, '#8b5a3c');
        s.rect(x - 1, 68, 13, 4, '#8b5a3c');
        for (const d of [1, 5.5, 10]) s.ell(x + d, 67.5, 2.4, 2.2, '#ef6f8e');
      }
      s.ell(53.5, 74, 1.4, 1.4, '#ffd257');
      for (const [x, y, r] of [[70, 12, 4], [77, 7, 3]]) s.ell(x, y, r, r * 0.8, WHITE);
    }
    s.blob([42, 86, 58, 86, 68, 105, 32, 105], '#e9cf9f');
    s.ell(12, 82, 10, 9, '#3f8d4e');
    s.ell(90, 83, 11, 10, '#3f8d4e');
    if (s.fine) for (const [x, y] of [[8, 80], [15, 78], [13, 86], [86, 80], [93, 80], [90, 87]]) s.ell(x, y, 2.2, 2.2, '#ffd257');
  } },
  { name: 'Tulips', sky: ['#fbeab4', '#fdf3cf', '#f5da8d'], draw(s) {
    for (const [x, y] of [[24, 40], [76, 38], [50, 28]]) s.line([x, y, x + (50 - x) * 0.4, 104], 4.5, '#3f8d4e');
    for (const [x, a, l] of [[34, 0.64, 40], [40, 0.71, 52], [62, 0.8, 52], [66, 0.88, 40]]) s.petal(x, 104, a, l, 12, a < 0.75 ? '#57ad63' : '#3f8d4e');
    for (const [x, y, c, d] of [[24, 36, '#ef6f8e', '#cc4870'], [76, 34, '#8a6bd1', '#6549ad'], [50, 24, '#ee5a4a', '#bd3b3f']]) {
      s.petal(x, y + 14, 0.68, 32, 15, d, 0.45);
      s.petal(x, y + 14, 0.82, 32, 15, d, 0.45);
      s.petal(x, y + 15, 0.75, 31, 19, c, 0.42);
    }
  } },
  { name: 'Sleepy moon', sky: ['#2f3a74', '#3a478a', '#27305f'], draw(s) {
    s.ell(52, 46, 36, 36, '#ffdf7e');
    s.ell(66, 38, 29, 29, '#3a478a');
    if (s.fine) {
      s.ell(24, 52, 3.5, 3.5, '#f3c14e');
      s.ell(34, 70, 4.5, 3.8, '#f3c14e');
      s.ell(27, 34, 2.6, 2.6, '#f3c14e');
      s.line([30, 44, 33, 46, 36, 45], 1.5, INK);
      s.ell(33, 55, 3.4, 2.3, '#f7a08a');
    }
    for (const [x, y, r] of [[70, 34, 9], [84, 58, 6], [54, 14, 5]]) s.star(x, y, r, 5, r * 0.45, '#fff3d6');
    if (s.fine) for (const [x, y] of [[12, 14], [90, 14], [60, 52], [90, 36], [8, 60]]) s.star(x, y, 3, 4, 1, '#fff3d6');
    s.ell(26, 90, 20, 12, '#cfd6f5');
    s.ell(50, 86, 18, 15, WHITE);
    s.ell(74, 91, 20, 12, '#cfd6f5');
    s.rect(-2, 93, 104, 10, WHITE);
  } },
  { name: 'Double scoop', sky: ['#c8f0e2', '#dcf7ed', '#aee3d0'], draw(s) {
    s.poly([30, 56, 70, 56, 50, 100], '#dfa25a');
    if (s.fine) for (const [a, b, c, d] of [[38, 56, 57, 85], [52, 56, 63.5, 70.5], [62, 56, 43, 85], [48, 56, 36.5, 70.5]]) s.line([a, b, c, d], 1.8, '#b97a38');
    s.ell(50, 44, 24, 18, '#f58fa8');
    s.blob([26, 48, 32, 60, 38, 54, 45, 64, 52, 55, 60, 62, 66, 54, 74, 50, 70, 38, 30, 38], '#f58fa8');
    s.ell(50, 26, 20, 17, '#fff0cf');
    s.blob([30, 28, 35, 40, 41, 35, 48, 43, 55, 36, 62, 41, 70, 28, 60, 14, 40, 14], '#fff0cf');
    s.ell(50, 9, 6.5, 6.5, '#d6304f');
    if (s.fine) {
      s.line([50, 4, 56, -2], 1.5, '#3f8d4e');
      [['#3f9fd1', 40, 22, 0.1], ['#e2557b', 52, 19, 0.3], ['#57b487', 61, 27, 0.2], ['#8a6bd1', 45, 31, 0.4], ['#f28a45', 56, 32, 0.05]].forEach(([c, x, y, a]) => s.petal(x, y, a, 6, 2.8, c));
      s.ell(37, 45, 2.5, 2.5, '#d9607f');
      s.ell(50, 50, 2.5, 2.5, '#d9607f');
      s.ell(63, 46, 2.5, 2.5, '#d9607f');
    }
    s.rect(28, 56, 44, 6, '#b97a38', 2);
  } },
  { name: 'Garden snail', sky: ['#d9efc6', '#e8f6db', '#c2e2a8'], draw(s) {
    s.blob([-5, 105, -5, 86, 30, 82, 70, 85, 105, 82, 105, 105], '#62ab5c');
    s.blob([6, 86, 10, 74, 16, 50, 22, 46, 28, 52, 30, 70, 60, 76, 92, 84, 88, 90, 40, 91], '#f3c98f');
    s.line([18, 50, 12, 34], 3.2, '#f3c98f');
    s.line([25, 50, 28, 34], 3.2, '#f3c98f');
    s.eye(12, 33, 3.6, 3.6, INK);
    s.eye(28, 33, 3.6, 3.6, INK);
    s.ell(60, 52, 31, 30, '#c25e8a');
    s.ell(60, 53, 23, 22, '#f2a0b9');
    s.ell(60, 54, 15.5, 14.5, '#c25e8a');
    s.ell(60, 54, 8, 7.5, '#ffd9a0');
    if (s.fine) {
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU;
        s.line([60 + Math.cos(a) * 24, 53 + Math.sin(a) * 23, 60 + Math.cos(a) * 30, 52 + Math.sin(a) * 29], 1.2, '#8f3c63');
      }
      s.line([11, 68, 16, 70], 1.5, INK);
      s.ell(20, 62, 3, 2.2, '#f0907e');
      for (const [x, a] of [[78, 0.72], [84, 0.77], [90, 0.8]]) s.petal(x, 98, a, 14, 4.5, '#3f8d4e');
    }
  } },
  { name: 'Penguin', sky: ['#bfe0f3', '#d7edf9', '#a2d0ea'], draw(s) {
    s.blob([-5, 105, -5, 88, 30, 84, 70, 88, 105, 84, 105, 105], WHITE);
    s.ell(38, 92, 11, 5, '#f39a3d');
    s.ell(62, 92, 11, 5, '#f39a3d');
    s.blob([50, 6, 68, 12, 76, 30, 80, 60, 74, 84, 50, 91, 26, 84, 20, 60, 24, 30, 32, 12], '#37406e');
    s.petal(24, 44, 0.33, 36, 13, '#28305a');
    s.petal(76, 44, 0.17, 36, 13, '#28305a');
    s.blob([50, 44, 66, 50, 70, 68, 62, 84, 50, 87, 38, 84, 30, 68, 34, 50], WHITE);
    s.ell(41, 32, 11, 12, WHITE);
    s.ell(59, 32, 11, 12, WHITE);
    s.eye(42, 31, 4, 5, INK);
    s.eye(58, 31, 4, 5, INK);
    s.poly([42, 38, 58, 38, 50, 48], '#f39a3d');
    s.blob([26, 48, 50, 54, 74, 48, 75, 57, 50, 62, 25, 57], '#e2557b');
    s.poly([56, 58, 68, 56, 70, 76, 60, 78], '#e2557b');
    if (s.fine) {
      s.poly([57.5, 64, 68.5, 62, 69, 67, 58.5, 69], '#ffd257');
      for (const x of [34, 50, 64]) s.poly([x, 50.5, x + 5, 51, x + 4, 60, x - 1, 60], '#ffd257');
      s.ell(32, 38, 3, 2, '#f7a6a0');
      s.ell(68, 38, 3, 2, '#f7a6a0');
      for (const [x, y] of [[10, 14], [90, 20], [8, 44], [92, 52], [14, 72]]) s.star(x, y, 4, 6, 1.5, WHITE);
    }
  } },
  { name: 'Tree frog', sky: ['#c4ebd0', '#d9f4e0', '#a9dcb9'], draw(s) {
    s.blob([-4, 92, 22, 80, 78, 80, 104, 92, 78, 101, 22, 101], '#3a8f6b');
    s.blob([14, 88, 12, 70, 24, 60, 76, 60, 88, 70, 86, 88, 66, 92, 34, 92], '#55ad4a');
    s.ell(28, 26, 14, 14, '#74c95c');
    s.ell(72, 26, 14, 14, '#74c95c');
    s.blob([50, 24, 74, 28, 88, 46, 82, 64, 50, 72, 18, 64, 12, 46, 26, 28], '#74c95c');
    s.blob([50, 58, 70, 58, 72, 82, 50, 90, 28, 82, 30, 58], '#f4f1b8');
    s.blob([14, 52, 50, 58, 86, 52, 80, 66, 50, 73, 20, 66], '#74c95c');
    s.ell(28, 25, 9, 9, WHITE);
    s.ell(72, 25, 9, 9, WHITE);
    s.eye(30, 26, 5, 6, INK);
    s.eye(70, 26, 5, 6, INK);
    s.line([28, 51, 38, 56, 50, 58, 62, 56, 72, 51], 2.8, '#33713a');
    s.ell(20, 50, 5, 3.5, '#f5938c');
    s.ell(80, 50, 5, 3.5, '#f5938c');
    if (s.fine) {
      s.ell(28, 23, 1.8, 2, WHITE);
      s.ell(68, 23, 1.8, 2, WHITE);
      s.ell(46, 44, 1.2, 1.2, '#33713a');
      s.ell(54, 44, 1.2, 1.2, '#33713a');
      s.ell(50, 33, 4, 2.6, '#55ad4a');
      s.ell(42, 36, 2.4, 1.9, '#55ad4a');
      s.ell(59, 36, 2.4, 1.9, '#55ad4a');
      for (const x of [24, 32, 68, 76]) s.ell(x, 90, 4, 3.5, '#74c95c');
      for (let i = 0; i < 7; i++) s.petal(88, 88, 0.55 + i * 0.066, 12, 5, i % 2 ? '#f9c3d2' : '#ef8bab');
    }
  } },
  { name: 'Autumn fox', sky: ['#f7d9a8', '#fbe7c6', '#f0c783'], draw(s) {
    s.blob([-5, 105, -5, 90, 40, 86, 105, 90, 105, 105], '#b7793c');
    s.blob([66, 90, 92, 88, 98, 66, 88, 48, 82, 62, 70, 72], '#e2703a');
    s.blob([82, 60, 88, 48, 97, 62, 90, 64], WHITE);
    s.blob([32, 92, 30, 72, 40, 62, 62, 62, 74, 76, 72, 92], '#e2703a');
    s.blob([44, 92, 42, 74, 50, 66, 58, 74, 56, 92], WHITE);
    s.poly([16, 10, 42, 26, 22, 44], '#e2703a');
    s.poly([84, 10, 58, 26, 78, 44], '#e2703a');
    s.poly([21, 17, 34, 26, 24, 36], INK);
    s.poly([79, 17, 66, 26, 76, 36], INK);
    s.blob([50, 20, 72, 24, 84, 42, 72, 60, 50, 74, 28, 60, 16, 42, 28, 24], '#e2703a');
    s.blob([16, 43, 32, 44, 44, 56, 50, 74, 32, 63], WHITE);
    s.blob([84, 43, 68, 44, 56, 56, 50, 74, 68, 63], WHITE);
    s.eye(36, 42, 4.4, 5.4, INK);
    s.eye(64, 42, 4.4, 5.4, INK);
    s.eye(50, 70, 5.5, 4.5, INK);
    if (s.fine) {
      s.ell(34.8, 40, 1.5, 1.7, WHITE);
      s.ell(62.8, 40, 1.5, 1.7, WHITE);
      s.poly([46, 21, 54, 21, 50, 38], '#f2935c');
      for (const [x, y, a, c] of [[10, 95, 0.9, '#d9413d'], [22, 92, 0.1, '#ffc94d'], [82, 97, 0.6, '#d9413d'], [92, 93, 0.8, '#ffc94d'], [8, 60, 0.15, '#d9413d'], [90, 26, 0.4, '#ffc94d']]) s.petal(x, y, a, 11, 6, c);
    }
  } },
  { name: 'Bumblebee', sky: ['#bfe6f5', '#d7f1fa', '#a3d8ee'], draw(s) {
    s.ell(42, 30, 13, 22, '#eef7ff', -0.06);
    s.ell(64, 28, 14, 23, '#d5eafb', 0.07);
    s.ell(52, 58, 34, 24, '#ffc83a');
    s.blob([44, 34.5, 55, 34, 58, 58, 55, 82, 44, 81.5, 47, 58], INK);
    s.blob([66, 36, 74, 40, 78, 58, 74, 76, 66, 80, 69, 58], INK);
    s.poly([84, 52, 97, 58, 84, 64], INK);
    s.eye(28, 52, 4.5, 5.5, INK);
    s.ell(22, 64, 4.5, 3.2, '#f5938c');
    s.line([26, 38, 18, 24], 2.6, INK);
    s.line([33, 36, 30, 20], 2.6, INK);
    s.eye(17, 23, 3.5, 3.5, INK);
    s.eye(30, 19, 3.5, 3.5, INK);
    if (s.fine) {
      s.ell(26.5, 50, 1.5, 1.8, WHITE);
      s.line([25, 67, 29, 70, 34, 69], 1.6, INK);
      for (const [x, y] of [[14, 90], [42, 95], [84, 92]]) {
        for (let i = 0; i < 6; i++) s.petal(x, y, i / 6, 9, 6, '#ef6f8e');
        s.ell(x, y, 3, 3, '#ffd257');
      }
    } else for (const x of [14, 82]) { s.ell(x, 92, 8, 7, '#ef6f8e'); s.ell(x, 92, 3, 3, '#ffd257'); }
  } },
  { name: 'Pumpkin', sky: ['#e2d3f0', '#eee4f7', '#cfbae5'], draw(s) {
    s.blob([-5, 105, -5, 86, 50, 82, 105, 86, 105, 105], '#8a6bd1');
    s.line([51, 30, 55, 12, 64, 8], 7, '#4b8a4a');
    s.ell(24, 58, 19, 27, '#d9652a');
    s.ell(76, 58, 19, 27, '#d9652a');
    s.ell(36, 58, 18, 30, '#ee7f33');
    s.ell(64, 58, 18, 30, '#ee7f33');
    s.ell(50, 59, 14, 31, '#ff9a47');
    s.petal(52, 26, 0.98, 32, 17, '#5cb870');
    if (s.fine) {
      s.line([50, 28, 40, 18, 30, 22, 26, 14, 18, 17], 2, '#4b8a4a');
      s.line([54, 26, 80, 22], 1.3, '#3f8d4e');
      s.ell(44, 46, 2.5, 8, '#ffc07f');
      s.ell(24, 46, 2.5, 7, '#f08a4b');
      for (const [x, y, a, c] of [[12, 92, 0.05, '#ffc94d'], [80, 94, 0.55, '#e2557b'], [40, 96, 0, '#ffc94d']]) s.petal(x, y, a, 13, 7, c);
    }
  } },
  { name: 'Watermelon', sky: ['#fde3a7', '#feeec6', '#f8d483'], draw(s) {
    s.pie(50, 26, 47, 0, 0.5, '#2f8a52');
    s.pie(50, 26, 41, 0, 0.5, '#c9ecb0');
    s.pie(50, 26, 37, 0, 0.5, '#ef4d63');
    if (s.fine) s.pie(50, 26, 22, 0, 0.5, '#f7717f');
    if (s.fine) for (const [x, y] of [[28, 36], [40, 34], [52, 38], [64, 34], [74, 37], [34, 48], [47, 50], [60, 49], [42, 58], [55, 58]]) s.petal(x, y - 3, 0.25, 6, 4, INK);
    else for (const [x, y] of [[28, 36], [48, 38], [68, 36], [38, 50], [58, 50]]) s.rect(x, y, 4.5, 6, INK);
    s.blob([-5, 105, -5, 84, 30, 80, 70, 84, 105, 80, 105, 105], '#6fc3e8');
    if (s.fine) for (const [x, y] of [[14, 92], [50, 92], [86, 92]]) s.line([x - 8, y, x - 4, y - 2, x, y, x + 4, y + 2, x + 8, y], 1.8, WHITE);
  } },
  { name: 'Avocado pair', sky: ['#fbd3cb', '#fde4df', '#f5bbb0'], draw(s) {
    for (const [x, m] of [[30, -1], [70, 1]]) {
      const f = pts => pts.map((v, i) => (i % 2 ? v : x + v * m));
      s.blob(f([0, 12, 11, 20, 17, 44, 26, 62, 20, 84, 0, 92, -20, 84, -26, 62, -17, 44, -11, 20]), '#3b7a46');
      s.blob(f([0, 18, 8, 25, 12, 46, 20, 62, 15, 79, 0, 86, -15, 79, -20, 62, -12, 46, -8, 25]), '#cfe48a');
      s.blob(f([0, 25, 5, 32, 8, 48, 14, 62, 10, 75, 0, 80, -10, 75, -14, 62, -8, 48, -5, 32]), '#eef3b4');
    }
    s.ell(30, 64, 11, 11, '#9a5a33');
    s.ell(70, 64, 11, 11, '#d5cf7c');
    if (s.fine) {
      s.ell(27, 60, 3.5, 3, '#c07f4f');
      for (const x of [30, 70]) {
        s.eye(x - 5, 43, 1.9, 2.5, INK);
        s.eye(x + 5, 43, 1.9, 2.5, INK);
        s.line([x - 3, 49, x, 51, x + 3, 49], 1.5, INK);
        s.ell(x - 9, 48, 2.2, 1.6, '#f5938c');
        s.ell(x + 9, 48, 2.2, 1.6, '#f5938c');
      }
      s.heart(50, 16, 8, '#e2557b');
    }
  } },
  { name: 'Cherries', sky: ['#d3ecf4', '#e4f5fa', '#bbdfeb'], draw(s) {
    s.line([32, 60, 40, 34, 58, 12], 3.6, '#5a8a3c');
    s.line([70, 64, 68, 36, 58, 12], 3.6, '#5a8a3c');
    s.petal(57, 13, 0.06, 36, 18, '#57ad63');
    s.petal(56, 13, 0.47, 34, 17, '#3f8d4e');
    s.ell(30, 70, 21, 20, '#d6304f');
    s.ell(71, 74, 20, 19, '#d6304f');
    s.blob([30, 90, 44, 86, 51, 72, 47, 58, 44, 74, 34, 84], '#a51f43');
    s.blob([71, 93, 84, 89, 91, 76, 87, 63, 84, 78, 74, 87], '#a51f43');
    s.ell(22, 63, 5, 6, '#f78a98', 0.1);
    s.ell(63, 67, 5, 6, '#f78a98', 0.1);
    if (s.fine) { s.line([58, 14, 88, 25], 1.2, '#3f8d4e'); s.line([55, 14, 26, 19], 1.2, '#2c6b3a'); }
  } },
  { name: 'Night owl', sky: ['#39407c', '#454d92', '#2f3568'], draw(s) {
    s.rect(-2, 84, 104, 9, '#7a4d33', 3);
    s.poly([22, 6, 44, 20, 24, 34], '#96603c');
    s.poly([78, 6, 56, 20, 76, 34], '#96603c');
    s.blob([50, 14, 74, 18, 82, 42, 78, 72, 50, 90, 22, 72, 18, 42, 26, 18], '#96603c');
    s.blob([50, 48, 66, 54, 66, 74, 50, 86, 34, 74, 34, 54], '#e9c596');
    if (s.fine) for (const [y, xs] of [[60, [42, 50, 58]], [67, [38, 46, 54, 62]], [74, [42, 50, 58]]]) for (const x of xs) s.petal(x, y - 3, 0.25, 7, 6, '#c08a56');
    s.blob([18, 42, 26, 46, 32, 62, 28, 78, 18, 66], '#6f4229');
    s.blob([82, 42, 74, 46, 68, 62, 72, 78, 82, 66], '#6f4229');
    s.ell(36, 36, 14, 14, '#ffe9b8');
    s.ell(64, 36, 14, 14, '#ffe9b8');
    s.eye(37, 36, 8, 8, INK);
    s.eye(63, 36, 8, 8, INK);
    s.poly([44, 40, 56, 40, 50, 52], '#f39a3d');
    s.ell(41, 87, 5, 4, '#f39a3d');
    s.ell(59, 87, 5, 4, '#f39a3d');
    if (s.fine) {
      s.ell(34, 33, 2.6, 2.6, WHITE);
      s.ell(60, 33, 2.6, 2.6, WHITE);
      s.ell(88, 14, 7, 7, '#ffdf7e');
      for (const [x, y] of [[8, 16], [10, 48], [92, 38], [90, 66]]) s.star(x, y, 3.5, 4, 1.1, '#ffdf7e');
      s.petal(6, 86, 0.8, 14, 7, '#57ad63');
      s.petal(94, 86, 0.7, 14, 7, '#57ad63');
    }
  } },
  { name: 'Afternoon tea', sky: ['#f9d3dd', '#fce5eb', '#f2bccb'], draw(s) {
    s.rect(-2, 82, 104, 22, '#8fc1b5');
    s.ell(48, 84, 40, 7, WHITE);
    s.ell(48, 83, 28, 4, '#d4e3f0');
    s.ell(82, 52, 13, 14, '#4f86c6');
    s.ell(82, 52, 6.5, 8, '#f9d3dd');
    s.blob([14, 38, 82, 38, 78, 62, 66, 80, 48, 83, 30, 80, 18, 62], '#4f86c6');
    s.ell(48, 38, 34, 7.5, WHITE);
    s.ell(48, 39, 29, 5, '#b8683a');
    if (s.fine) {
      for (const [x, y] of [[32, 60], [48, 66], [64, 60]]) {
        for (let i = 0; i < 6; i++) s.petal(x, y, i / 6, 8, 5.5, WHITE);
        s.ell(x, y, 2.6, 2.6, '#ffd257');
      }
      s.blob([36, 28, 30, 20, 36, 12, 33, 4, 40, 12, 36, 20], WHITE);
      s.blob([52, 28, 46, 20, 52, 12, 49, 4, 56, 12, 52, 20], WHITE);
      s.rect(6, 92, 20, 5, '#e9b872', 2);
      s.rect(72, 91, 20, 5, '#e9b872', 2);
    } else {
      s.line([36, 26, 32, 18, 36, 10], 4, WHITE);
      s.line([56, 26, 52, 18, 56, 10], 4, WHITE);
      s.rect(18, 54, 60, 6, '#ffd257');
    }
  } },
  { name: 'Hot air balloon', sky: ['#a9dcf5', '#c4e8fa', '#8dccec'], draw(s) {
    s.ell(16, 70, 14, 7, WHITE);
    s.ell(26, 66, 11, 8, WHITE);
    s.ell(86, 30, 12, 6, WHITE);
    s.ell(78, 27, 9, 7, WHITE);
    s.line([38, 64, 44, 80], 1.8, '#8b5a3c');
    s.line([62, 64, 56, 80], 1.8, '#8b5a3c');
    s.blob([50, 6, 74, 14, 82, 36, 70, 56, 58, 70, 42, 70, 30, 56, 18, 36, 26, 14], '#e2557b');
    s.blob([50, 6, 66, 14, 71, 36, 63, 56, 55, 70, 45, 70, 37, 56, 29, 36, 34, 14], '#ffd257');
    s.blob([50, 6, 56, 14, 59, 36, 56, 56, 52, 70, 48, 70, 44, 56, 41, 36, 44, 14], '#3f9fd1');
    if (s.fine) {
      for (let i = 0; i < 6; i++) s.pie(22.5 + i * 11, 36, 5.5, 0, 0.5, WHITE);
      s.rect(42, 67, 16, 4, '#8a6bd1', 1.5);
    }
    s.rect(42, 79, 16, 13, '#b97a45', 2);
    s.rect(41, 78, 18, 4, '#8b5a3c', 1.5);
    s.blob([-5, 105, -5, 95, 24, 90, 50, 95, 80, 90, 105, 95, 105, 105], '#6cba6d');
    if (s.fine) { s.line([42, 86, 58, 86], 1.2, '#8b5a3c'); s.line([50, 82, 50, 92], 1.2, '#8b5a3c'); }
  } },
  { name: 'Sea turtle', sky: ['#66c2cf', '#80d0da', '#50b0c0'], draw(s) {
    s.petal(34, 40, 0.62, 38, 16, '#5cb27a');
    s.petal(66, 40, 0.88, 38, 16, '#5cb27a');
    s.petal(36, 70, 0.4, 26, 13, '#5cb27a');
    s.petal(64, 70, 0.1, 26, 13, '#5cb27a');
    s.ell(50, 16, 11, 13, '#5cb27a');
    s.ell(50, 54, 29, 32, '#3f7d56');
    s.ell(50, 54, 24, 27, '#c9a14c');
    s.poly([50, 38, 62, 46, 62, 62, 50, 70, 38, 62, 38, 46], '#8a6a2f');
    if (s.fine) {
      s.poly([50, 41.5, 59.5, 48, 59.5, 60, 50, 66.5, 40.5, 60, 40.5, 48], '#e3c06a');
      for (const [a, b, c, d] of [[50, 38, 50, 27], [62, 46, 71, 40], [62, 62, 71, 68], [50, 70, 50, 81], [38, 62, 29, 68], [38, 46, 29, 40]]) s.line([a, b, c, d], 1.8, '#8a6a2f');
      s.ell(12, 84, 3, 3, WHITE);
      s.ell(20, 92, 4, 4, WHITE);
      s.ell(88, 78, 3.5, 3.5, WHITE);
      s.ell(92, 88, 2.5, 2.5, WHITE);
    }
    s.eye(45, 13, 2.2, 2.8, INK);
    s.eye(55, 13, 2.2, 2.8, INK);
  } },
  { name: 'Birthday cupcake', sky: ['#d9d2f4', '#e8e3fa', '#c3b8ec'], draw(s) {
    s.poly([24, 60, 76, 60, 68, 95, 32, 95], '#4fa9b8');
    for (const k of s.fine ? [30, 42, 54, 66] : [31, 47, 63]) s.poly([k, 60, k + 6, 60, 50 + (k + 5 - 50) * 0.72, 95, 50 + (k + 1 - 50) * 0.72, 95], '#37818f');
    s.blob([16, 58, 22, 46, 50, 42, 78, 46, 84, 58, 72, 66, 50, 64, 28, 66], '#f490b0');
    s.blob([26, 46, 32, 34, 50, 31, 68, 34, 74, 46, 62, 51, 50, 49, 38, 51], '#f9b2c8');
    s.blob([36, 34, 42, 22, 50, 18, 58, 22, 64, 34, 50, 38], '#f490b0');
    s.rect(47.5, 6, 5, 15, '#ffd257');
    s.petal(50, 8, 0.75, 9, 6, '#f28a45', 0.4);
    if (s.fine) [['#3f9fd1', 28, 57, 0.1], ['#ffd257', 40, 58, 0.35], ['#57b487', 56, 57, 0.05], ['#8a6bd1', 70, 58, 0.3], ['#ffd257', 38, 42, 0.1], ['#3f9fd1', 52, 42, 0.4], ['#57b487', 63, 43, 0.2], ['#8a6bd1', 46, 28, 0.15], ['#3f9fd1', 56, 30, 0.3]].forEach(([c, x, y, a]) => s.petal(x, y, a, 6, 2.9, c));
  } },
  { name: 'Songbird', sky: ['#fbdcc4', '#fde9d9', '#f5c7a4'], draw(s) {
    s.line([-4, 82, 40, 78, 104, 84], 6, '#7a4d33');
    s.poly([72, 52, 100, 62, 96, 74, 66, 66], '#2c6aa3');
    s.blob([22, 30, 34, 16, 50, 18, 60, 34, 78, 52, 72, 70, 50, 78, 30, 70, 22, 50], '#3f8fd0');
    s.blob([23, 42, 34, 44, 46, 58, 52, 77, 36, 74, 25, 58], '#f28a55');
    s.blob([44, 42, 62, 44, 80, 62, 66, 68, 50, 60], '#2c6aa3');
    s.poly([23, 28, 8, 34, 23, 38], '#ffc83a');
    s.eye(34, 30, 4, 4.5, INK);
    s.line([42, 76, 42, 82], 2.5, '#ffc83a');
    s.line([54, 76, 54, 82], 2.5, '#ffc83a');
    if (s.fine) {
      s.ell(33, 28.5, 1.3, 1.5, WHITE);
      s.line([54, 52, 70, 60], 1.5, '#8fc4ea');
      s.line([54, 58, 66, 64], 1.5, '#8fc4ea');
      for (const [x, y] of [[14, 76], [78, 78], [92, 86]]) {
        for (let i = 0; i < 5; i++) s.petal(x, y, i / 5, 8, 6.5, '#fbb6c9');
        s.ell(x, y, 2.2, 2.2, '#e2557b');
      }
      s.petal(30, 80, 0.13, 14, 7, '#57ad63');
      s.petal(66, 82, 0.1, 13, 7, '#57ad63');
    }
  } },
];

// Quilted backgrounds: the drawing sits on top, so every bit becomes a region.
const GROUNDS = {
  rays(s, c, r) {
    const n = r.pick([14, 16, 18, 20]);
    for (let i = 0; i < n; i++) s.pie(50, 52, 80, i / n, (i + 1) / n, c[i % 2]);
  },
  triangles(s, c, r) {
    const n = r.pick([5, 6]);
    const k = 100 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const [a, b] = [x * k, y * k];
      if ((x + y) % 2) {
        s.poly([a, b, a + k, b, a, b + k], c[0]);
        s.poly([a + k, b, a + k, b + k, a, b + k], c[2]);
      } else {
        s.poly([a, b, a + k, b, a + k, b + k], c[1]);
        s.poly([a, b, a + k, b + k, a, b + k], c[2]);
      }
    }
  },
  diamonds(s, c, r) {
    const k = r.pick([20, 25]);
    s.rect(0, 0, 100, 100, c[0]);
    for (let y = 0; y <= 100 / k; y++) for (let x = 0; x <= 100 / k; x++) {
      const [a, b] = [x * k, y * k];
      s.poly([a, b - k / 2, a + k / 2, b, a, b + k / 2, a - k / 2, b], c[1 + ((x + y) % 2)]);
    }
  },
  scales(s, c) {
    s.rect(0, 0, 100, 100, c[0]);
    for (let y = 8; y >= -1; y--) for (let x = -1; x < 7; x++) s.ell(x * 18 + (y % 2 ? 9 : 0), y * 13, 10, 13, c[((x + y * 2) % 3 + 3) % 3]);
  },
  waves(s, c) {
    for (let i = 0; i < 9; i++) {
      const p = [];
      for (let x = 0; x <= 100; x += 4) p.push(x, i * 12 + Math.sin(x / 100 * TAU * 2 + i * 1.3) * 3.5 - 4);
      s.poly([...p, 100, 104, 0, 104], c[i % 3]);
    }
  },
  patches(s, c) {
    const n = 5;
    const k = 100 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      s.rect(x * k, y * k, k, k, c[(x + y) % 2]);
      if ((x + y) % 2) s.ell((x + 0.5) * k, (y + 0.5) * k, k * 0.27, k * 0.27, c[2]);
      else s.poly([(x + 0.5) * k, y * k + 3, x * k + k - 3, (y + 0.5) * k, (x + 0.5) * k, y * k + k - 3, x * k + 3, (y + 0.5) * k], c[2]);
    }
  },
};

const SETS = [
  ['#e2557b', '#f7a6b8', '#ffd257', '#3d6db5', '#8fd2ea', '#fff6e0', '#33294f', '#57b487'],
  ['#2f6f8f', '#58b7c9', '#c9ecdf', '#ffb53c', '#ee6f4b', '#fff6e0', '#22405c', '#9ad0a5'],
  ['#6549ad', '#a88be3', '#f2b6d4', '#ffd98a', '#3f9fd1', '#fff6e0', '#31245e', '#ee7b5b'],
  ['#3b7a46', '#7cc07a', '#dcecb0', '#f2a93b', '#d9574f', '#fff6e0', '#234a35', '#8fc1e8'],
  ['#b2343f', '#ee7b5b', '#ffc98a', '#4fa9a0', '#24566b', '#fff6e0', '#4a1f3d', '#f4d35e'],
];

export function mandala(seed) {
  const r = makeRng('mandala:' + seed);
  const s = new Sheet(true);
  const c = r.shuffle(r.pick(SETS));
  const n = r.pick([8, 10, 12, 12, 16]);
  s.rect(0, 0, 100, 100, c[0]);
  for (const [x, y] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
    s.ell(x, y, 25, 25, c[1]);
    s.ell(x, y, 18, 18, c[2]);
    for (let i = 0; i < 12; i++) s.petal(x, y, i / 12 + 1 / 24, 17, 7, c[3]);
    s.ell(x, y, 6, 6, c[4]);
  }
  s.ell(50, 50, 48.5, 48.5, c[5]);
  let ring = 48.5;
  let k = 0;
  let color = 1;
  let floor = c[5];
  const fresh = () => {
    let q = c[(color++) % c.length];
    while (q === floor) q = c[(color++) % c.length];
    return q;
  };
  while (ring > 9) {
    const kind = r.pick(['petals', 'petals', 'wedges', 'dots', 'arches', 'points']);
    const deep = Math.min(ring - 6, r.range(9, 15));
    const a = fresh();
    const b = fresh();
    const off = (k % 2) / (2 * n);
    const wide = TAU * ring / n;
    for (let i = 0; i < n; i++) {
      const t = i / n + off;
      const [ux, uy] = [Math.cos(t * TAU), Math.sin(t * TAU)];
      if (kind === 'petals') {
        s.petal(50 + ux * (ring - deep - 3), 50 + uy * (ring - deep - 3), t, deep + 2.5, wide * 0.82, a);
        s.petal(50 + ux * (ring - deep), 50 + uy * (ring - deep), t, deep - 3, wide * 0.4, b);
      } else if (kind === 'wedges') {
        s.pie(50, 50, ring - 1, t, t + 1 / n, i % 2 ? a : b);
      } else if (kind === 'dots') {
        const d = Math.min(deep, wide);
        s.ell(50 + ux * (ring - deep / 2), 50 + uy * (ring - deep / 2), d * 0.42, d * 0.42, a);
        s.ell(50 + ux * (ring - deep / 2), 50 + uy * (ring - deep / 2), d * 0.2, d * 0.2, b);
      } else if (kind === 'arches') {
        const d = Math.min(deep * 0.95, wide * 0.46);
        s.ell(50 + ux * (ring - deep), 50 + uy * (ring - deep), d, d, a);
        s.ell(50 + ux * (ring - deep), 50 + uy * (ring - deep), d * 0.62, d * 0.62, b);
      } else {
        const w = 0.46 / n;
        const p = (q, d) => [50 + Math.cos(q * TAU) * d, 50 + Math.sin(q * TAU) * d];
        s.poly([...p(t - w, ring - deep), ...p(t, ring - 1), ...p(t + w, ring - deep)], a);
        s.poly([...p(t - w * 0.5, ring - deep), ...p(t, ring - deep * 0.4), ...p(t + w * 0.5, ring - deep)], b);
      }
    }
    ring -= deep;
    floor = fresh();
    s.ell(50, 50, ring, ring, floor);
    if (ring > 14) {
      ring -= 1.8;
      floor = fresh();
      s.ell(50, 50, ring, ring, floor);
    }
    k++;
  }
  const a = fresh();
  for (let i = 0; i < 8; i++) s.petal(50, 50, i / 8, ring - 0.8, ring * 0.62, a);
  s.ell(50, 50, ring * 0.3, ring * 0.3, fresh());
  return s;
}

const ORDER = [0, 1, 26, 'm', 2, 9, 'm', 17, 5, 10, 'm', 25, 7, 27, 'm', 15, 3, 'm', 20, 6, 'm', 23, 12, 'm', 16, 11, 28, 'm', 24, 14, 'm', 4, 13, 18, 'm', 21, 19, 'm', 8, 22];

export function coloringName(n) {
  const k = ORDER[(n - 1) % ORDER.length];
  if (k !== 'm') return DRAWINGS[k].name;
  let count = 0;
  for (let i = 0; i < n; i++) if (ORDER[i % ORDER.length] === 'm') count++;
  return 'Mandala ' + count;
}

export function coloring(n) {
  const k = ORDER[(n - 1) % ORDER.length];
  if (k === 'm') return mandala(n);
  const r = makeRng('color:' + n);
  const d = DRAWINGS[k];
  const s = new Sheet(true);
  s.rect(0, 0, 100, 100, d.sky[0]);
  GROUNDS[r.pick(Object.keys(GROUNDS))](s, d.sky, r);
  d.draw(s);
  return s;
}

export function stitched(index, size) {
  const d = DRAWINGS[index % DRAWINGS.length];
  const s = new Sheet(false);
  s.rect(0, 0, 100, 100, d.sky[1]);
  d.draw(s);
  return { name: d.name, ...stitches(s, size) };
}
