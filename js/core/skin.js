// Things that look like things: cloth, felt, wood, glass, buttons and yarn, all
// drawn on canvas over the grain tiles in assets/tex.
import { roundRect, lighter, darker, mix } from './stage.js';

const NAMES = ['linen', 'denim', 'felt', 'wood', 'paper'];
const tiles = {};
const waiting = new Set();
let missing = NAMES.length;

if (typeof Image !== 'undefined') {
  for (const n of NAMES) {
    const im = new Image();
    im.onload = im.onerror = () => { missing--; if (!missing) { for (const f of waiting) f(); waiting.clear(); } };
    im.src = `assets/tex/${n}.webp`;
    tiles[n] = im;
  }
}
// run f once the grain is there (at once if it already is)
export function whenDressed(f) { if (missing > 0) { waiting.add(f); return () => waiting.delete(f); } f(); return () => {}; }

// Lay a grain over whatever path is current.
export function grain(c, name, { scale = 0.5, alpha = 1, turn = 0, x = 0, y = 0 } = {}) {
  const im = tiles[name];
  if (!im?.complete || !im.naturalWidth) return;
  const p = c.createPattern(im, 'repeat');
  p.setTransform?.(new DOMMatrix().translate(x, y).rotate(turn * 180 / Math.PI).scale(scale));
  const was = c.globalAlpha;
  c.globalAlpha = was * alpha;
  c.fillStyle = p;
  c.fill();
  c.globalAlpha = was;
}

// A canvas painted once and stamped every frame.
export function still(w, h, paint, dpr = Math.min(globalThis.devicePixelRatio || 1, 3)) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * dpr));
  cv.height = Math.max(1, Math.round(h * dpr));
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  c.dpr = dpr;
  paint(c, w, h);
  return cv;
}

// Fill the current path with a soft shadow under it. Only for still().
export function shaded(c, fill, { blur = 14, dy = 6, dx = 0, alpha = 0.3, tint = '34,20,48' } = {}) {
  const d = c.dpr || 1;
  c.save();
  c.shadowColor = `rgba(${tint},${alpha})`;
  c.shadowBlur = blur * d;
  c.shadowOffsetX = dx * d;
  c.shadowOffsetY = dy * d;
  c.fillStyle = fill;
  c.fill();
  c.restore();
}

// A piece of wood with a lit top edge.
export function plank(c, x, y, w, h, { r = 8, tone = '#b97f4a', shadow = 1, up = false, lip = 3, scale = 0.5 } = {}) {
  roundRect(c, x, y, w, h, r);
  if (shadow) shaded(c, darker(tone, 0.32), { blur: 12 * shadow, dy: 6 * shadow, alpha: 0.34 });
  else { c.fillStyle = darker(tone, 0.32); c.fill(); }
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, lighter(tone, 0.14));
  g.addColorStop(1, darker(tone, 0.1));
  roundRect(c, x, y, w, h - lip, r);
  c.fillStyle = g;
  c.fill();
  grain(c, 'wood', { scale, turn: up ? Math.PI / 2 : 0, x, y, alpha: 0.95 });
  c.save();
  roundRect(c, x, y, w, h - lip, r);
  c.clip();
  c.strokeStyle = 'rgba(255,238,205,.5)';
  c.lineWidth = 1.6;
  roundRect(c, x + 0.6, y + 0.8, w - 1.2, h + 6, r);
  c.stroke();
  c.restore();
}

// The dark inside of a box or tray.
export function hollow(c, x, y, w, h, { r = 8, tone = '#6d4429', deep = 1, name = 'wood' } = {}) {
  roundRect(c, x, y, w, h, r);
  c.fillStyle = tone;
  c.fill();
  if (name) grain(c, name, { scale: 0.5, x, y, alpha: 0.7 });
  c.save();
  c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(20,8,20,${0.52 * deep})`);
  g.addColorStop(0.35, `rgba(20,8,20,${0.14 * deep})`);
  g.addColorStop(1, 'rgba(255,220,170,.06)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  const d = c.dpr || 1;
  c.shadowColor = `rgba(16,6,18,${0.6 * deep})`;
  c.shadowBlur = 12 * d;
  c.shadowOffsetY = 3 * d;
  c.strokeStyle = 'rgba(16,6,18,.55)';
  c.lineWidth = 3;
  roundRect(c, x - 1.5, y - 1.5, w + 3, h + 3, r + 1);
  c.stroke();
  c.restore();
}

// Running stitches along a rounded box, each with a little shadow.
export function seamBox(c, x, y, w, h, r, { color = 'rgba(255,250,236,.92)', wide = 2, on = 6, off = 5 } = {}) {
  c.save();
  c.lineCap = 'round';
  c.setLineDash([on, off]);
  c.lineWidth = wide;
  c.strokeStyle = 'rgba(34,20,48,.28)';
  roundRect(c, x, y + wide * 0.55, w, h, r);
  c.stroke();
  c.strokeStyle = color;
  roundRect(c, x, y, w, h, r);
  c.stroke();
  c.restore();
}

// Puffed cloth: a filled path gets light at the top left and shade below.
export function puff(c, x, y, w, h, alpha = 1) {
  const g = c.createLinearGradient(x, y, x + w * 0.35, y + h);
  g.addColorStop(0, `rgba(255,255,255,${0.3 * alpha})`);
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(1, `rgba(34,16,48,${0.2 * alpha})`);
  c.fillStyle = g;
  c.fill();
}

const sprites = new Map();
// Draw once per look and size, then stamp.
export function sprite(key, size, paint) {
  const d = Math.min(globalThis.devicePixelRatio || 1, 3);
  const id = key + '|' + Math.round(size * d);
  let cv = sprites.get(id);
  if (!cv) {
    if (sprites.size > 500) sprites.clear();
    cv = still(size, size, c => { c.translate(size / 2, size / 2); paint(c); }, d);
    if (!missing) sprites.set(id, cv);
  }
  return cv;
}
export function stamp(c, cv, x, y, size) { c.drawImage(cv, x - size / 2, y - size / 2, size, size); }

// A sewing button, glossy, with a rim and four holes.
export function paintButton(c, r, color, { thread = '#fff6e0', kind = 0 } = {}) {
  const deep = darker(color, 0.34);
  c.fillStyle = deep;
  c.beginPath(); c.arc(0, r * 0.09, r, 0, 7); c.fill();
  let g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.15);
  g.addColorStop(0, lighter(color, 0.38));
  g.addColorStop(0.45, color);
  g.addColorStop(1, darker(color, 0.2));
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  if (kind % 3 === 1) { // scalloped edge
    c.fillStyle = darker(color, 0.12);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; c.beginPath(); c.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.07, 0, 7); c.fill(); }
  }
  g = c.createRadialGradient(r * 0.12, r * 0.16, r * 0.1, 0, 0, r * 0.72);
  g.addColorStop(0, lighter(color, 0.06));
  g.addColorStop(1, darker(color, 0.22));
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r * 0.68, 0, 7); c.fill();
  c.strokeStyle = `${lighter(color, 0.5)}`;
  c.globalAlpha = 0.75;
  c.lineWidth = r * 0.06;
  c.beginPath(); c.arc(0, 0, r * 0.67, 0.4, 2.6); c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = darker(color, 0.66);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(a * r * 0.22, b * r * 0.22, r * 0.12, 0, 7); c.fill(); }
  if (thread) {
    c.lineCap = 'round';
    for (const [w, col] of [[0.15, darker(thread, 0.35)], [0.11, thread]]) {
      c.strokeStyle = col;
      c.lineWidth = r * w;
      c.beginPath(); c.moveTo(-r * 0.22, -r * 0.22); c.lineTo(r * 0.22, r * 0.22); c.moveTo(r * 0.22, -r * 0.22); c.lineTo(-r * 0.22, r * 0.22); c.stroke();
    }
  }
  // the shine
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.save();
  c.rotate(-0.7);
  c.beginPath(); c.ellipse(0, -r * 0.83, r * 0.3, r * 0.075, 0, 0, 7); c.fill();
  c.restore();
}
export function button(c, x, y, r, color, { spin = 0, shadow = 1, kind = 0 } = {}) {
  const box = r * 2.3;
  if (shadow) { c.fillStyle = `rgba(34,16,44,${0.26 * shadow})`; c.beginPath(); c.ellipse(x + r * 0.08, y + r * 0.3, r * 1.03, r * 0.95, 0, 0, 7); c.fill(); }
  const cv = sprite('btn' + color + kind, box, q => paintButton(q, r, color, { kind }));
  if (!spin) return stamp(c, cv, x, y, box);
  c.save(); c.translate(x, y); c.rotate(spin); stamp(c, cv, 0, 0, box); c.restore();
}

// A ball of yarn: bands of strands wound in different directions.
export function paintYarn(c, r, color) {
  c.save();
  c.beginPath(); c.arc(0, 0, r, 0, 7);
  let g = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, lighter(color, 0.16));
  g.addColorStop(1, darker(color, 0.26));
  c.fillStyle = g;
  c.fill();
  c.clip();
  const strands = (turn, off, bend, n, step) => {
    c.save();
    c.rotate(turn);
    for (let i = 0; i < n; i++) {
      const y = off + i * step;
      const path = () => { c.beginPath(); c.moveTo(-r * 1.1, y * r + bend * r * 0.2); c.quadraticCurveTo(0, (y - bend) * r, r * 1.1, y * r + bend * r * 0.2); };
      c.lineWidth = r * step * 1.02;
      c.strokeStyle = darker(color, 0.3);
      path(); c.stroke();
      c.lineWidth = r * step * 0.72;
      c.strokeStyle = i % 2 ? color : lighter(color, 0.09);
      path(); c.stroke();
      c.lineWidth = r * step * 0.18;
      c.strokeStyle = lighter(color, 0.34);
      c.globalAlpha = 0.6;
      c.translate(0, -r * step * 0.16);
      path(); c.stroke();
      c.translate(0, r * step * 0.16);
      c.globalAlpha = 1;
    }
    c.restore();
  };
  strands(0.5, -1, 0.35, 15, 0.14);
  strands(-0.75, -0.36, -0.45, 6, 0.13);
  strands(1.35, -0.62, 0.4, 4, 0.13);
  g = c.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.05, 0, 0, r * 1.02);
  g.addColorStop(0, 'rgba(255,255,255,.42)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(0.8, 'rgba(30,10,50,.1)');
  g.addColorStop(1, 'rgba(30,10,50,.42)');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}
export function yarn(c, x, y, r, color, { spin = 0, shadow = 1 } = {}) {
  if (shadow) { c.fillStyle = `rgba(34,16,44,${0.24 * shadow})`; c.beginPath(); c.ellipse(x, y + r * 0.92, r * 0.8, r * 0.2, 0, 0, 7); c.fill(); }
  const cv = sprite('yarn' + color, r * 2.06, q => paintYarn(q, r, color));
  if (!spin) return stamp(c, cv, x, y, r * 2.06);
  c.save(); c.translate(x, y); c.rotate(spin); stamp(c, cv, 0, 0, r * 2.06); c.restore();
}

// Twisted cord along the current path.
export function cord(c, wide, color, { shadow = 1, lit = 1 } = {}) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (shadow) {
    c.translate(0, wide * 0.28);
    c.strokeStyle = `rgba(34,16,44,${0.22 * shadow})`;
    c.lineWidth = wide * 1.06;
    c.stroke();
    c.translate(0, -wide * 0.28);
  }
  c.strokeStyle = darker(color, 0.28);
  c.lineWidth = wide;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = wide * 0.78;
  c.stroke();
  c.lineCap = 'butt';
  c.setLineDash([wide * 0.34, wide * 0.3]);
  c.strokeStyle = lighter(color, 0.3);
  c.globalAlpha *= 0.62 * lit;
  c.lineWidth = wide * 0.42;
  c.stroke();
  c.restore();
}

// A pearl-headed pin.
export function pin(c, x, y, r, color, { lift = 0 } = {}) {
  c.fillStyle = `rgba(34,16,44,${0.3 - lift * 0.1})`;
  c.beginPath(); c.ellipse(x + r * (0.2 + lift * 0.5), y + r * (0.4 + lift), r * 1.02, r * 0.9, 0, 0, 7); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
  g.addColorStop(0, lighter(color, 0.75));
  g.addColorStop(0.35, lighter(color, 0.12));
  g.addColorStop(0.8, color);
  g.addColorStop(1, darker(color, 0.36));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath(); c.ellipse(x - r * 0.34, y - r * 0.42, r * 0.24, r * 0.15, -0.7, 0, 7); c.fill();
}

export { lighter, darker, mix };
