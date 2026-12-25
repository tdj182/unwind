// Makes the cloth, wood and paper grain in assets/tex. Each is a see-through
// tile (white where light catches, dark in the gaps), so it can lie over any
// color. Needs sharp, which the site itself does not:
//   cd <a folder with sharp installed> && node <here>/textures.mjs
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(process.cwd() + '/')('sharp');
const out = path.resolve(import.meta.dirname, '../assets/tex');
fs.mkdirSync(out, { recursive: true });

let seed = 7;
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// smooth noise that repeats after px cells across and py cells down
function noise(px, py) {
  const g = many(px * py, () => rnd() * 2 - 1);
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const X = x * px;
    const Y = y * py;
    const i = Math.floor(X);
    const j = Math.floor(Y);
    const u = s(X - i);
    const v = s(Y - j);
    const at = (a, b) => g[((b % py) + py) % py * px + ((a % px) + px) % px];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}
const layers = (px, py, n) => { const ns = many(n, k => noise(px << k, py << k)); return (x, y) => ns.reduce((t, f, k) => t + f(x, y) / 2 ** k, 0) / 1.6; };

async function save(name, w, h, value, strength) {
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.max(-1, Math.min(1, value(x, y)));
    const k = (y * w + x) * 4;
    const lit = v > 0;
    px[k] = lit ? 255 : 34;
    px[k + 1] = lit ? 250 : 22;
    px[k + 2] = lit ? 238 : 40;
    px[k + 3] = Math.round(Math.abs(v) * 255 * strength * (lit ? 1.1 : 0.9));
  }
  const info = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 40, alphaQuality: 45, effort: 6 }).toFile(path.join(out, name + '.webp'));
  console.log(name, Math.round(info.size / 1024) + ' KB');
}

// plain weave: threads over and under, some thicker than others
{
  const n = 288;
  const p = 6;
  const warp = many(n / p, () => rnd() - 0.5);
  const weft = many(n / p, () => rnd() - 0.5);
  const slub = noise(5, 48);
  const slub2 = noise(48, 5);
  const soft = layers(6, 6, 3);
  await save('linen', n, n, (x, y) => {
    const i = Math.floor(x / p);
    const j = Math.floor(y / p);
    const u = (x % p + 0.5) / p * 2 - 1;
    const v = (y % p + 0.5) / p * 2 - 1;
    const over = (i + j) % 2 === 0; // the upright thread is on top
    const round = over ? 1 - u * u * 1.5 - v * v * 0.35 : 1 - v * v * 1.5 - u * u * 0.35;
    const mine = over ? warp[i] + slub2(x / n, y / n) * 0.3 : weft[j] + slub(x / n, y / n) * 0.3;
    return (round - 0.36) * 0.62 + mine * 0.42 + soft(x / n, y / n) * 0.05 + (over ? 0.06 : -0.04);
  }, 0.34);
}

// twill: the diagonal of denim
{
  const n = 288;
  const p = 6;
  const warp = many(n / 3, () => rnd() - 0.5);
  const streak = noise(96, 4);
  const soft = layers(5, 5, 3);
  await save('denim', n, n, (x, y) => {
    const d = ((x + y * 0.5 + 6000) % p) / p;
    const ridge = Math.sin(d * Math.PI * 2) * 0.5;
    return ridge * 0.6 + warp[Math.floor(x / 3)] * 0.5 + streak(x / n, y / n) * 0.3 + soft(x / n, y / n) * 0.06 + (rnd() - 0.5) * 0.3;
  }, 0.36);
}

// felt: a mat of short curly fibers
{
  const n = 320;
  const buf = new Float32Array(n * n);
  for (let k = 0; k < 9000; k++) {
    let x = rnd() * n;
    let y = rnd() * n;
    let a = rnd() * 6.283;
    const bend = (rnd() - 0.5) * 0.24;
    const tone = (rnd() - 0.47) * 0.34;
    for (let i = 0; i < 14 + rnd() * 22; i++) {
      x += Math.cos(a);
      y += Math.sin(a);
      a += bend;
      buf[((Math.floor(y) % n) + n) % n * n + ((Math.floor(x) % n) + n) % n] += tone;
    }
  }
  const soft = layers(7, 7, 3);
  await save('felt', n, n, (x, y) => buf[y * n + x] * 0.95 + soft(x / n, y / n) * 0.1 + (rnd() - 0.5) * 0.16, 0.36);
}

// wood: long grain with a few rings pulled out of line
{
  const w = 640;
  const h = 320;
  const bendy = layers(3, 3, 3);
  const fine = noise(12, 160);
  const finer = noise(26, 320);
  const wide = noise(4, 14);
  await save('wood', w, h, (x, y) => {
    const u = x / w;
    const v = y / h;
    const ring = Math.sin((v * 13 + bendy(u, v) * 1.5) * Math.PI * 2);
    return ring * 0.26 + wide(u, v) * 0.36 + fine(u, v) * 0.42 + finer(u, v) * 0.3 - Math.max(0, finer(u, v) - 0.62) * 2.2;
  }, 0.4);
}

// paper: tooth and a few flecks
{
  const n = 256;
  const a = layers(32, 32, 3);
  const b = layers(5, 5, 2);
  await save('paper', n, n, (x, y) => a(x / n, y / n) * 0.4 + b(x / n, y / n) * 0.05 + (rnd() - 0.5) * 0.7, 0.13);
}
