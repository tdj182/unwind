// Tidy Up: rub the grime away, toss the trash, put things back on their shadows.
import { makeLevel, FLOOR } from '../logic/rooms.js';
import { makeRng } from '../core/rng.js';
import { Stage, clamp, lerp, ease, itemImage } from '../core/stage.js';
import { el } from '../core/ui.js';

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

  const art = new Image();
  art.onload = () => stage?.wake();
  art.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1680" viewBox="0 0 ${W} ${H}">${level.room.art(level.wall)}</svg>`);
  for (const t of [...things, BIN, BASKET, { id: 'sponge' }]) itemImage(t.id, () => stage?.wake());

  const total = things.length + grime.length;
  const count = () => things.filter(t => t.done).length + grime.filter(g => g.done).length;
  clean = count() / total;

  function layout(w, h) {
    L.k = Math.min((w - 16) / W, (h - 6) / H);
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
    c.globalAlpha = tint[1] * 0.45;
    c.fillStyle = g.kind === 'spill' ? '#fff' : '#5c5468';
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
    c.save();
    c.translate(L.x, L.y);
    c.scale(L.k, L.k);
    scene(c);
    c.restore();
    if (!before && art.complete && art.naturalWidth && things.every(t => itemImage(t.id).complete)) before = snap();
    return !!held || !!nudge;
  }
  function scene(c) {
    c.save();
    c.beginPath();
    c.roundRect ? c.roundRect(0, 0, W, H, 16) : c.rect(0, 0, W, H);
    c.fillStyle = '#eee';
    c.fill();
    c.clip();
    if (art.complete && art.naturalWidth) c.drawImage(art, 0, 0, W, H);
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
    ctx.keep({ things: things.flatMap((t, i) => (t.done ? [i] : [])), grime: grime.flatMap((g, i) => (g.done ? [i] : [])) });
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
    if (hit && tick - lastWipe > 0.09) { lastWipe = tick; ctx.play('wipe'); }
    rub = { x, y };
  }

  const at = p => ({ x: (p.x - L.x) / L.k, y: (p.y - L.y) / L.k });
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
  ctx.progress(clean);
  if (!ctx.saved) ctx.note(ctx.level === 1 ? 'Rub the stains. Drag each thing to its shadow, trash to the can, clothes to the basket.' : level.room.name);
  ctx.tools([
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => {
      const t = things.find(q => !q.done);
      const g = grime.find(q => !q.done);
      nudge = t ? { t } : g ? { g } : null;
      stage.wake();
    } },
    { id: 'wipe', icon: 'sponge', label: 'Wipe all', run: () => {
      const list = grime.filter(g => !g.done);
      if (!list.length) return ctx.toast('No stains left.');
      list.forEach((g, i) => setTimeout(() => { if (!ctx.live() || g.done) return; g.done = true; paintDirt(); sparkle(g.x, g.y, 8); ctx.play('match'); keep(); }, i * 160));
    } },
  ]);
  return {
    destroy: () => stage.destroy(),
    test: {
      step: () => { const t = things.find(q => !q.done); if (t) { settle(t); return true; } const g = grime.find(q => !q.done); if (!g) return false; g.done = true; paintDirt(); keep(); return true; },
      left: () => total - count(),
      where: () => ({ things: things.map(t => ({ ...t })), grime: grime.map(g => ({ x: g.x, y: g.y, r: g.r, done: g.done })), L: { ...L }, BIN, BASKET }),
    },
  };
}
