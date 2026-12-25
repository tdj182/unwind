// Tidy Up: rub the grime away, toss the trash, put things back on their shadows.
import { makeLevel, sky, FLOOR } from '../logic/rooms.js';
import { makeRng } from '../core/rng.js';
import { Stage, clamp, lerp, ease, itemImage, roundRect } from '../core/stage.js';
import { el } from '../core/ui.js';
import { still, grain, shaded, whenDressed } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const W = 360;
const H = 560;
const BIN = { x: 44, y: 516, s: 78, id: 'wastebasket' };
const BASKET = { x: 314, y: 518, s: 84, id: 'basket' };
const RUB = 21; // how wide the sponge wipes

const shadows = new Map();
function shadow(id, im) {
  if (shadows.has(id)) return shadows.get(id);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 160;
  const c = cv.getContext('2d');
  c.drawImage(im, 0, 0, 160, 160);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#2a2444';
  c.fillRect(0, 0, 160, 160);
  shadows.set(id, cv);
  return cv;
}

// a ball of fluff with ears
function paintBunny(c, s, look) {
  const r = s * 0.36;
  const hair = (x, y, q, n, tone, seed) => {
    const k = makeRng(seed);
    c.strokeStyle = tone; c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + k.range(-0.2, 0.2); const d = q * k.range(0.55, 1); const l = q * k.range(0.22, 0.42); c.lineWidth = s * 0.028; c.beginPath(); c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); c.quadraticCurveTo(x + Math.cos(a + 0.25) * (d + l * 0.6), y + Math.sin(a + 0.25) * (d + l * 0.6), x + Math.cos(a) * (d + l), y + Math.sin(a) * (d + l)); c.stroke(); }
  };
  for (const e of [-1, 1]) { // ears
    c.save(); c.translate(e * r * 0.42, -r * 0.7); c.rotate(e * 0.24);
    c.fillStyle = '#8f8798'; c.beginPath(); c.ellipse(0, -r * 0.42, r * 0.2, r * 0.56, 0, 0, 7); c.fill();
    c.fillStyle = '#d3a9b8'; c.beginPath(); c.ellipse(0, -r * 0.36, r * 0.09, r * 0.36, 0, 0, 7); c.fill();
    c.restore();
  }
  const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, '#c9c2d0'); g.addColorStop(0.7, '#a29aab'); g.addColorStop(1, '#857c90');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  hair(0, 0, r, 46, '#a79fb0', 3); hair(0, 0, r * 0.85, 34, '#c4bdcb', 5); hair(0, r * 0.1, r * 0.6, 20, '#8d8497', 9);
  c.fillStyle = '#2f2740';
  for (const e of [-1, 1]) { c.beginPath(); if (look) c.arc(e * r * 0.34, -r * 0.04, r * 0.13, 0, 7); else c.ellipse(e * r * 0.34, -r * 0.02, r * 0.14, r * 0.04, 0, 0, 7); c.fill(); }
  c.fillStyle = '#fff'; if (look) for (const e of [-1, 1]) { c.beginPath(); c.arc(e * r * 0.34 - r * 0.04, -r * 0.09, r * 0.045, 0, 7); c.fill(); }
  c.fillStyle = '#e59bb0'; c.beginPath(); c.ellipse(0, r * 0.18, r * 0.09, r * 0.06, 0, 0, 7); c.fill();
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const things = level.things.map(t => ({ ...t, done: false, lift: 0 }));
  const grime = level.grime.map(g => {
    const pts = [];
    for (let i = 0; i < 26; i++) { const a = i * 2.4; const d = Math.sqrt((i + 0.5) / 26) * g.r * 0.92; pts.push({ x: g.x + Math.cos(a) * d, y: g.y + Math.sin(a) * d, off: false }); }
    return { ...g, pts, done: false };
  });
  for (const i of ctx.saved?.things || []) if (things[i]) things[i].done = true;
  for (const i of ctx.saved?.grime || []) if (grime[i]) grime[i].done = true;
  const bunnies = level.bunnies.map((b, i) => ({ ...b, done: !!ctx.saved?.bunnies?.includes(i), wait: 1 + Math.random() * 2, t: 1, fx: b.x, fy: b.y, tx: b.x, ty: b.y }));
  const fx = new Fx();
  const L = { k: 1, x: 0, y: 0 };
  const dirt = document.createElement('canvas');
  const sparks = [];
  let held = null;
  let rub = null;
  let nudge = null;
  let tick = 0;
  let clean = 0;
  let before = null;
  let gulp = { bin: 0, basket: 0 };
  let lastWipe = 0;
  let over = false;
  let stage = null;

  sky.night = ctx.eve;
  const art = new Image();
  art.onload = () => { L.room = null; stage?.wake(); };
  art.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1680" viewBox="0 0 ${W} ${H}">${level.room.art(level.wall)}</svg>`);
  for (const t of [...things, BIN, BASKET, { id: 'sponge' }]) itemImage(t.id, () => stage?.wake());

  const total = things.length + grime.length + bunnies.length;
  const count = () => [things, grime, bunnies].reduce((t, l) => t + l.filter(q => q.done).length, 0);
  clean = count() / total;

  function layout(w, h) {
    L.w = w; L.h = h;
    L.room = L.mount = null;
    L.k = Math.min((w - 22) / W, (h - 16) / H);
    L.x = (w - W * L.k) / 2;
    L.y = (h - H * L.k) / 2;
    paintDirt();
  }
  const D = 2; // dirt pixels to a unit
  function paintDirt() {
    dirt.width = W * D;
    dirt.height = H * D;
    const c = dirt.getContext('2d');
    c.scale(D, D);
    for (const g of grime) if (!g.done) { stain(c, g); for (const p of g.pts) if (p.off) wipeAt(c, p.x, p.y, RUB * 0.5); }
  }
  function stain(c, g) {
    const r = makeRng(g.seed);
    if (g.kind === 'web') {
      const sx = g.x < W / 2 ? 1 : -1;
      const ox = g.x - sx * g.r;
      const oy = g.y - g.r;
      c.strokeStyle = 'rgba(255,255,255,.95)';
      c.lineWidth = 1.7;
      for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + sx * Math.cos(a) * g.r * 2.1, oy + Math.sin(a) * g.r * 2.1); c.stroke(); }
      for (let q = 1; q <= 4; q++) { c.beginPath(); for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; const d = g.r * (0.45 * q) * (i % 2 ? 0.95 : 1); const x = ox + sx * Math.cos(a) * d; const y = oy + Math.sin(a) * d; if (i) { const m = (i - 0.5) / 5 * Math.PI / 2; c.quadraticCurveTo(ox + sx * Math.cos(m) * d * 0.86, oy + Math.sin(m) * d * 0.86, x, y); } else c.moveTo(x, y); } c.stroke(); }
      return;
    }
    if (g.kind !== 'spill') { // soft edges: dust and smears fade out
      for (let i = 0; i < 9; i++) {
        const a = r() * 6.283;
        const d = g.r * r() * 0.5;
        const q = g.r * r.range(0.55, 0.95);
        const x = g.x + Math.cos(a) * d;
        const y = g.y + Math.sin(a) * d;
        const s = c.createRadialGradient(x, y, 0, x, y, q);
        const tone = g.kind === 'dust' ? '128,116,136' : '126,142,104';
        s.addColorStop(0, `rgba(${tone},.34)`); s.addColorStop(0.6, `rgba(${tone},.26)`); s.addColorStop(1, `rgba(${tone},0)`);
        c.fillStyle = s; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill();
      }
      c.strokeStyle = g.kind === 'dust' ? 'rgba(92,82,102,.6)' : 'rgba(96,108,74,.4)'; c.lineCap = 'round'; c.lineWidth = 1.3;
      for (let i = 0; i < 12; i++) { const a = r() * 6.283; const d = g.r * r() * 0.85; const x = g.x + Math.cos(a) * d; const y = g.y + Math.sin(a) * d; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r.range(-7, 7), y + r.range(-7, 7), x + r.range(-11, 11), y + r.range(-6, 6)); c.stroke(); }
      return;
    }
    const tint = g.kind === 'dust' ? ['#8b8194', 0.5] : g.kind === 'smudge' ? ['#8d9a76', 0.55] : [r.pick(['#8a5a3b', '#7a9a45', '#b0506e', '#a5762c']), 0.78];
    c.fillStyle = tint[0];
    c.globalAlpha = tint[1];
    c.beginPath();
    const n = 13;
    const rad = Array.from({ length: n }, () => g.r * r.range(0.72, 1.12));
    const at = i => { const a = i / n * 6.2832; const d = rad[(i + n) % n]; return [g.x + Math.cos(a) * d, g.y + Math.sin(a) * d]; };
    for (let i = 0; i < n; i++) { const [x0, y0] = at(i); const [x1, y1] = at((i + 1) % n); if (!i) c.moveTo((x0 + at(n - 1)[0]) / 2, (y0 + at(n - 1)[1]) / 2); c.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2); }
    c.fill();
    for (let i = 0; i < 8; i++) { const a = r() * 6.283; const d = g.r * r.range(1.05, 1.4); c.beginPath(); c.arc(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, r.range(1.5, 4.5), 0, 7); c.fill(); }
    // wet: a lit rim and a shine
    c.globalAlpha = 0.5; c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.arc(g.x, g.y, g.r * 0.7, 3.5, 4.7); c.stroke();
    c.globalAlpha = 0.25; c.fillStyle = '#2a1430'; c.beginPath(); c.ellipse(g.x + g.r * 0.1, g.y + g.r * 0.3, g.r * 0.6, g.r * 0.4, 0.2, 0, 7); c.fill();
    c.globalAlpha = tint[1] * 0.45;
    c.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) { const a = r() * 6.283; const d = g.r * r() * 0.8; c.beginPath(); c.arc(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, r.range(1.5, 4), 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  function wipeAt(c, x, y, r) {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
    c.restore();
  }

  const sparkle = (x, y, n = 9, size = 1) => {
    for (let i = 0; i < n; i++) {
      const s = { x, y, a: Math.random() * 6.283, d: (16 + Math.random() * 26) * size, r: (4 + Math.random() * 5) * size, t: 0 };
      sparks.push(s);
      stage.tween({ dur: 0.45 + Math.random() * 0.35, fn: ease.line, on: t => { s.t = t; }, done: () => sparks.splice(sparks.indexOf(s), 1) });
    }
  };

  function pic(c, id, x, y, s, rot = 0) {
    const im = itemImage(id);
    if (!im.complete || !im.naturalWidth) return;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.drawImage(im, -s / 2, -s / 2, s, s);
    c.restore();
  }

  function draw(c, dt) {
    tick += dt;
    for (const b of bunnies) {
      if (b.done || over) continue;
      if (b.t < 1) { b.t = Math.min(1, b.t + dt * 2.6); b.x = lerp(b.fx, b.tx, b.t); b.y = lerp(b.fy, b.ty, b.t); } else if ((b.wait -= dt) < 0) {
        b.wait = Math.random() < 0.55 ? 0.05 : 1.4 + Math.random() * 2.2; // a few hops, then a rest
        const a = Math.random() * 6.283;
        Object.assign(b, { fx: b.x, fy: b.y, t: 0, tx: clamp(b.x + Math.cos(a) * 46, 30, W - 30), ty: clamp(b.y + Math.sin(a) * 24, FLOOR + 10, H - 40) });
      }
    }
    // the room stands in a cream mount, like a picture
    L.mount ||= still(L.w, L.h, q => {
      roundRect(q, L.x - 7, L.y - 5, W * L.k + 14, H * L.k + 12, 20);
      shaded(q, ctx.eve ? '#d8c8a8' : '#fffaf0', { blur: 18, dy: 7, alpha: 0.36 });
      grain(q, 'linen', { scale: 0.35 });
    });
    c.drawImage(L.mount, 0, 0, L.w, L.h);
    c.save();
    c.translate(L.x, L.y);
    c.scale(L.k, L.k);
    scene(c);
    c.restore();
    if (!before && art.complete && art.naturalWidth && things.every(t => itemImage(t.id).complete)) before = snap();
    const flying = fx.draw(c, dt);
    return !!held || !!nudge || flying || (!over && bunnies.some(b => !b.done));
  }
  function paintRoom(c) {
    c.drawImage(art, 0, 0, W, H);
    const out = level.room.outside;
    c.beginPath(); c.rect(0, 0, W, 400); grain(c, 'paper', { scale: 0.45, alpha: out ? 0.5 : 0.95 });
    c.beginPath(); c.rect(0, 400, W, 160); grain(c, out ? 'felt' : 'wood', { scale: 0.42, alpha: out ? 0.9 : 0.75 });
    let g = c.createLinearGradient(0, 400, 0, 452); // where wall meets floor
    g.addColorStop(0, 'rgba(50,22,44,.26)'); g.addColorStop(1, 'rgba(50,22,44,0)');
    c.fillStyle = g; c.fillRect(0, 400, W, 60);
    if (!ctx.eve) { // sun through the window, across the wall and floor
      c.save();
      c.globalCompositeOperation = 'soft-light';
      g = c.createLinearGradient(40, 0, 330, 560);
      g.addColorStop(0, 'rgba(255,250,214,.95)'); g.addColorStop(1, 'rgba(255,236,190,.25)');
      c.fillStyle = g;
      for (const [a, b] of [[30, 66], [106, 60]]) { c.beginPath(); c.moveTo(a, 0); c.lineTo(a + b, 0); c.lineTo(a + b + 176, H); c.lineTo(a + 150, H); c.closePath(); c.fill(); }
      c.restore();
    }
    g = c.createRadialGradient(W * 0.45, H * 0.36, 120, W / 2, H / 2, 380);
    g.addColorStop(0, 'rgba(255,248,226,.1)'); g.addColorStop(0.55, 'rgba(60,26,50,0)'); g.addColorStop(1, 'rgba(60,26,50,.3)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  // lamplight over everything in the evening
  function lamplight(c) {
    c.save();
    c.globalCompositeOperation = 'multiply';
    const g = c.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.45, 400);
    g.addColorStop(0, '#fff3da'); g.addColorStop(0.4, '#ecd0bd'); g.addColorStop(1, '#756a9c');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.restore();
  }
  function scene(c) {
    c.save();
    c.beginPath();
    c.roundRect ? c.roundRect(0, 0, W, H, 16) : c.rect(0, 0, W, H);
    c.fillStyle = '#eee';
    c.fill();
    c.clip();
    if (art.complete && art.naturalWidth) {
      L.room ||= still(W, H, paintRoom, Math.min(3.2, L.k * (window.devicePixelRatio || 1)));
      c.drawImage(L.room, 0, 0, W, H);
    }
    // shadows waiting for their things
    for (const t of things) {
      if (t.kind !== 'home' || t.done) continue;
      const im = itemImage(t.id);
      if (!im.complete || !im.naturalWidth) continue;
      const mine = held?.t === t || nudge?.t === t;
      const beat = mine ? 0.5 + 0.5 * Math.sin(tick * 7) : 0;
      const s = t.home.s * (1 + beat * 0.06);
      if (mine) { c.fillStyle = `rgba(255,246,190,${0.3 + beat * 0.4})`; c.beginPath(); c.arc(t.home.x, t.home.y, s * 0.62, 0, 7); c.fill(); }
      c.globalAlpha = mine ? 0.55 : 0.3;
      c.drawImage(shadow(t.id, im), t.home.x - s / 2, t.home.y - s / 2, s, s);
      c.globalAlpha = 1;
    }
    for (const t of things) if (t.done && t.kind === 'home') pic(c, t.id, t.home.x, t.home.y, t.home.s * (1 + (t.pop || 0)));
    c.drawImage(dirt, 0, 0, W, H);
    // a dingy veil that lifts as the room gets clean
    c.fillStyle = `rgba(70,56,50,${0.26 * (1 - clean)})`;
    c.fillRect(0, 0, W, H);
    if (nudge?.g) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.globalAlpha = 0.5 + 0.5 * Math.sin(tick * 7); c.beginPath(); c.arc(nudge.g.x, nudge.g.y, nudge.g.r * 1.35, 0, 7); c.stroke(); c.globalAlpha = 1; }
    const bins = level.room.laundry ? [[BIN, 'trash', gulp.bin], [BASKET, 'wash', gulp.basket]] : [[BIN, 'trash', gulp.bin]];
    for (const [b, kind, g] of bins) {
      const want = (held?.t.kind === kind || nudge?.t?.kind === kind) ? 0.06 + 0.05 * Math.sin(tick * 7) : 0;
      c.fillStyle = 'rgba(42,30,60,.2)';
      c.beginPath(); c.ellipse(b.x, b.y + b.s * 0.46, b.s * 0.42, 7, 0, 0, 7); c.fill();
      if (want) { c.fillStyle = 'rgba(255,246,190,.55)'; c.beginPath(); c.arc(b.x, b.y, b.s * 0.6, 0, 7); c.fill(); }
      pic(c, b.id, b.x, b.y, b.s * (1 + want + g));
    }
    const loose = things.filter(t => !t.done && t !== held?.t).sort((a, b) => a.y - b.y);
    for (const t of loose) {
      const hop = nudge?.t === t ? Math.abs(Math.sin(tick * 5)) * 9 : 0;
      c.fillStyle = 'rgba(42,30,60,.2)';
      c.beginPath(); c.ellipse(t.x, t.y + t.s * 0.36, t.s * 0.4, t.s * 0.11, 0, 0, 7); c.fill();
      pic(c, t.id, t.x, t.y - hop, t.s * (1 - (t.sink || 0)), t.rot);
    }
    for (const s of sparks) {
      const x = s.x + Math.cos(s.a) * s.d * ease.out(s.t);
      const y = s.y + Math.sin(s.a) * s.d * ease.out(s.t);
      const r = s.r * Math.sin(Math.PI * Math.min(1, s.t + 0.15));
      c.fillStyle = '#fffbe0';
      c.strokeStyle = '#f5b83d';
      c.lineWidth = 0.8;
      c.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const q = i % 2 ? r * 0.35 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      c.closePath(); c.fill(); c.stroke();
    }
    for (const b of bunnies) {
      if (b.done) continue;
      const up = Math.sin(b.t * Math.PI) * 15;
      const flat = b.t < 1 ? 1 : 1 + Math.sin(tick * 3 + b.s) * 0.03;
      c.fillStyle = 'rgba(42,30,60,.24)'; c.beginPath(); c.ellipse(b.x, b.y + b.s * 0.34, b.s * (0.36 - up * 0.006), b.s * 0.09, 0, 0, 7); c.fill();
      if (nudge?.b === b) { c.fillStyle = 'rgba(255,246,190,.6)'; c.beginPath(); c.arc(b.x, b.y - up, b.s * 0.7, 0, 7); c.fill(); }
      const blink = (tick * 0.7 + b.s) % 3 < 0.12;
      const art2 = L[blink ? 'bunnyB' : 'bunnyA'] ||= still(80, 80, q => { q.translate(40, 48); paintBunny(q, 80, !blink); }, 3);
      c.save(); c.translate(b.x, b.y - up); c.scale(b.tx < b.fx ? -1 / flat : 1 / flat, flat); c.drawImage(art2, -b.s * 0.62, -b.s * 0.75, b.s * 1.24, b.s * 1.24); c.restore();
    }
    if (ctx.eve) lamplight(c);
    if (held) pic(c, held.t.id, held.x, held.y - 12, held.t.s * lerp(1, 1.25, held.t.lift), lerp(held.t.rot, 0, held.t.lift));
    if (rub) pic(c, 'sponge', rub.x + 6, rub.y + 2, 52, Math.sin(tick * 20) * 0.15);
    c.restore();
  }

  function snap() {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    scene(cv.getContext('2d'));
    return cv;
  }

  function keep() {
    ctx.keep({ things: things.flatMap((t, i) => (t.done ? [i] : [])), grime: grime.flatMap((g, i) => (g.done ? [i] : [])), bunnies: bunnies.flatMap((b, i) => (b.done ? [i] : [])) });
    const from = clean;
    const to = count() / total;
    ctx.progress(to);
    stage.tween({ dur: 0.5, on: t => { clean = lerp(from, to, t); } });
    if (count() === total && !over) {
      over = true;
      nudge = null;
      setTimeout(() => { if (!ctx.live()) return; for (let i = 0; i < 14; i++) setTimeout(() => { if (ctx.live()) sparkle(30 + Math.random() * 300, 40 + Math.random() * 440, 4, 1.4); }, i * 60); ctx.play('big'); }, 350);
      setTimeout(() => {
        if (!ctx.live()) return;
        const body = el('div', { class: 'pair' });
        if (before) body.append(el('figure', {}, before, el('figcaption', {}, 'Before')), el('figure', {}, snap(), el('figcaption', {}, 'After')));
        ctx.win({ title: level.room.name + ', spotless', body, wait: 100 });
      }, 1500);
    }
  }

  function wipe(x, y) {
    const c = dirt.getContext('2d');
    const from = rub || { x, y };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 7));
    let hit = false;
    for (let i = 1; i <= steps; i++) {
      const px = lerp(from.x, x, i / steps);
      const py = lerp(from.y, y, i / steps);
      for (const g of grime) {
        if (g.done || Math.hypot(g.x - px, g.y - py) > g.r * 1.5 + RUB) continue;
        wipeAt(c, px, py, RUB * 0.8);
        hit = true;
        for (const p of g.pts) if (!p.off && Math.hypot(p.x - px, p.y - py) < RUB) p.off = true;
        if (g.pts.filter(p => p.off).length > g.pts.length * 0.86) {
          g.done = true;
          paintDirt();
          sparkle(g.x, g.y, 10);
          ctx.play('match');
          ctx.buzz(12);
          if (nudge?.g === g) nudge = null;
          keep();
        }
      }
    }
    if (hit) { const p = scr(x, y); if (Math.random() < 0.6) fx.burst(p.x, p.y, { n: 1, kind: 'bubble', colors: ['#ffffff', '#dff3ff'], speed: 70, size: 7, gravity: -50, life: 0.9, from: 14 }); }
    if (hit && tick - lastWipe > 0.09) { lastWipe = tick; ctx.play('wipe'); }
    rub = { x, y };
  }

  const at = p => ({ x: (p.x - L.x) / L.k, y: (p.y - L.y) / L.k });
  const scr = (x, y) => ({ x: L.x + x * L.k, y: L.y + y * L.k });
  function catchBunny(b) {
    b.done = true;
    const p = scr(b.x, b.y);
    fx.burst(p.x, p.y, { n: 16, kind: 'fuzz', colors: ['#a59dae', '#c9c2d0', '#8d8497'], speed: 170, size: 8, life: 0.9 });
    fx.burst(p.x, p.y, { n: 6, colors: ['#fff3bf', '#ffd257'], speed: 130, size: 8 });
    ctx.play('squeak'); ctx.play('pop', 5); ctx.buzz(14); ctx.count('bunnies');
    if (nudge?.b === b) nudge = null;
    keep();
  }
  function grab(p) {
    const list = things.filter(t => !t.done).sort((a, b) => b.y - a.y);
    let best = null;
    let near = 1;
    for (const t of list) { const d = Math.hypot(t.x - p.x, t.y - p.y) / Math.max(24, t.s * 0.52); if (d < near) { near = d; best = t; } }
    return best;
  }

  function settle(t) {
    t.done = true;
    if (nudge?.t === t) nudge = null;
    keep();
  }
  function release(p) {
    const { t } = held;
    const x = held.x;
    const y = held.y - 12;
    held = null;
    if (t.kind === 'home' && Math.hypot(t.home.x - x, t.home.y - y) < Math.max(38, t.home.s * 0.72)) {
      ctx.play('pop', count() % 10);
      ctx.buzz(12);
      sparkle(t.home.x, t.home.y);
      stage.tween({ dur: 0.35, on: q => { t.pop = Math.sin(q * Math.PI) * 0.22; } });
      settle(t);
      return;
    }
    const to = t.kind === 'trash' ? BIN : t.kind === 'wash' ? BASKET : null;
    if (to && Math.hypot(to.x - x, to.y - y) < 66) {
      const which = to === BIN ? 'bin' : 'basket';
      t.x = x;
      t.y = y;
      stage.tween({ dur: 0.2, fn: ease.in, on: q => { t.x = lerp(x, to.x, q); t.y = lerp(y, to.y - 26, q) - Math.sin(q * Math.PI) * 26; t.sink = q * 0.75; }, done: () => {
        ctx.play('drop');
        ctx.play('pop', count() % 10);
        ctx.buzz(12);
        settle(t);
        sparkle(to.x, to.y - 30, 6);
        stage.tween({ dur: 0.3, on: q => { gulp[which] = Math.sin(q * Math.PI) * 0.14; } });
      } });
      return;
    }
    // it stays where it is let go, or drops to the floor
    t.x = clamp(x, 20, W - 20);
    t.y = y;
    t.lift = 0;
    const down = clamp(y, FLOOR + 24, H - 24);
    const from = t.y;
    if (Math.abs(down - from) > 4) {
      stage.tween({ dur: 0.16 + Math.abs(down - from) * 0.0011, fn: ease.in, on: q => { t.y = lerp(from, down, q); }, done: () => { ctx.play('bump'); stage.tween({ dur: 0.18, fn: ease.line, on: q => { t.y = down - Math.sin(q * Math.PI) * 8; } }); } });
    } else ctx.play('drop');
    return p;
  }

  stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(s) {
      if (over) return;
      const p = at(s);
      const hop = bunnies.find(b => !b.done && Math.hypot(b.x - p.x, b.y - 6 - p.y) < Math.max(26, b.s * 0.7));
      if (hop) { catchBunny(hop); return; }
      const t = grab(p);
      if (nudge) nudge = null;
      if (t) {
        held = { t, x: p.x, y: p.y };
        t.lift = 0;
        stage.tween({ dur: 0.12, on: q => { t.lift = q; } });
        ctx.play('pick');
        ctx.buzz(4);
      } else { rub = null; wipe(p.x, p.y); }
      ctx.note('');
    },
    move(s) { const p = at(s); if (held) { held.x = p.x; held.y = p.y; } else if (rub) wipe(p.x, p.y); },
    cancel() { if (held) release(); rub = null; },
    up() { if (held) release(); rub = null; },
  });
  const undress = whenDressed(() => { L.room = L.mount = null; before = null; stage.wake(); });
  if (bunnies.some(b => !b.done)) ctx.twist('tidy-bunny', 'Dust bunnies', 'They live under the furniture and hop about on the floor. Tap one to catch it.');
  ctx.progress(clean);
  if (!ctx.saved) ctx.note(ctx.level === 1 ? 'Rub the stains. Drag each thing to its shadow, trash to the can, clothes to the basket.' : level.room.name);
  ctx.tools([
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => {
      const t = things.find(q => !q.done);
      const g = grime.find(q => !q.done);
      const b = bunnies.find(q => !q.done);
      nudge = t ? { t } : g ? { g } : b ? { b } : null;
      stage.wake();
    } },
    { id: 'wipe', icon: 'sponge', label: 'Wipe all', run: () => {
      const list = grime.filter(g => !g.done);
      if (!list.length) return ctx.toast('No stains left.');
      list.forEach((g, i) => setTimeout(() => { if (!ctx.live() || g.done) return; g.done = true; paintDirt(); sparkle(g.x, g.y, 8); ctx.play('match'); keep(); }, i * 160));
    } },
  ]);
  return {
    destroy: () => { undress(); stage.destroy(); },
    test: {
      step: () => { const t = things.find(q => !q.done); if (t) { settle(t); return true; } const g = grime.find(q => !q.done); if (g) { g.done = true; paintDirt(); keep(); return true; } const b = bunnies.find(q => !q.done); if (!b) return false; catchBunny(b); return true; },
      left: () => total - count(),
      where: () => ({ things: things.map(t => ({ ...t })), grime: grime.map(g => ({ x: g.x, y: g.y, r: g.r, done: g.done })), bunnies: bunnies.map(b => ({ x: b.x, y: b.y, done: b.done })), L: { ...L }, BIN, BASKET }),
    },
  };
}
