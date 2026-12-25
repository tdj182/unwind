// Patch Match: take patches off the pile, three alike are sewn together and gone.
import { makeLevel, solve, shuffled, underOf } from '../logic/patches.js';
import { makeRng } from '../core/rng.js';
import { Stage, roundRect, itemImage, lerp, clamp } from '../core/stage.js';
import { sprite, grain, seamBox, puff, still, shaded, lighter, darker, whenDressed } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const CLOTH = {
  strawberry: ['#f7a9b8', 'dots'], cactus: ['#bfe0a8', 'gingham'], teapot: ['#f5c3d4', 'stripe'], cupcake: ['#c9e6f5', 'dots'], sunflower: ['#a9d3ef', 'gingham'],
  mushroom: ['#e9dcc0', 'dots'], duck: ['#a5dcd9', 'stripe'], cherries: ['#fbe3a8', 'gingham'], 'teddy-bear': ['#d9c7f0', 'dots'], avocado: ['#f9cfa9', 'stripe'],
  doughnut: ['#b8e3cd', 'dots'], butterfly: ['#fbe0b4', 'stripe'], 'honey-pot': ['#cfd8f6', 'gingham'], peach: ['#c4e3c0', 'dots'], tulip: ['#e6d3f2', 'stripe'],
  watermelon: ['#f8d9e0', 'gingham'], balloon: ['#d4ecf2', 'dots'], lemon: ['#a8c8ee', 'stripe'], pretzel: ['#f4d3bf', 'gingham'], bell: ['#c8b6ea', 'dots'],
};
const EDGE = 0.11; // how thick a patch looks, as a share of its size

function paintPatch(c, s, k) {
  const [base, print] = CLOTH[k] || ['#d9c29a', 'twill'];
  const m = s * 0.045;
  const w = s - m * 2;
  const h = s * (1 - EDGE) - m * 2;
  const x = -s / 2 + m;
  const y = -s / 2 + m;
  const rad = s * 0.17;
  roundRect(c, x, y + s * EDGE, w, h, rad);
  c.fillStyle = darker(base, 0.42); c.fill();
  roundRect(c, x, y + s * EDGE * 0.62, w, h, rad);
  c.fillStyle = darker(base, 0.2); c.fill();
  roundRect(c, x, y, w, h, rad);
  c.fillStyle = base; c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(255,255,255,.42)';
  const u = s / 7;
  if (print === 'dots') for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) { c.beginPath(); c.arc((i + (j % 2 ? 0.5 : 0)) * u, j * u * 0.86 - s * 0.05, u * 0.17, 0, 7); c.fill(); } else if (print === 'stripe') for (let i = -4; i < 5; i++) c.fillRect(i * u, -s, u * 0.45, s * 2);
  else if (print === 'gingham') { c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = -4; i < 5; i++) { c.fillRect(i * u, -s, u / 2, s * 2); c.fillRect(-s, i * u, s * 2, u / 2); } } else { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = u * 0.24; for (let i = -9; i < 10; i++) { c.beginPath(); c.moveTo(i * u * 0.7 - s, s); c.lineTo(i * u * 0.7 + s, -s); c.stroke(); } }
  c.restore();
  roundRect(c, x, y, w, h, rad);
  grain(c, 'linen', { scale: 0.3, alpha: 0.9 });
  puff(c, x, y, w, h, 1.1);
  if (k) { // a pale circle to sit the picture on
    c.fillStyle = 'rgba(255,253,246,.72)';
    c.beginPath(); c.arc(0, y + h / 2, s * 0.335, 0, 7); c.fill();
    const im = itemImage(k);
    const z = s * 0.6;
    if (im.complete && im.naturalWidth) c.drawImage(im, -z / 2, y + h / 2 - z / 2, z, z);
  } else {
    c.fillStyle = 'rgba(90,60,30,.55)'; c.font = `400 ${s * 0.5}px "Bagel Fat One"`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('?', 0, y + h / 2 + s * 0.03);
  }
  const q = s * 0.065;
  seamBox(c, x + q, y + q, w - q * 2, h - q * 2, rad * 0.7, { color: '#fffaf0', wide: Math.max(1.1, s * 0.026), on: s * 0.085, off: s * 0.07 });
}

export function start(ctx) {
  const level = makeLevel(ctx.level, ctx.tricky);
  let { tiles } = level;
  const { above } = level;
  const under = underOf(above);
  let state = ctx.saved?.state || { gone: tiles.map(() => 0), tray: [], aside: [] };
  if (ctx.saved?.k) tiles = tiles.map((t, i) => ({ ...t, k: ctx.saved.k[i] }));
  let cap = ctx.saved?.cap || level.slots;
  let past = [];
  let row = state.tray.map(i => ({ i })); // what the ribbon shows, sewn ones until they are off
  let hint = null;
  let plan = [];
  let streak = 0;
  let tick = 0;
  let intro = 0;
  let bump = null;
  let loaded = 0;
  const vis = tiles.map(() => ({ x: 0, y: 0, s: 0, up: 0, dark: 0 }));
  const order = tiles.map((_, i) => i).sort((a, b) => tiles[a].z - tiles[b].z || tiles[a].y - tiles[b].y);
  const L = {};
  const fx = new Fx();
  let stage = null;
  const names = [...new Set(tiles.map(t => t.k))];
  for (const k of names) { const im = itemImage(k); if (im.complete) loaded++; else im.addEventListener('load', () => { loaded++; stage?.wake(); }, { once: true }); }

  const free = i => !state.gone[i] && above[i].every(j => state.gone[j]);
  const count = () => tiles.length - state.gone.reduce((t, v) => t + v, 0) + state.tray.length + state.aside.length;
  const minX = Math.min(...tiles.map(t => t.x));
  const maxX = Math.max(...tiles.map(t => t.x)) + 2;
  const minY = Math.min(...tiles.map(t => t.y));
  const maxY = Math.max(...tiles.map(t => t.y)) + 2;

  function layout(w, h) {
    L.w = w; L.h = h;
    L.slot = Math.min((w - 34) / cap, 62, h * 0.115);
    L.trayW = L.slot * cap + 18;
    L.trayX = (w - L.trayW) / 2;
    L.trayY = h - L.slot - 26;
    const keep = state.aside.length ? L.slot * 1.12 : 0;
    const room = L.trayY - keep - 14;
    L.u = Math.min((w - 16) / (maxX - minX), (room - 8) / (maxY - minY), 38);
    L.x = (w - (maxX - minX) * L.u) / 2 - minX * L.u;
    L.y = 6 + (room - (maxY - minY) * L.u) / 2 - minY * L.u;
    L.base = null;
  }
  const home = i => ({ x: L.x + (tiles[i].x + 1) * L.u, y: L.y + (tiles[i].y + 1) * L.u, s: L.u * 2 });
  const slot = n => ({ x: L.trayX + 9 + (n + 0.5) * L.slot, y: L.trayY + 9 + L.slot / 2, s: L.slot * 0.98 });
  const asideAt = n => ({ x: L.w / 2 + (n - (state.aside.length - 1) / 2) * L.slot * 1.02, y: L.trayY - L.slot * 0.56, s: L.slot * 0.96 });

  function ribbon(c) {
    const h = L.slot + 18;
    const y = L.trayY;
    // the ribbon runs off both sides, the slots are sewn on it
    const cut = innerWidth > L.w + 24 ? h * 0.36 : 0; // a swallowtail where its ends show
    const band = () => { c.beginPath(); if (cut) { c.moveTo(6, y); c.lineTo(L.w - 6, y); c.lineTo(L.w - 6 - cut, y + h / 2); c.lineTo(L.w - 6, y + h); c.lineTo(6, y + h); c.lineTo(6 + cut, y + h / 2); c.closePath(); } else c.rect(-20, y, L.w + 40, h); };
    band();
    const tone = ctx.eve ? '#a8455f' : '#d9607c';
    shaded(c, tone, { blur: 12, dy: 5, alpha: 0.42 });
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, lighter(tone, 0.22)); g.addColorStop(0.22, tone); g.addColorStop(0.72, darker(tone, 0.08)); g.addColorStop(1, darker(tone, 0.26));
    band(); c.fillStyle = g; c.fill();
    grain(c, 'linen', { scale: 0.25, alpha: 0.6 });
    c.strokeStyle = '#ffe3a6'; c.lineWidth = 1.6; c.setLineDash([6, 4]); c.lineCap = 'round';
    for (const t of [3.5, h - 3.5]) { c.beginPath(); c.moveTo(cut * 0.9, y + t); c.lineTo(L.w - cut * 0.9, y + t); c.stroke(); }
    c.setLineDash([]);
    for (let n = 0; n < cap; n++) {
      const p = slot(n);
      const s = L.slot * 0.9;
      roundRect(c, p.x - s / 2, p.y - s / 2, s, s, s * 0.18);
      c.fillStyle = 'rgba(60,14,34,.26)'; c.fill();
      c.save(); c.clip(); c.shadowColor = 'rgba(40,6,24,.6)'; c.shadowBlur = 8 * (c.dpr || 1); c.shadowOffsetY = 2 * (c.dpr || 1); c.lineWidth = 2; c.strokeStyle = 'rgba(60,14,34,.5)'; roundRect(c, p.x - s / 2 - 1, p.y - s / 2 - 1, s + 2, s + 2, s * 0.2); c.stroke(); c.restore();
    }
  }

  function patch(c, i, v, { dim = 0, face = true, tilt = 0, big = 1 } = {}) {
    const s = v.s * big;
    if (s < 2) return;
    const k = face ? tiles[i].k : '';
    const im = face ? itemImage(k) : null;
    const size = Math.round(L.u * 2.2);
    const ready = !face || (im.complete && im.naturalWidth);
    const cv = sprite(`patch:${k}:${ready ? 1 : 0}`, size, q => paintPatch(q, size, k));
    c.save();
    c.translate(v.x, v.y);
    if (tilt) c.rotate(tilt);
    c.fillStyle = `rgba(44,18,40,${0.24 + v.up * 0.06})`;
    roundRect(c, -s * 0.46 + s * 0.02, -s * 0.36 + v.up * s * 0.2, s * 0.94, s * 0.9, s * 0.2); c.fill();
    c.drawImage(cv, -s / 2, -s / 2, s, s);
    if (dim > 0.01) {
      roundRect(c, -s * 0.455, -s * 0.455, s * 0.91, s * 0.91, s * 0.17);
      c.fillStyle = ctx.eve ? `rgba(26,16,44,${dim * 0.62})` : `rgba(62,36,58,${dim * 0.5})`; c.fill();
    }
    c.restore();
  }

  function draw(c, dt) {
    tick += dt;
    intro = Math.min(1, intro + dt * 1.7);
    let busy = intro < 1;
    L.base ||= still(L.w, L.h, ribbon);
    c.drawImage(L.base, 0, 0, L.w, L.h);
    const glide = (v, to, rate = 17) => {
      const f = 1 - Math.exp(-dt * rate);
      if (!v.s) Object.assign(v, { x: to.x, y: to.y, s: to.s });
      v.x += (to.x - v.x) * f; v.y += (to.y - v.y) * f; v.s += (to.s - v.s) * f;
      const off = Math.abs(to.x - v.x) + Math.abs(to.y - v.y) + Math.abs(to.s - v.s);
      v.up += ((off > L.slot * 0.4 ? 1 : 0) - v.up) * f;
      if (off > 0.4 || v.up > 0.02) busy = true;
      return off;
    };
    for (const i of order) {
      if (state.gone[i]) continue;
      const v = vis[i];
      const at = home(i);
      const come = clamp(intro * 2.2 - tiles[i].z * 0.16, 0, 1);
      if (intro < 1) { Object.assign(v, at); v.y -= (1 - come) ** 2 * L.h * 0.6; if (come <= 0) continue; } else glide(v, at);
      const open = free(i);
      const want = open ? 0 : 1;
      if (Math.abs(v.dark - want) > 0.01) { v.dark = lerp(v.dark, want, 1 - Math.exp(-dt * 12)); busy = true; } else v.dark = want;
      const glow = hint === i;
      const wob = bump?.i === i ? Math.sin(bump.t * 26) * 0.07 * (1 - bump.t) : 0;
      if (bump?.i === i) { bump.t += dt * 2.6; busy = true; if (bump.t >= 1) bump = null; }
      patch(c, i, v, { dim: v.dark, face: !tiles[i].folded || open || v.dark < 0.5, tilt: wob, big: glow ? 1.04 + Math.sin(tick * 7) * 0.05 : 1 });
      if (glow) { busy = true; c.strokeStyle = '#ffcf4a'; c.lineWidth = 3.4; roundRect(c, v.x - v.s * 0.52, v.y - v.s * 0.52, v.s * 1.04, v.s * 1.04, v.s * 0.22); c.stroke(); }
    }
    state.aside.forEach((i, n) => { glide(vis[i], asideAt(n)); patch(c, i, vis[i]); if (hint === i) { busy = true; c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; roundRect(c, vis[i].x - L.slot * 0.5, vis[i].y - L.slot * 0.5, L.slot, L.slot, 9); c.stroke(); } });
    // the ribbon: ones being sewn come together, then puff away
    for (const [n, q] of row.entries()) {
      const v = vis[q.i];
      if (!q.sew) { glide(v, slot(n)); continue; }
      const mid = row.findIndex(z => z.sew === q.sew);
      const off = glide(v, slot(n + (q.sew.t > 0 ? (mid + 1 - n) * Math.min(1, q.sew.t * 1.6) : 0)), 20);
      if (off < L.slot * 0.35) q.in = true;
      busy = true;
    }
    for (const g of new Set(row.map(q => q.sew).filter(Boolean))) {
      const all = row.filter(q => q.sew === g);
      if (g.t === 0 && all.every(q => q.in)) { ctx.play('sew'); g.t = 0.001; }
      if (g.t > 0) g.t += dt * 3.6;
      if (g.t >= 1) {
        const p = vis[all[1].i];
        fx.burst(p.x, p.y, { n: 12, kind: 'spark', colors: ['#fff3bf', '#ffd257', '#ffffff'], speed: 190, size: 8 });
        fx.burst(p.x, p.y, { n: 9, kind: 'fuzz', colors: [CLOTH[tiles[all[1].i].k][0], '#fffaf0'], speed: 150, size: 7, gravity: 240, life: 0.9 });
        ctx.play('pop', streak++);
        ctx.buzz(14);
        row = row.filter(q => q.sew !== g);
      }
    }
    for (const q of [...row].sort((a, b) => vis[a.i].up - vis[b.i].up)) patch(c, q.i, vis[q.i], { big: q.sew?.t > 0 ? 1 + Math.sin(Math.min(1, q.sew.t) * Math.PI) * 0.22 : 1 });
    if (state.tray.length >= cap - 2 && state.tray.length < cap) { // getting full
      busy = true;
      c.strokeStyle = `rgba(255,224,120,${0.45 + 0.4 * Math.sin(tick * 6)})`; c.lineWidth = 3;
      for (let n = state.tray.length; n < cap; n++) { const p = slot(row.length - state.tray.length + n); if (n + row.length - state.tray.length >= cap) break; roundRect(c, p.x - L.slot * 0.45, p.y - L.slot * 0.45, L.slot * 0.9, L.slot * 0.9, L.slot * 0.17); c.stroke(); }
    }
    return fx.draw(c, dt) || busy || loaded < names.length;
  }

  function snap() { past.push(JSON.stringify({ state, row: state.tray })); if (past.length > 60) past.shift(); }
  const keep = () => { ctx.keep({ state, k: tiles.map(t => t.k), cap }); ctx.progress(1 - count() / tiles.length); };

  function take(i, quiet = false) {
    if (state.tray.length >= cap) return false;
    snap();
    const side = state.aside.indexOf(i);
    if (side >= 0) { state.aside.splice(side, 1); if (!state.aside.length) relay(); } else state.gone[i] = 1;
    // next to its own kind
    const k = tiles[i].k;
    const at = state.tray.findLastIndex ? state.tray.findLastIndex(j => tiles[j].k === k) : state.tray.map(j => tiles[j].k).lastIndexOf(k);
    state.tray.splice(at < 0 ? state.tray.length : at + 1, 0, i);
    const rowAt = row.map(q => (q.sew ? null : tiles[q.i].k)).lastIndexOf(k);
    row.splice(rowAt < 0 ? row.length : rowAt + 1, 0, { i });
    vis[i].up = 1;
    if (plan[0] === i) plan.shift(); else plan = [];
    hint = null;
    if (!quiet) { ctx.play('pick'); ctx.buzz(5); }
    const same = state.tray.filter(j => tiles[j].k === k);
    if (same.length === 3) {
      state.tray = state.tray.filter(j => tiles[j].k !== k);
      const g = { t: 0 };
      for (const q of row) if (!q.sew && same.includes(q.i)) q.sew = g;
    } else streak = 0;
    keep();
    stage.wake();
    if (!count()) ctx.win({ wait: 1300 });
    else if (state.tray.length >= cap) setTimeout(() => { if (ctx.live() && state.tray.length >= cap) stuck(); }, 420);
    return true;
  }

  function stuck() {
    ctx.stuck({ title: 'The ribbon is full', text: 'No three alike on it. No harm done.', buttons: [{ label: 'Set 3 aside', main: true, run: aside }, { label: 'Undo', run: undo }] });
  }
  function undo() {
    const was = past.pop();
    if (!was) return ctx.toast('Nothing to undo yet.');
    ({ state } = JSON.parse(was));
    row = state.tray.map(i => ({ i }));
    hint = null;
    plan = [];
    streak = 0;
    keep();
    relay();
  }
  function aside() {
    if (!state.tray.length) return ctx.toast('The ribbon is empty.');
    if (state.aside.length > 3) return ctx.toast('Use some of the ones set aside first.');
    snap();
    const go = state.tray.splice(0, 3);
    state.aside.push(...go);
    row = row.filter(q => !go.includes(q.i));
    plan = [];
    hint = null;
    ctx.play('whoosh');
    keep();
    relay();
  }
  function shuffle() {
    past = [];
    tiles = shuffled(tiles, above, { ...state, under }, makeRng(Date.now() >>> 0), cap);
    hint = null;
    plan = [];
    ctx.play('whoosh');
    for (const [i, v] of vis.entries()) if (!state.gone[i]) { v.x = lerp(v.x, L.w / 2, 0.7); v.y = lerp(v.y, L.h * 0.35, 0.7); }
    keep();
    stage.wake();
  }
  function more() {
    if (cap > level.slots) return ctx.toast('That is as long as the ribbon gets.');
    cap++;
    plan = [];
    ctx.play('pop', 5);
    keep();
    relay();
  }
  function relay() { layout(L.w, L.h); stage.wake(); }
  function next() {
    if (!plan.length) plan = solve(tiles, above, { ...state, under }, { cap }) || [];
    return plan[0] ?? null;
  }

  stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(p) {
      if (intro < 1) return;
      for (const i of state.aside) if (Math.hypot(vis[i].x - p.x, vis[i].y - p.y) < L.slot * 0.55) { take(i); return; }
      for (let n = order.length - 1; n >= 0; n--) {
        const i = order[n];
        if (state.gone[i]) continue;
        const q = home(i);
        if (Math.abs(p.x - q.x) > L.u * 0.98 || Math.abs(p.y - q.y) > L.u * 0.98) continue;
        if (free(i)) { ctx.note(''); take(i); } else { bump = { i, t: 0 }; ctx.play('bump'); ctx.buzz(4); if (hint !== null) hint = null; }
        return;
      }
    },
  });
  const undress = whenDressed(() => { L.base = null; stage.wake(); });
  ctx.progress(1 - count() / tiles.length);
  if (ctx.level === 1) ctx.note('Take three of the same patch.');
  if (tiles.some(t => t.folded)) ctx.twist('patches-folded', 'Folded patches', 'Some patches are folded over with a ? on the back. You see what they are once nothing lies on them.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { hint = next(); if (hint === null) ctx.toast('Tight spot. Set some aside or shuffle.'); stage.wake(); } },
    { id: 'aside', icon: 'aside', label: 'Set aside', run: aside },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', run: shuffle },
    { id: 'more', icon: 'plus', label: 'Longer', run: more },
  ]);
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { const i = next(); return i === null ? false : take(i); }, left: count, aim: () => { const i = next(); return i === null ? null : [[state.aside.includes(i) ? { x: vis[i].x, y: vis[i].y } : home(i)]]; } } };
}
