// What each thing in the cottage looks like. A room is ten by ten; walls stand
// at x = -5 and z = -5, and the camera looks in from the open corner.
import * as THREE from '../../vendor/three/three.module.min.js';
import { RoundedBoxGeometry } from '../../vendor/three/RoundedBoxGeometry.js';
import { paintRug, RUG_SETS, drawSheet } from '../logic/rugs.js';
import { coloring } from '../logic/pictures.js';
import { mix, lighter, darker } from '../core/stage.js';
import { grain } from '../core/skin.js';
import { makeRng } from '../core/rng.js';

const PI = Math.PI;
let models = null;
export async function loadModels() {
  if (models) return;
  const buf = await (await fetch('assets/models/home.bin')).arrayBuffer();
  const len = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
  const base = 4 + len;
  models = {};
  for (const [name, m] of Object.entries(head)) {
    models[name] = m.g.map(g => {
      const P = new Int16Array(buf.slice(base + g.p, base + g.p + g.n * 6));
      const Q = new Int8Array(buf, base + g.q, g.n * 3);
      const pos = new Float32Array(g.n * 3);
      const nor = new Float32Array(g.n * 3);
      for (let i = 0; i < g.n * 3; i++) { pos[i] = P[i] * m.s; nor[i] = Q[i] / 127; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(base + g.i, base + g.i + g.k * 2)), 1));
      return { m: g.m, geo };
    });
  }
}

const mats = new Map();
export function mat(color, { rough = 0.85, metal = 0, glow = 0, map = null, both = false } = {}) {
  if (map) return new THREE.MeshStandardMaterial({ map, roughness: rough, side: both ? THREE.DoubleSide : THREE.FrontSide });
  const id = [color, rough, metal, glow, both].join('|');
  if (!mats.has(id)) mats.set(id, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: glow ? color : '#000', emissiveIntensity: glow, side: both ? THREE.DoubleSide : THREE.FrontSide }));
  return mats.get(id);
}
function cast(m, c = true, r = true) { m.castShadow = c; m.receiveShadow = r; return m; }

const PLAIN = { White: '#f7f1e6', Black: '#3a3342', Grey: '#b9b3bd', LightMetal: '#cbb893', Metal: '#d8b56a', DarkMetal: '#4a4452', Light: '#fff1c9', Glass: '#cfe8f2', Wood: '#b98a55', Wood_Dark: '#8a6039', Wood_Light: '#cda06a', Marble: '#efe3cc', Brown: '#6b4a33', Plant_Green: '#6fae5a', DarkGreen: '#4f8f56', LightOrange: '#f0c987', Cushin: '#f4e4cc', Kitchen: '#7fb8ac', KitchenTop: '#e9d9bd', Red: '#d9574f', DarkRed: '#a83f42' };

export function model(name, tint = {}, { x = 0, y = 0, z = 0, ry = 0, s = 1, sy = 1, glow = 0 } = {}) {
  const g = new THREE.Group();
  for (const part of models[name]) {
    const color = tint[part.m] ?? tint['*'] ?? PLAIN[part.m] ?? '#cccccc';
    const lit = part.m === 'Light' ? 1.2 : 0;
    g.add(cast(new THREE.Mesh(part.geo, mat(color, { rough: /Metal/.test(part.m) ? 0.4 : 0.86, metal: /Metal/.test(part.m) ? 0.35 : 0, glow: lit || (tint.glow === part.m ? glow : 0) }))));
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.set(s, s * sy, s);
  return g;
}

export const box = (w, h, d, color, x = 0, y = 0, z = 0, r = 0.06, o = {}) => { const m = cast(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color.isMaterial ? color : mat(color, o))); m.position.set(x, y + h / 2, z); return m; };
export const cyl = (r0, r1, h, color, x = 0, y = 0, z = 0, o = {}) => { const m = cast(new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, o.n || 28), color.isMaterial ? color : mat(color, o))); m.position.set(x, y + h / 2, z); return m; };
export const ball = (r, color, x = 0, y = 0, z = 0, o = {}) => { const m = cast(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), color.isMaterial ? color : mat(color, o))); m.position.set(x, y, z); return m; };
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids.filter(Boolean)); return g; };
const at = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };

export function tx(w, h, paint, { rx = 1, ry = 1 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paint(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}

/* ---------- walls and floors ---------- */
const posy = (c, x, y, r, a, b, leaf) => {
  c.fillStyle = leaf;
  for (const t of [0.5, 2.6, 4.6]) { c.beginPath(); c.ellipse(x + Math.cos(t) * r * 1.35, y + Math.sin(t) * r * 1.35, r * 0.62, r * 0.27, t, 0, 7); c.fill(); }
  c.fillStyle = a;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.047) * r * 0.55, y + Math.sin(i * 1.047) * r * 0.55, r * 0.46, 0, 7); c.fill(); }
  c.fillStyle = b;
  c.beginPath(); c.arc(x, y, r * 0.38, 0, 7); c.fill();
};
const starAt = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(i * 0.6283 - 1.57) * q, y + Math.sin(i * 0.6283 - 1.57) * q); } c.fill(); };
const PAPERS = {
  stripe(c, w, h, k) { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? lighter(k, 0.32) : k; c.fillRect(i * w / 8, 0, w / 8, h); } c.fillStyle = lighter(k, 0.6); for (let i = 0; i < 8; i++) c.fillRect(i * w / 8 - 1, 0, 2, h); },
  roses(c, w, h, k) { c.fillStyle = lighter(k, 0.35); c.fillRect(0, 0, w, h); for (const [x, y, s] of [[0.25, 0.25, 1], [0.75, 0.75, 1], [0.75, 0.22, 0.6], [0.25, 0.74, 0.6]]) posy(c, x * w, y * h, 26 * s, '#d97386', '#fbe3b8', '#8fae84'); },
  sprigs(c, w, h, k) { c.fillStyle = lighter(k, 0.25); c.fillRect(0, 0, w, h); for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { c.strokeStyle = darker(k, 0.2); c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * w, y * h + 38); c.quadraticCurveTo(x * w + 9, y * h, x * w, y * h - 36); c.stroke(); c.fillStyle = darker(k, 0.12); for (let i = -2; i < 3; i++) for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x * w + s * 14, y * h + i * 15, 13, 5.5, -s * 0.6, 0, 7); c.fill(); } } },
  stars(c, w, h, k) { c.fillStyle = k; c.fillRect(0, 0, w, h); c.fillStyle = '#fdeebb'; starAt(c, w * 0.2, h * 0.25, 13); starAt(c, w * 0.72, h * 0.62, 15); starAt(c, w * 0.45, h * 0.9, 8); starAt(c, w * 0.9, h * 0.12, 8); c.beginPath(); c.arc(w * 0.66, h * 0.24, 20, 0, 7); c.fill(); c.fillStyle = k; c.beginPath(); c.arc(w * 0.66 + 9, h * 0.24 - 5, 17, 0, 7); c.fill(); },
  dots(c, w, h, k) { c.fillStyle = lighter(k, 0.25); c.fillRect(0, 0, w, h); c.fillStyle = '#fffaf0'; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.arc((x + (y % 2) * 0.5) * w / 4, y * h / 4, 11, 0, 7); c.fill(); } },
  pin(c, w, h, k) { c.fillStyle = lighter(k, 0.35); c.fillRect(0, 0, w, h); c.fillStyle = darker(k, 0.12); for (let i = 0; i < 10; i++) c.fillRect(i * w / 10, 0, 3, h); },
  weave(c, w, h, k) { c.fillStyle = lighter(k, 0.2); c.fillRect(0, 0, w, h); c.strokeStyle = lighter(k, 0.55); c.lineWidth = 7; for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4 + w, h); c.stroke(); c.beginPath(); c.moveTo(i * w / 4 + w, 0); c.lineTo(i * w / 4, h); c.stroke(); } },
};
const PAPER_OF = { sitting: ['stripe', 'roses', 'sprigs'], bedroom: ['stars', 'sprigs', 'weave'], kitchen: ['tiles', 'tiles', 'tiles'], sewing: ['dots', 'pin', 'roses'] };

export function wallMaps(room, look, color) {
  const kind = PAPER_OF[room][look];
  if (kind === 'tiles') {
    return tx(1000, 640, (c, w, h) => {
      c.fillStyle = lighter(color, 0.3); c.fillRect(0, 0, w, h);
      const t = 50;
      for (let y = 300; y < h; y += t) for (let x = 0; x < w; x += t) { c.fillStyle = lighter(color, 0.62 + ((x * 7 + y * 3) % 5) * 0.03); c.fillRect(x + 1.5, y + 1.5, t - 3, t - 3); }
      c.fillStyle = darker(color, 0.1); c.fillRect(0, 288, w, 12);
    });
  }
  return tx(256, 256, (c, w, h) => { PAPERS[kind](c, w, h, color); c.beginPath(); c.rect(0, 0, w, h); grain(c, 'paper', { scale: 1, alpha: 0.6 }); }, { rx: 5, ry: 3.2 });
}

export function floorMap(room) {
  return tx(1024, 1024, (c, w, h) => {
    if (room === 'kitchen') {
      const t = w / 10;
      for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { c.fillStyle = (x + y) % 2 ? '#f3e6cd' : '#d99f83'; c.fillRect(x * t, y * t, t, t); c.strokeStyle = 'rgba(90,50,40,.25)'; c.lineWidth = 3; c.strokeRect(x * t, y * t, t, t); }
      c.beginPath(); c.rect(0, 0, w, h); grain(c, 'paper', { scale: 1 });
      return;
    }
    const tone = { sitting: '#c08b57', bedroom: '#a97a55', sewing: '#d3a878' }[room];
    const r = makeRng('floor' + room);
    const rows = 12;
    for (let i = 0; i < rows; i++) {
      let x = -r.range(0, 260);
      while (x < w) {
        const l = r.range(230, 420);
        c.fillStyle = mix(tone, r.chance(0.5) ? '#6b4326' : '#f3d5a4', r.range(0, 0.17));
        c.fillRect(x, i * h / rows, l, h / rows);
        c.beginPath(); c.rect(x, i * h / rows, l, h / rows);
        grain(c, 'wood', { scale: 0.8, x: r.range(0, 500), y: r.range(0, 300), alpha: 0.75 });
        c.fillStyle = 'rgba(50,25,20,.42)'; c.fillRect(x, i * h / rows, 2.5, h / rows);
        x += l;
      }
      c.fillStyle = 'rgba(50,25,20,.42)'; c.fillRect(0, i * h / rows, w, 2.5);
      c.fillStyle = 'rgba(255,240,215,.16)'; c.fillRect(0, i * h / rows + 3, w, 2);
    }
  });
}

/* ---------- things made by hand ---------- */
function rug(w, d, look) {
  const round = look.style === 'round';
  const k = 512 / Math.max(w, d);
  const map = tx(Math.round(w * k), Math.round(d * k), (c, a, b) => { paintRug(c, a, b, look); c.beginPath(); c.rect(0, 0, a, b); grain(c, 'felt', { scale: 0.8 }); });
  const g = new THREE.Group();
  if (round) {
    const m = cast(new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.07, 56), [mat(look.col[4]), mat('', { map, rough: 1 }), mat(look.col[4])]), false);
    m.position.y = 0.035;
    m.rotation.y = PI / 2;
    g.add(m);
  } else {
    const side = mat(look.col[4], { rough: 1 });
    const m = cast(new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), [side, side, mat('', { map, rough: 1 }), side, side, side]), false);
    m.position.y = 0.035;
    g.add(m);
    const tuft = new THREE.BoxGeometry(0.035, 0.03, 0.24);
    const many = new THREE.InstancedMesh(tuft, mat('#f5ead2', { rough: 1 }), Math.round(w / 0.1) * 2);
    const o = new THREE.Object3D();
    const n = many.count / 2;
    for (let i = 0; i < n * 2; i++) { const s = i < n ? 1 : -1; o.position.set(-w / 2 + ((i % n) + 0.5) * w / n, 0.02, s * (d / 2 + 0.1)); o.rotation.y = Math.sin(i * 7.7) * 0.2; o.updateMatrix(); many.setMatrixAt(i, o.matrix); }
    many.receiveShadow = true;
    g.add(many);
  }
  return g;
}
const mug = (c, x, y, z) => { const g = group(cyl(0.11, 0.13, 0.22, c), cyl(0.105, 0.105, 0.01, '#5b3a26', 0, 0.2, 0)); const h = cast(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 18), mat(c))); h.position.set(0.15, 0.11, 0); g.add(h); return at(g, x, y, z); };
const pot = (c, x, y, z, s = 1) => { const spout = cyl(0.05, 0.035, 0.26, c, 0.26, 0.1, 0); spout.rotation.z = -0.8; const h = cast(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 8, 20), mat(c))); h.position.set(-0.24, 0.19, 0); const b = ball(0.23, c, 0, 0.2, 0); b.scale.y = 0.86; const g = group(b, spout, h, ball(0.045, lighter(c, 0.4), 0, 0.42, 0), cyl(0.13, 0.09, 0.03, lighter(c, 0.2), 0, 0.375, 0)); g.scale.setScalar(s); return at(g, x, y, z); };
const book = (w, h, d, c, x, y, z, ry = 0) => at(group(box(w, h, d, c, 0, 0, 0, 0.015), box(w * 0.94, h * 0.72, d * 0.96, '#fbf3df', w * 0.05, h * 0.14, 0, 0.005)), x, y, z, ry);
const stackOf = (cols, x, y, z) => { const g = new THREE.Group(); cols.forEach((c, i) => g.add(book(0.62 - i * 0.05, 0.1, 0.44, c, 0, i * 0.1, 0, i * 0.35))); return at(g, x, y, z); };
const candle = (x, y, z, h = 0.34) => group(cyl(0.07, 0.07, h, '#fff4dc', x, y, z), ball(0.045, '#ffc766', x, y + h + 0.07, z, { glow: 1.6 }));
function yarnMap(c) { return tx(128, 128, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); q.lineWidth = 4; for (let i = -14; i < 30; i++) { q.strokeStyle = i % 2 ? darker(c, 0.2) : lighter(c, 0.16); q.beginPath(); q.moveTo(0, i * 9); q.bezierCurveTo(w * 0.33, i * 9 + 40, w * 0.66, i * 9 - 24, w, i * 9 + 18); q.stroke(); } }); }
const woolly = new Map();
export function woolBall(r, c, x, y, z, turn = 0) { if (!woolly.has(c)) woolly.set(c, mat('', { map: yarnMap(c), rough: 1 })); const m = ball(r, woolly.get(c), x, y, z); m.rotation.set(turn, turn * 1.7, turn * 0.6); return m; }
const cushion = (w, c, x, y, z, rx = 0, ry = 0) => { const m = box(w, w * 0.92, 0.26, c, 0, 0, 0, 0.13); m.position.set(x, y, z); m.rotation.set(rx, ry, 0.08); return m; };
export function basket(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const t = cast(new THREE.Mesh(new THREE.TorusGeometry(0.62 + i * 0.035, 0.075, 8, 32), mat(i % 2 ? '#c79255' : '#b67f45'))); t.rotation.x = PI / 2; t.position.y = 0.08 + i * 0.115; g.add(t); }
  g.add(cyl(0.6, 0.72, 0.1, '#9a6a3a', 0, 0, 0));
  g.add(woolBall(0.27, '#e2557b', -0.24, 0.5, 0.1, 1), woolBall(0.25, '#4f9fdc', 0.26, 0.48, 0.16, 2), woolBall(0.24, '#f5b83d', 0.04, 0.5, -0.28, 3), woolBall(0.2, '#57b487', 0.02, 0.72, 0.02, 4));
  return at(g, x, 0, z);
}

// Frames for pictures; the real ones, when any have been colored.
function frame(w, h, wood, picture, x, y) {
  const map = tx(256, Math.round(256 * h / w), (c, a, b) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, a, b);
    if (picture?.image) c.drawImage(picture.image, 8, 8, a - 16, b - 16); else drawSheet(c, coloring(picture?.n || 1), 8, 8, a - 16);
  });
  const g = group(box(w + 0.24, h + 0.24, 0.1, wood, 0, -0.12, 0, 0.03));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
  p.position.set(0, h / 2, 0.056);
  g.add(p);
  return at(g, x, y, -4.93);
}

function flames(x, y, z) {
  const g = new THREE.Group();
  g.name = 'flames';
  for (let i = 0; i < 3; i++) { const l = cyl(0.1, 0.1, 1.15, '#6b4128', 0, 0, 0); l.rotation.set(0, i * 0.5 - 0.5, PI / 2); l.position.set(0, 0.12 + i * 0.09, 0.05 * i); g.add(l); }
  for (const [a, s, c] of [[-0.24, 0.8, '#ff8a3c'], [0.05, 1.15, '#ff9f45'], [0.3, 0.72, '#ff8a3c'], [0.04, 0.68, '#ffe08a']]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 0.8 * s, 12), new THREE.MeshBasicMaterial({ color: c }));
    f.position.set(a, 0.28 + 0.36 * s, c === '#ffe08a' ? 0.14 : 0.04);
    f.userData.flame = 1 + a * 3;
    g.add(f);
  }
  const l = new THREE.PointLight('#ff9a4a', 9, 9, 1.8);
  l.position.set(0, 0.8, 0.9);
  l.name = 'fire';
  g.add(l);
  return at(g, x, y, z);
}
function lampLight(x, y, z, color = '#ffd08a', power = 14) { const l = new THREE.PointLight(color, power, 11, 1.7); l.position.set(x, y, z); l.name = 'lamp'; return l; }

const BOOKS = ['#d9574f', '#e6b453', '#5b9a94', '#4a5fa8', '#c4668a', '#7fae7c', '#f3dfb8', '#8a6bd1', '#ee7b5b'];
function shelfBooks(rows, w, r0) {
  const g = new THREE.Group();
  const r = makeRng('books' + r0);
  rows.forEach((y, k) => {
    let x = -w / 2 + 0.06;
    while (x < w / 2 - 0.12) {
      if (r.chance(0.13)) { x += r.range(0.12, 0.3); continue; }
      const t = r.range(0.07, 0.15);
      const h = r.range(0.34, 0.47);
      const b = box(t, h, 0.36, r.pick(BOOKS), x + t / 2, y, 0.02, 0.012);
      if (r.chance(0.1)) b.rotation.z = -0.2;
      g.add(b);
      x += t + 0.008;
    }
    if (k === 1) g.add(pot('#e2836f', w * 0.3, y, 0.12, 0.8));
  });
  return g;
}

const wood = c => ({ Wood: c, Wood_Dark: darker(c, 0.24), Wood_Light: lighter(c, 0.16) });
const RUGS = {
  sitting: [{ style: 'medallion', col: RUG_SETS[0], seed: 3 }, { style: 'kilim', col: RUG_SETS[1], seed: 8 }, { style: 'flowers', col: RUG_SETS[2], seed: 5 }],
  bedroom: [{ style: 'round', col: RUG_SETS[6], seed: 4 }, { style: 'diamonds', col: RUG_SETS[3], seed: 2 }, { style: 'checks', col: RUG_SETS[4], seed: 6 }],
  kitchen: [{ style: 'waves', col: RUG_SETS[3], seed: 7 }, { style: 'kilim', col: RUG_SETS[5], seed: 21 }, { style: 'flowers', col: RUG_SETS[4], seed: 9 }],
  sewing: [{ style: 'flowers', col: RUG_SETS[2], seed: 14 }, { style: 'round', col: RUG_SETS[5], seed: 11 }, { style: 'diamonds', col: RUG_SETS[1], seed: 12 }],
};
const PLANTS = [['Houseplant_7', 'Houseplant_1', '#6fae5a'], ['Houseplant_3', 'Houseplant_2', '#5aa36a'], ['Houseplant_6', 'Houseplant_5', '#8fc257']];
const POTS = ['#d98a5f', '#f3e6cd', '#7f9fc4'];
const plant = (name, look, x, y, z, s) => model(name, { Black: POTS[look], Grey: POTS[look], Plant_Green: PLANTS[look][2], DarkGreen: PLANTS[look][2] }, { x, y, z, s, ry: x * 2 + z });

function curtains(color, { z = 0.6, y = 0.62, s = 1.12, sy = 1, x = -4.78 } = {}) { return model('Curtains_Double', { Couch_Blue: color, LightMetal: '#c79a55' }, { x, y, z, s, sy, ry: PI / 2 }); }

/* ---------- each room's things ---------- */
// Each returns a group. anchor is where its tag floats before it is made.
export const THINGS = {
  sitting: {
    rug: { anchor: [0.2, 0.3, 1.6], make: l => at(rug(5.6, 4, RUGS.sitting[l]), -0.2, 0, 1) },
    sofa: { anchor: [-3.6, 1.6, 0.8], make: (l, c) => {
      const kind = ['Couch_Medium1', 'Couch_Medium2', 'Couch_Large2'][l];
      const g = model(kind, { Couch_Blue: c, Couch_Mustard: c, Couch_Beige: c, Couch_BeigeDark: darker(c, 0.16), Black: '#7d5237', Wood: '#a3733f' }, { x: -3.75, z: 0.8, ry: PI / 2 });
      const cs = [['#f5e3c0', '#e2836f'], ['#5b9a94', '#fbeadd'], ['#f3cf7a', '#f7e6ee']][l];
      return group(g, cushion(0.82, cs[0], -3.86, 1.32, 2.2, -0.28, PI / 2 + 0.2), cushion(0.72, cs[1], -3.8, 1.26, -0.62, -0.28, PI / 2 - 0.2));
    } },
    table: { anchor: [-0.3, 1.2, 1], make: (l, c) => group(model(['Table_RoundSmall', 'Table_RoundSmall2', 'Table_RoundSmall'][l], wood(c), { x: -0.2, z: 1, s: 0.98, sy: 0.82 }), pot('#e9e2f2', -0.42, 0.94, 0.75, 1), mug('#e2836f', 0.18, 0.94, 1.32), stackOf(['#5b9a94', '#f3cf7a'], 0.1, 0.94, 0.66)) },
    fire: { anchor: [0.1, 1.8, -4.2], make: (l, c) => group(model('Fireplace', { Marble: c }, { x: 0.1, z: -4.36, s: 1.12 }), box(1.75, 1.42, 0.05, '#2d2230', 0.1, 0.32, -4.5, 0.02), flames(0.1, 0.34, -4.12), candle(-1.25, 2.86, -4.3), candle(-1.02, 2.86, -4.22, 0.22), at(group(cyl(0.3, 0.3, 0.12, '#c79a55'), cyl(0.25, 0.25, 0.02, '#fffaf0', 0, 0.12, 0)).rotateX(PI / 2), 0.1, 3.18, -4.4), stackOf(['#d9574f', '#4a5fa8', '#e6b453'], 1.2, 2.86, -4.28)) },
    lamp: { anchor: [-4.1, 3.4, -3.7], make: (l, c) => group(model(['Light_Stand1', 'Light_Stand2', 'Light_Stand1'][l], { White: c, LightMetal: '#a9824a', glow: 'White' }, { x: -4.05, z: -3.75, s: 1.34, glow: 0.5 }), lampLight(-3.8, 3.4, -3.4)) },
    shelf: { anchor: [3.6, 3, -4.4], make: (l, c) => { const g = model('Bookshelf', { White: c }, { s: 1.02 }); return at(group(g, shelfBooks([0.62, 1.28, 1.93, 2.57, 3.22], 2.0, 's')), 3.55, 0, -4.5); } },
    curtains: { anchor: [-4.7, 4.8, 0.8], make: (l, c) => curtains(c, { z: 0.8 }) },
    plants: { anchor: [-4, 1.2, 4.2], make: l => group(plant(PLANTS[l][0], l, -4.05, 0, 4.15, l === 1 ? 2.6 : 2.0), plant(PLANTS[l][1], l, 3.55, 4.56, -4.5, l === 1 ? 1.7 : 1.1)) },
    art: { anchor: [0.1, 4.6, -4.8], make: (l, c, art) => group(frame(1.45, 1.45, c, art[0], -0.85, 3.72), frame(0.95, 0.95, c, art[1] || { n: 5 }, 0.75, 4.24), frame(0.62, 0.62, c, art[2] || { n: 10 }, 0.75, 3.32), frame(0.7, 0.7, c, art[3] || { n: 2 }, -2.55, 3.9)) },
  },
  bedroom: {
    rug: { anchor: [1, 0.3, 2.3], make: l => at(rug(l ? 5.6 : 4.8, l ? 3.6 : 4.8, RUGS.bedroom[l]), 0.6, 0, 1.6) },
    bed: { anchor: [-0.9, 1.8, -2.4], make: (l, c) => {
      const g = model('Bed_King', { Red: '#fbf3e4', DarkRed: '#fbf3e4', White: '#fffaf0', Grey: '#efe6d8', Wood: ['#b98a55', '#8a6039', '#f6f0e4'][l] }, { x: -0.9, z: -2.75, s: 1.06 });
      const map = tx(512, 512, (q, w) => {
        const n = 6;
        const k = w / n;
        const r = makeRng('quilt' + l);
        const cs = [['#e2557b', '#f5b83d', '#57b487', '#4f9fdc', '#fff6e0', '#ee7b5b', '#a88be3'], ['#34427d', '#4a5fa8', '#2c3766'], ['#7fae7c', '#dcecb0', '#f6d9a0', '#a9c7a0', '#fff6e0']][l];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const a = r.pick(cs);
          q.fillStyle = a; q.fillRect(x * k, y * k, k, k);
          if (l === 1) { q.fillStyle = '#fdeebb'; if ((x + y) % 2) starAt(q, (x + 0.5) * k, (y + 0.5) * k, k * 0.24); } else { q.fillStyle = r.pick(cs); if ((x + y) % 2) { q.beginPath(); q.moveTo((x + 0.5) * k, y * k + 8); q.lineTo(x * k + k - 8, (y + 0.5) * k); q.lineTo((x + 0.5) * k, y * k + k - 8); q.lineTo(x * k + 8, (y + 0.5) * k); q.fill(); } else posy(q, (x + 0.5) * k, (y + 0.5) * k, k * 0.17, r.pick(cs), '#fff6e0', 'rgba(255,255,255,.4)'); }
          q.strokeStyle = 'rgba(255,255,255,.75)'; q.lineWidth = 2.4; q.setLineDash([8, 6]); q.strokeRect(x * k + 6, y * k + 6, k - 12, k - 12); q.setLineDash([]);
        }
        q.beginPath(); q.rect(0, 0, w, w); grain(q, 'linen', { scale: 0.7 });
      });
      const quilt = new THREE.Mesh(new RoundedBoxGeometry(3.24, 0.62, 2.7, 4, 0.16), mat('', { map, rough: 1 }));
      cast(quilt); quilt.position.set(-0.9, 0.72, -1.9);
      return group(g, quilt, cushion(0.7, [c, '#fdeebb', '#f6d9a0'][l], -0.9, 1.42, -3.95, -0.4));
    } },
    stand: { anchor: [1.7, 1.4, -4.2], make: (l, c) => group(model(['NightStand_1', 'NightStand_2', 'NightStand_3'][l], wood(c), { x: 1.55, z: -4.32, s: 1.2 }), model('Light_Floor3', { White: '#ffe9c0', LightMetal: '#c79a55', glow: 'White' }, { x: 1.4, y: [0.99, 1.14, 1][l], z: -4.4, s: 1.35, glow: 0.55 }), lampLight(1.5, 2.2, -4, '#ffc98a', 9), stackOf(['#c4668a', '#5b9a94'], 1.82, [0.99, 1.14, 1][l], -4.12)) },
    drawers: { anchor: [-4.3, 1.9, 2], make: (l, c) => group(model('Drawer_4', wood(c), { x: -4.35, z: 2, ry: PI / 2, s: 0.98 }), pot('#f3cf7a', -4.35, 2.02, 1.1, 1.1), candle(-4.3, 2.02, 2.7), stackOf(['#4a5fa8', '#e2836f', '#f3dfb8'], -4.3, 2.02, 1.95)) },
    curtains: { anchor: [-4.7, 5, 2], make: (l, c) => curtains(c, { z: 2, y: 2.3, sy: 0.68 }) },
    lights: { anchor: [-0.9, 5.4, -4.8], make: l => {
      const g = new THREE.Group();
      const hues = [['#ffd98a'], ['#ff9db5', '#ffd257', '#8fe0b0', '#8fc9ff', '#c5a8ff'], ['#fff3d0']][l];
      const pts = [];
      for (let s = 0; s < 4; s++) for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector3(-4.7 + (s + t) * 2.35, 5.5 - Math.sin(t * PI) * 0.62, -4.8)); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 5), mat('#5b7a5b')));
      pts.forEach((p, i) => { if (i % 13 === 12 || i % 2) return; const b = l === 2 ? new THREE.Mesh(new THREE.OctahedronGeometry(0.15), mat(hues[0], { glow: 0.9 })) : new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), mat(hues[i / 2 % hues.length | 0], { glow: 1.1 })); b.position.copy(p); b.position.y -= 0.11; g.add(b); });
      const a = lampLight(-2.4, 4.6, -4, '#ffcf90', 6);
      const b = lampLight(2.2, 4.6, -4, '#ffcf90', 6);
      return group(g, a, b);
    } },
    chair: { anchor: [3.4, 1.7, -3.3], make: (l, c) => group(model(['Couch_Small1', 'Couch_Small2', 'Couch_Small1'][l], { Couch_Blue: c, Couch_Beige: lighter(c, 0.12), Couch_BeigeDark: c, Black: '#7d5237' }, { x: 3.45, z: -3.5, ry: -0.45, s: l === 1 ? 1.12 : 0.86 }), cushion(0.62, '#fbeadd', 3.5, 1.2, -3.35, -0.3, -0.45)) },
    plants: { anchor: [-4, 1.5, -4], make: l => group(plant(PLANTS[l][0], l, -4.1, 0, -4.1, l === 1 ? 3 : 2.1), plant(PLANTS[l][1], l, 4.2, 0, 1.1, l === 1 ? 2.2 : 1.7)) },
  },
  kitchen: {
    rug: { anchor: [-1.4, 0.3, -2.5], make: l => at(rug(5, 1.7, RUGS.kitchen[l]), -1.7, 0, -2.55) },
    units: { anchor: [-1.7, 2, -4.2], make: (l, c) => {
      const g = new THREE.Group();
      const t = { Kitchen: c, White: lighter(c, 0.24), KitchenTop: ['#e9d3aa', '#c99a62', '#efe6d8'][l], LightMetal: '#d8c7a0' };
      const u = 1.24;
      ['Kitchen_2Drawers', 'Kitchen_Sink', 'Kitchen_3Drawers', 'Kitchen_Oven', 'Kitchen_2Drawers'].forEach((n, i) => g.add(model(n, t, { x: -4.33 + i * 1.02 * u, z: -4.36, s: u })));
      [0, 2, 3, 4].forEach(i => g.add(model('Kitchen_Cabinet1', t, { x: -4.33 + i * 1.02 * u, y: 3.75, z: -4.46, s: u * 0.93, sy: 0.92 })));
      g.add(pot('#d9574f', -0.62, 2, -4.4, 1.25), mug('#f3cf7a', -1.9, 2, -4.2), at(group(box(0.7, 0.07, 0.5, '#b98a55', 0, 0, 0, 0.03), ball(0.14, '#e58a5c', -0.12, 0.18, 0), ball(0.12, '#d9574f', 0.14, 0.17, 0.08), ball(0.11, '#a5c466', 0.06, 0.16, -0.13)), 0.5, 2, -4.3));
      return g;
    } },
    fridge: { anchor: [2.7, 2.6, -4.2], make: (l, c) => group(model('Kitchen_Fridge', { White: c, Black: '#d8c7a0' }, { x: 2.45, z: -4.26, s: 1.12 }), at(rugNote('#fff6b0'), 2.3, 2.6, -3.62), at(rugNote('#ffc9d6'), 2.75, 2.35, -3.62)) },
    table: { anchor: [1.4, 1.5, 1.6], make: (l, c) => {
      const k = ['Chair_1', 'Chair_2', 'Chair_3'][l];
      const t = { ...wood(c), Cushin: ['#e2836f', '#5b9a94', '#e6b453'][l] };
      const g = new THREE.Group();
      for (const [a, d] of [[0.5, 1.75], [2.5, 1.75], [4.4, 1.75]]) g.add(model(k, t, { x: 1.4 + Math.sin(a) * d, z: 1.7 + Math.cos(a) * d, ry: a + PI, s: 1.12 }));
      const top = 1.36;
      g.add(model('Table_RoundSmall2', t, { x: 1.4, z: 1.7, s: 1.28, sy: 0.9 }), at(group(cyl(0.42, 0.5, 0.05, '#fffaf0'), ball(0.24, '#d9914a', 0, 0.13, 0)), 1.2, top, 1.5), mug('#8fc4de', 1.95, top, 1.8), mug('#e2836f', 1.3, top, 2.35));
      return g;
    } },
    lamp: { anchor: [1.4, 4.2, 1.7], make: (l, c) => group(cyl(0.02, 0.02, 1.9, '#5a4a55', 1.4, 4.7, 1.7), cyl(0.75, 0.2, 0.55, mat(c, { both: true, rough: 0.5 }), 1.4, 4.2, 1.7), ball(0.17, '#ffe9b0', 1.4, 4.2, 1.7, { glow: 1.3 }), lampLight(1.4, 3.85, 1.7, '#ffd08a', 13)) },
    jars: { anchor: [-4.7, 3.6, -2.4], make: l => {
      const g = new THREE.Group();
      for (const y of [2.9, 4.1]) g.add(box(0.62, 0.1, 2.5, '#b98a55', -4.68, y, -2.35, 0.03));
      const cs = [['#c4527f', '#d9574f', '#e6a23c', '#8a5a94', '#a5c466'], ['#d08a3c', '#8c3d3d', '#c9a84a', '#6f8f4f', '#e0a34a'], ['#5b9a94', '#e2836f', '#f3cf7a', '#9cc3dd', '#c4668a']][l];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const z = -3.3 + i * 0.63; const c = cs[(i + j * 2) % 5]; if (l === 2) g.add(pot(c, -4.66, 3 + j * 1.2, z, 1).rotateY(PI / 2)); else g.add(cyl(0.2, 0.2, 0.44, c, -4.66, 3 + j * 1.2, z, { rough: 0.25 }), cyl(0.21, 0.21, 0.1, '#f3dfb8', -4.66, 3.44 + j * 1.2, z)); }
      return g;
    } },
    curtains: { anchor: [-4.7, 4.9, 1.4], make: (l, c) => {
      const map = tx(256, 256, (q, w, h) => { q.fillStyle = lighter(c, l ? 0.1 : 0.72); q.fillRect(0, 0, w, h); if (!l) { q.fillStyle = c; q.globalAlpha = 0.5; for (let i = 0; i < 6; i++) { q.fillRect(i * w / 6, 0, w / 12, h); q.fillRect(0, i * h / 6, w, h / 12); } } else { q.fillStyle = l === 1 ? '#fffaf0' : lighter(c, 0.55); for (let i = 0; i < 25; i++) { q.beginPath(); q.arc((i % 5 + (Math.floor(i / 5) % 2) * 0.5) * w / 5, Math.floor(i / 5) * h / 5 + 20, 9, 0, 7); q.fill(); } } });
      const m = mat('', { map, both: true, rough: 1 });
      const wavy = (h, y) => { const p = new THREE.PlaneGeometry(3.7, h, 60, 1); const a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 9) * 0.07); p.computeVertexNormals(); const q = cast(new THREE.Mesh(p, m)); q.position.set(-4.72, y, 1.4); q.rotation.y = PI / 2; return q; };
      const rod = y => { const r = cyl(0.04, 0.04, 4, '#c79a55'); r.rotation.x = PI / 2; r.position.set(-4.72, y, 1.4); return r; };
      return group(wavy(0.7, 5), rod(5.36), wavy(1.35, 2.85), rod(3.54));
    } },
    plants: { anchor: [-4.5, 2.2, 1.6], make: l => group(plant(PLANTS[l][1], l, -4.55, 2.14, 0.5, l === 1 ? 1.5 : 1), plant(['Houseplant_5', 'Houseplant_2', 'Houseplant_1'][l], l, -4.55, 2.14, 1.4, l === 1 ? 1.5 : 1), plant(PLANTS[l][1], l, -4.55, 2.14, 2.3, l === 1 ? 1.7 : 1), plant(PLANTS[l][0], l, -4.05, 0, 4.15, l === 1 ? 2.6 : 1.9)) },
  },
  sewing: {
    rug: { anchor: [0.4, 0.3, 1.6], make: l => at(rug(l === 1 ? 4.8 : 5.4, l === 1 ? 4.8 : 3.8, RUGS.sewing[l]), 0.3, 0, 1.2) },
    desk: { anchor: [-1.9, 2.2, -4], make: (l, c) => {
      const g = new THREE.Group();
      g.add(box(4, 0.16, 1.5, c, 0, 1.72, 0, 0.05));
      for (const [x, z] of [[-1.85, 0.6], [-1.85, -0.6], [1.85, 0.6], [1.85, -0.6]]) g.add(cyl(0.06, 0.09, 1.72, darker(c, 0.12), x, 0, z));
      g.add(box(1.05, 1.1, 1.2, lighter(c, 0.1), 1.25, 0.62, 0, 0.05));
      for (let i = 0; i < 3; i++) g.add(box(0.9, 0.29, 0.06, lighter(c, 0.24), 1.25, 0.69 + i * 0.34, 0.6, 0.02), ball(0.045, '#d8b56a', 1.25, 0.84 + i * 0.34, 0.65));
      // the sewing machine
      const k = ['#5b9a94', '#e2557b', '#34427d'][l];
      g.add(box(1.5, 0.14, 0.62, '#f3e6cd', -0.6, 1.88, 0.05, 0.05), box(0.34, 0.85, 0.42, k, -0.08, 2.0, 0.05, 0.12), box(1.3, 0.34, 0.38, k, -0.6, 2.66, 0.05, 0.14), box(0.3, 0.5, 0.34, k, -1.12, 2.4, 0.05, 0.1), cyl(0.015, 0.015, 0.3, '#ccc', -1.12, 2.1, 0.05));
      const wheel = cyl(0.2, 0.2, 0.09, '#d8b56a'); wheel.rotation.z = PI / 2; wheel.position.set(0.14, 2.7, 0.05);
      g.add(wheel, cyl(0.07, 0.07, 0.24, '#f5b83d', -0.35, 3, 0.05));
      const cloth = tx(128, 128, (q, w, h) => { q.fillStyle = '#fbeadd'; q.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) posy(q, (i % 4 + 0.5) * 32, (Math.floor(i / 4) + 0.5) * 32, 7, '#e2836f', '#f3cf7a', '#8fae84'); });
      const cl = box(1.3, 0.04, 1.1, mat('', { map: cloth }), -1.15, 2.03, 0.14, 0.015);
      g.add(cl, stackOf(['#c4527f', '#f3cf7a', '#5b9a94', '#a88be3'], 1.35, 1.88, 0.1));
      g.add(model('Stool', { ...wood(c), Cushin: k }, { x: -0.6, z: 1.55, s: 0.95 }));
      g.add(model('Light_Floor4', { White: '#ffe3b0', LightMetal: '#c79a55', glow: 'White' }, { x: 0.62, y: 1.87, z: -0.25, s: 1.5, glow: 0.55 }), lampLight(0.62, 3.3, 0.5, '#ffcf95', 13));
      return at(g, -2.1, 0, -4.2);
    } },
    wool: { anchor: [2.7, 3.4, -4.7], make: l => {
      const g = new THREE.Group();
      const cs = [['#e2557b', '#ee7b5b', '#f5b83d', '#a5c466', '#57b487', '#4f9fdc', '#5a76c9', '#8a6bd1'], ['#8c3d3d', '#c9653f', '#d08a3c', '#e9c46a', '#6f8f4f', '#7d5237', '#f3dfb8', '#a83246'], ['#2c6f9b', '#4f9fdc', '#8fd2ea', '#f3e6cd', '#5b9a94', '#a8dcc8', '#e58a5c', '#34427d']][l];
      const n = 5;
      const m = 5;
      const k = 0.74;
      g.add(box(n * k + 0.16, m * k + 0.16, 0.08, '#e8d3ab', 0, 0, -0.32, 0.02));
      for (let i = 0; i <= n; i++) g.add(box(0.07, m * k + 0.1, 0.7, '#f6ecd8', (i - n / 2) * k, 0.04, 0, 0.02));
      for (let j = 0; j <= m; j++) g.add(box(n * k + 0.1, 0.07, 0.7, '#f6ecd8', 0, j * k + 0.04, 0, 0.02));
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        if ((i * 3 + j * 5) % 11 === 4) { g.add(at(stackOf([cs[i], cs[(i + 3) % 8]], 0, 0, 0), (i - n / 2 + 0.5) * k, j * k + 0.12, 0)); continue; }
        const c = cs[(i + j * 2) % 8];
        g.add(woolBall(0.27, c, (i - n / 2 + 0.5) * k, j * k + 0.38, 0.08, i + j * 1.3));
      }
      return at(g, 2.55, 0.75, -4.6);
    } },
    tree: { anchor: [-4, 2.6, 4], make: (l, c) => {
      const g = new THREE.Group();
      const rope = tx(64, 128, (q, w, h) => { q.fillStyle = '#d9b98a'; q.fillRect(0, 0, w, h); q.strokeStyle = '#a9845a'; q.lineWidth = 3; for (let i = -2; i < 16; i++) { q.beginPath(); q.moveTo(0, i * 9); q.lineTo(w, i * 9 + 6); q.stroke(); } }, { rx: 3, ry: 2 });
      const post = (x, z, y, h) => cyl(0.14, 0.14, h, mat('', { map: rope }), x, y, z);
      g.add(box(2, 0.2, 1.6, c, 0, 0, 0, 0.09), post(-0.6, -0.3, 0.2, 2.6), post(0.55, 0.2, 0.2, 1.3), box(1.15, 0.16, 1.05, c, 0.5, 1.5, 0.12, 0.08), box(1.25, 0.16, 1.15, c, -0.5, 2.8, -0.22, 0.08));
      g.add(box(0.95, 0.9, 0.95, lighter(c, 0.12), -0.5, 0.2, 0.2, 0.16), ((m) => { m.rotation.x = PI / 2; m.position.set(-0.5, 0.66, 0.67); return m; })(cyl(0.27, 0.27, 0.04, '#4a3a44')));
      const s = cyl(0.012, 0.012, 0.6, '#8a6a55', 0.95, 0.9, 0.4);
      g.add(s, woolBall(0.12, '#e2557b', 0.95, 0.86, 0.4));
      return at(g, -3.85, 0, 3.75, PI / 2);
    } },
    chair: { anchor: [3.4, 1.7, -1.7], make: (l, c) => group(model(['Couch_Small1', 'Couch_Small1', 'Couch_Small2'][l], { Couch_Blue: c, Couch_Beige: lighter(c, 0.12), Couch_BeigeDark: c, Black: '#7d5237' }, { x: 3.35, z: -1.5, ry: -0.62, s: l === 2 ? 1.15 : 0.88 }), woolBall(0.24, '#f5b83d', 3.05, 1.15, -0.95, 2), ((n) => { n.rotation.set(0.6, 0, 0.9); return n; })(cyl(0.015, 0.02, 0.9, '#c79a55', 3, 1.1, -0.85))) },
    bunting: { anchor: [0, 5.4, -4.8], make: l => {
      const g = new THREE.Group();
      const cs = [['#e2557b', '#f5b83d', '#57b487', '#4f9fdc', '#ee7b5b'], ['#f7c9d4', '#cfe6f3', '#fdeebb', '#d9ceef', '#cdeadb'], ['#e2557b', '#ffd257', '#5b9a94', '#fff6e0', '#a88be3']][l];
      let k = 0;
      const run = (p0, p1, turn) => {
        const pts = [];
        const swags = 3;
        for (let s = 0; s < swags; s++) for (let i = 0; i < 8; i++) { const t = (s + i / 8) / swags; const v = new THREE.Vector3().lerpVectors(p0, p1, t); v.y -= Math.sin(i / 8 * PI) * 0.45; pts.push(v); }
        pts.push(p1);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.016, 5), mat('#fffaf0')));
        pts.forEach((p, i) => {
          if (i % 8 === 0) return;
          const c = cs[k++ % 5];
          if (l === 2) { g.add(ball(0.13, c, p.x, p.y - 0.12, p.z, { rough: 1 })); return; }
          const s = new THREE.Shape(); s.moveTo(-0.16, 0); s.lineTo(0.16, 0); s.lineTo(0, -0.4);
          const f = cast(new THREE.Mesh(new THREE.ShapeGeometry(s), mat(c, { both: true, rough: 1 }))); f.position.copy(p); f.rotation.y = turn; f.rotation.z = Math.sin(i) * 0.12; g.add(f);
        });
      };
      run(new THREE.Vector3(-4.75, 5.95, -4.78), new THREE.Vector3(4.8, 5.95, -4.78), 0);
      run(new THREE.Vector3(-4.78, 5.95, 4.8), new THREE.Vector3(-4.78, 5.95, -4.7), PI / 2);
      return g;
    } },
    window: { anchor: [-4.3, 1.4, 0.3], make: (l, c) => group(box(1.35, 0.85, 4.1, '#f6f0e4', -4.28, 0, 0.3, 0.05), box(1.3, 0.24, 4, c, -4.27, 0.85, 0.3, 0.11), cushion(0.78, ['#e2836f', '#f3cf7a', '#7fae7c'][l], -4.62, 1.5, 1.85, -0.2, PI / 2 + 0.3), cushion(0.7, ['#5b9a94', '#fbeadd', '#a88be3'][l], -4.62, 1.46, -1.2, -0.2, PI / 2 - 0.3), curtains(lighter(c, 0.2), { z: 0.3, y: 1.5, sy: 0.86 })) },
  },
};
function rugNote(c) { return group(box(0.34, 0.34, 0.02, c, 0, 0, 0, 0.01)); }

export const WINDOWS = { sitting: { z: 0.8, y: 2.25 }, bedroom: { z: 2, y: 2.75 }, kitchen: { z: 1.4, y: 2.2 }, sewing: { z: 0.3, y: 2.1 } };

// where the cat likes to be: needs says what must be made first
export const PERCHES = {
  sitting: [{ p: [0.9, 0.07, 1.9], ry: 0.7 }, { p: [-3.55, 0.98, 1.4], ry: 1.4, needs: 'sofa' }, { p: [2, 0, -2.5], ry: 0.3 }, { p: [1.4, 0, 3.4], ry: 0.8 }, { p: [-1.7, 0.03, -2.6], ry: 2.7 }],
  bedroom: [{ p: [1.6, 0.07, 2.4], ry: 0.7 }, { p: [-0.2, 1.05, -1.5], ry: 0.5, needs: 'bed' }, { p: [2.4, 0, 3.6], ry: 0.5 }, { p: [-2.6, 0, 3], ry: 1.2 }],
  kitchen: [{ p: [-1.6, 0.05, -1.2], ry: 0.9 }, { p: [-2.4, 0, 2.6], ry: 0.9 }, { p: [3.6, 0, -1.6], ry: 0.4 }, { p: [-3.4, 0, 0.6], ry: 1.5 }],
  sewing: [{ p: [1, 0.07, 2.4], ry: 0.7 }, { p: [-4.05, 1.1, 0.4], ry: 1.5, needs: 'window' }, { p: [-3.63, 2.96, 4.2], ry: 1.2, needs: 'tree' }, { p: [1.6, 0, -2.4], ry: 0.4 }, { p: [-1.6, 0, 1.4], ry: 1 }],
};
