// Rug Wash: hose off the mud, soap it, scrub up a foam, rinse, push the water out.
import { makeLevel, paintRug } from '../logic/rugs.js';
import { makeRng } from '../core/rng.js';
import { Stage, roundRect, clamp, lerp, itemImage } from '../core/stage.js';
import { still, grain, whenDressed, lighter, darker, mix } from '../core/skin.js';
import { Fx } from '../core/fx.js';
import { el } from '../core/ui.js';
import { earn } from '../core/wallet.js';

const RW = 300; // the rug is this wide in its own units, whatever the screen
const M = 17; // room round it for the fringe
const CELL = 10;
const STEPS = [
  { id: 'hose', layer: 'mud', r: 36, loop: 'spray', note: 'Hose the mud off.', done: 'Mud gone.' },
  { id: 'soap', layer: 'soap', r: 38, loop: 'foam', note: 'Squeeze soap all over it.' },
  { id: 'brush', layer: 'grime', r: 37, loop: 'brush', note: 'Scrub it into a foam.' },
  { id: 'hose', layer: 'foam', r: 40, loop: 'rinse', note: 'Rinse the foam away.' },
  { id: 'blade', layer: 'wet', r: 46, loop: 'squeegee', note: 'Push the water out.' },
];
const LOST = { bell: 'a bell', crown: 'a crown', yarn: 'a ball of yarn', duck: 'a rubber duck', 'safety-pin': 'a safety pin', cookie: 'a cookie', trophy: 'a trophy', thread: 'a spool of thread', scissors: 'the good scissors', 'teddy-bear': 'a small bear' };
const SOAPS = [['#f58fb4', '#ffd9e6'], ['#6fc7e8', '#d6f3ff'], ['#8fd69a', '#e2f9e0'], ['#c3a0f0', '#eee2ff'], ['#f7c75c', '#fff0c4']];

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const r = makeRng('rugplay:' + ctx.level);
  const RH = RW * level.shape[1];
  const W = RW + M * 2;
  const H = RH + M * 2;
  const Q = Math.min(2.4, (window.devicePixelRatio || 1) * 1.25);
  const soapTint = r.pick(SOAPS);
  const lostId = r.pick(Object.keys(LOST));
  const lost = { id: lostId, name: LOST[lostId], x: M + RW * r.range(0.25, 0.75), y: M + RH * r.range(0.25, 0.75), rot: r.range(-0.6, 0.6), found: !!ctx.saved?.found, t: 0 };
  const stains = Array.from({ length: level.stains }, () => ({ x: M + RW * r.range(0.16, 0.84), y: M + RH * r.range(0.12, 0.88), r: r.range(18, 30), kind: r.int(0, 2), color: r.pick(['#5a3420', '#7a2440', '#2f3a66', '#6d5a1c']), seed: r.int(1, 1e6), left: 1 }));

  let step = clamp(ctx.saved?.step || 0, 0, 4);
  let grid = null;
  let cols = 0;
  let rows = 0;
  let total = 1;
  let left = 1;
  let pointer = null; // where the tool works, in rug units
  let hover = null;
  let down = false;
  let auto = null;
  let ending = 0; // the end of a step: what is left fades
  let tick = 0;
  let quiet = 0;
  let angle = 0; // of the squeegee
  let wiggle = 0;
  let before = null;
  let stage = null;
  const view = { k: 1, x: 0, y: 0 };
  const L = {};
  const fx = new Fx();

  // ---------- the rug and what is on it ----------
  function shape(c, grow = 0) {
    if (level.round) { c.beginPath(); c.arc(W / 2, H / 2, RW / 2 + grow, 0, 7); } else {
      const f = level.fringe ? M * 0.78 : 0;
      roundRect(c, M - grow, M - grow - f, RW + grow * 2, RH + (grow + f) * 2, 5 + grow);
    }
  }
  const within = (x, y) => (level.round ? Math.hypot(x - W / 2, y - H / 2) < RW / 2 : x > M && x < M + RW && y > M - (level.fringe ? 10 : 0) && y < M + RH + (level.fringe ? 10 : 0));

  function paintClean(c) {
    if (level.fringe) {
      c.lineCap = 'round';
      for (const [y, d] of [[M, -1], [M + RH, 1]]) for (let x = M + 3; x < M + RW; x += 5.2) {
        const lean = Math.sin(x * 1.7) * 1.6;
        for (const [w, col, o] of [[3.4, darker(level.col[1], 0.3), 0.7], [2.5, level.col[1], 0]]) {
          c.strokeStyle = col; c.lineWidth = w;
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean, y + d * 7, x + lean * 1.6, y + d * (M * 0.72) + o); c.stroke();
        }
      }
    }
    c.save();
    if (level.round) { c.beginPath(); c.arc(W / 2, H / 2, RW / 2, 0, 7); } else roundRect(c, M, M, RW, RH, 5);
    c.clip();
    c.save(); c.translate(M, M); paintRug(c, RW, RH, level); c.restore();
    // the pile
    c.beginPath(); c.rect(M, M, RW, RH);
    grain(c, 'felt', { scale: 0.34, alpha: 1 });
    c.lineWidth = 0.7;
    for (let y = M; y < M + RH; y += 2.6) { c.strokeStyle = (y / 2.6 | 0) % 2 ? 'rgba(255,255,255,.07)' : 'rgba(20,8,30,.09)'; c.beginPath(); c.moveTo(M, y); c.lineTo(M + RW, y); c.stroke(); }
    const g = c.createLinearGradient(M, M, M + RW * 0.4, M + RH);
    g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(24,10,40,.12)');
    c.fillStyle = g; c.fillRect(M, M, RW, RH);
    c.restore();
    // whipped edge
    c.strokeStyle = darker(level.col[4], 0.15); c.lineWidth = 3;
    if (level.round) { c.beginPath(); c.arc(W / 2, H / 2, RW / 2 - 1, 0, 7); } else roundRect(c, M + 1, M + 1, RW - 2, RH - 2, 5);
    c.stroke();
    c.strokeStyle = lighter(level.col[4], 0.35); c.lineWidth = 1.6; c.setLineDash([1.6, 3.4]);
    c.stroke();
    c.setLineDash([]);
  }

  const blob = (c, x, y, rad, color, a) => {
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, color); g.addColorStop(0.55, color); g.addColorStop(1, color + '00');
    c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); c.globalAlpha = 1;
  };

  function paintMud(c) {
    const q = makeRng('mud:' + ctx.level);
    const { tint, blots } = level.dirt;
    c.save(); shape(c, 2.5); c.clip();
    c.globalAlpha = lerp(0.82, 0.95, level.heavy); c.fillStyle = tint; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    for (let i = 0; i < 70; i++) blob(c, q.range(0, W), q.range(0, H), q.range(16, 58), q.chance(0.55) ? blots : lighter(tint, 0.12), q.range(0.16, 0.42));
    // something walked over it
    c.fillStyle = blots;
    const track = q.range(0.25, 0.7) * W;
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const y = i / 8 * H + (s > 0 ? 14 : 0);
      const x = track + s * 13 + Math.sin(i * 0.9) * 22;
      c.globalAlpha = 0.5;
      c.beginPath(); c.ellipse(x, y, 7, 6, 0, 0, 7); c.fill();
      for (const [a, b] of [[-7, -8], [-2.5, -11], [2.5, -11], [7, -8]]) { c.beginPath(); c.arc(x + a, y + b, 2.6, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
    c.beginPath(); c.rect(0, 0, W, H);
    grain(c, 'felt', { scale: 0.55, alpha: 1 });
    // clods, lit from above
    for (let i = 0; i < 46 * level.heavy; i++) {
      const x = q.range(M, W - M);
      const y = q.range(M, H - M);
      const s = q.range(1.6, 6);
      c.fillStyle = 'rgba(16,8,10,.4)'; c.beginPath(); c.ellipse(x + s * 0.3, y + s * 0.6, s * 1.15, s * 0.8, 0, 0, 7); c.fill();
      c.fillStyle = darker(tint, 0.1); c.beginPath(); c.ellipse(x, y, s, s * 0.78, 0, 0, 7); c.fill();
      c.fillStyle = lighter(tint, 0.25); c.beginPath(); c.ellipse(x - s * 0.2, y - s * 0.3, s * 0.5, s * 0.26, 0, 0, 7); c.fill();
    }
    // thin spots, where the pattern shows through
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 12 * (1.2 - level.heavy); i++) blob(c, q.range(0, W), q.range(0, H), q.range(18, 46), '#000000', q.range(0.25, 0.6));
    c.restore();
  }

  function paintGrime(c) {
    const q = makeRng('grime:' + ctx.level);
    const base = mix(level.dirt.tint, '#a58f6d', 0.45);
    c.save(); shape(c); c.clip();
    c.globalAlpha = 0.6; c.fillStyle = base; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    for (let i = 0; i < 46; i++) blob(c, q.range(0, W), q.range(0, H), q.range(20, 62), q.chance(0.6) ? level.dirt.tint : base, q.range(0.1, 0.34));
    c.restore();
  }

  function paintStain(c, s) {
    const q = makeRng(s.seed);
    if (s.kind === 0) { // the bottom of a mug
      c.strokeStyle = s.color; c.globalAlpha = 0.6; c.lineWidth = 3.4;
      c.beginPath(); c.arc(s.x, s.y, s.r * 0.72, 0.5, 6.4); c.stroke();
      c.globalAlpha = 0.24; c.fillStyle = s.color; c.fill();
    } else {
      c.fillStyle = s.color; c.globalAlpha = s.kind === 1 ? 0.62 : 0.5;
      c.beginPath();
      for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.283; const k = s.r * (0.62 + 0.2 * Math.sin(a * 3 + s.seed) + 0.13 * Math.sin(a * 7 + s.seed * 2)); c.lineTo(s.x + Math.cos(a) * k, s.y + Math.sin(a) * k); }
      c.fill();
      for (let i = 0; i < 6; i++) { const a = q() * 6.283; const d = s.r * q.range(0.95, 1.4); c.beginPath(); c.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, q.range(1.2, 3.6), 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
  }

  function paintWet(c) {
    const q = makeRng('wet:' + ctx.level);
    c.save(); shape(c, 1); c.clip();
    c.fillStyle = 'rgba(24,42,78,.36)'; c.fillRect(0, 0, W, H);
    c.lineCap = 'round';
    for (let i = 0; i < 90; i++) { // the light on standing water
      const x = q.range(0, W);
      const y = q.range(0, H);
      const s = q.range(6, 26);
      c.strokeStyle = `rgba(225,242,255,${q.range(0.08, 0.3)})`; c.lineWidth = q.range(1, 3.4);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.5, y - s * 0.24, x + s, y); c.stroke();
    }
    c.restore();
  }

  function dress() {
    L.clean = still(W, H, paintClean, Q);
    // what went before stays as it was; a layer is only painted while it is needed
    L.mud = L.mud || still(W, H, step === 0 ? paintMud : () => {}, Q);
    L.grime = L.grime || still(W, H, step <= 2 ? paintGrime : () => {}, Q);
    L.wet = L.wet || still(W, H, paintWet, Q);
    L.soap = L.soap || still(W, H, () => {}, Q);
    L.foam = L.foam || still(W, H, () => {}, Q);
    L.dab = still(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#000'); g.addColorStop(0.62, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 1);
    if (step === 2) for (let y = M + 18; y < H - M; y += 34) for (let x = M + 10; x < W - M; x += 4) gel(x, y);
    if (step === 3) for (let i = 0; i < 520; i++) puff(r.range(M, W - M), r.range(M, H - M), 0.1);
    stage?.wake();
  }

  function snapshot() {
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * 1.4); cv.height = Math.round(H * 1.4);
    const c = cv.getContext('2d');
    c.scale(1.4, 1.4);
    c.fillStyle = '#b9c2c6'; c.fillRect(0, 0, W, H);
    c.drawImage(L.clean, 0, 0, W, H);
    return [cv, c];
  }
  function beforeShot() {
    const [cv, c] = snapshot();
    const under = still(W, H, paintGrime, 1.4);
    c.globalCompositeOperation = 'multiply'; c.drawImage(under, 0, 0, W, H); c.globalCompositeOperation = 'source-over';
    c.drawImage(still(W, H, paintMud, 1.4), 0, 0, W, H);
    return cv;
  }

  // ---------- the work ----------
  function setGrid() {
    cols = Math.ceil(W / CELL);
    rows = Math.ceil(H / CELL);
    grid = new Float32Array(cols * rows);
    total = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * CELL;
      const y = (j + 0.5) * CELL;
      if (!within(x, y)) continue;
      let v = 1;
      if (step === 2) for (const s of stains) if (Math.hypot(s.x - x, s.y - y) < s.r) v = 2.7;
      grid[j * cols + i] = v;
      total += v;
    }
    left = total;
  }
  const frac = () => 1 - left / total;

  // take power off every cell under the tool; the squeegee is a bar, the rest are round
  function hit(x, y, rad, power, bar = null) {
    const i0 = Math.max(0, Math.floor((x - rad) / CELL));
    const i1 = Math.min(cols - 1, Math.floor((x + rad) / CELL));
    const j0 = Math.max(0, Math.floor((y - rad) / CELL));
    const j1 = Math.min(rows - 1, Math.floor((y + rad) / CELL));
    let got = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const v = grid[j * cols + i];
      if (v <= 0) continue;
      const dx = (i + 0.5) * CELL - x;
      const dy = (j + 0.5) * CELL - y;
      let p;
      if (bar !== null) {
        const along = Math.abs(dx * Math.cos(bar) + dy * Math.sin(bar));
        const across = Math.abs(-dx * Math.sin(bar) + dy * Math.cos(bar));
        if (along > rad || across > 11) continue;
        p = power;
      } else {
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        p = power * (1.15 - 0.6 * d / rad);
      }
      const t = Math.min(v, p);
      grid[j * cols + i] = v - t;
      got += t;
    }
    left = Math.max(0, left - got);
    return got;
  }
  function erase(cv, x, y, rad, a) {
    const c = cv.getContext('2d');
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = Math.min(1, a);
    c.drawImage(L.dab, x - rad, y - rad, rad * 2, rad * 2);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  let gelAt = null;
  let gelWas = null;
  function gel(x, y) {
    wiggle += 0.42;
    const p = { x: x + Math.sin(wiggle * 0.7) * 5, y: y + Math.sin(wiggle) * 17 };
    const c = L.soap.getContext('2d');
    if (gelAt && Math.hypot(gelAt.x - p.x, gelAt.y - p.y) < 40) {
      c.save(); shape(c, -1); c.clip();
      c.lineCap = c.lineJoin = 'round';
      const line = (pts, w, color, o) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); for (const q of pts) if (q) c.lineTo(q.x, q.y + o); c.stroke(); };
      c.globalCompositeOperation = 'destination-over'; // the shade goes under what is there
      line([gelAt, p], 11, darker(soapTint[0], 0.4), 2.2);
      c.globalCompositeOperation = 'source-over';
      line([gelAt, p], 9.5, soapTint[0], 0);
      line([gelWas, gelAt, p], 2.8, soapTint[1], -2);
      c.restore();
      gelWas = gelAt;
    } else gelWas = null;
    gelAt = p;
  }

  // a clump of suds; dirty ones first
  const suds = [0, 1, 2].map(k => still(40, 40, c => {
    const q = makeRng('suds' + k);
    const list = Array.from({ length: 12 }, () => { const a = q() * 6.283; const d = q() * 12; return [20 + Math.cos(a) * d, 20 + Math.sin(a) * d, q.range(3, 7.5)]; });
    for (const [x, y, s] of list) { c.fillStyle = 'rgba(120,140,170,.34)'; c.beginPath(); c.arc(x + 0.5, y + 1.3, s + 0.7, 0, 7); c.fill(); }
    for (const [x, y, s] of list) {
      const g = c.createRadialGradient(x - s * 0.3, y - s * 0.4, 0, x, y, s);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, k === 2 ? mix('#ffffff', level.dirt.tint, 0.26) : '#f6faff'); g.addColorStop(1, k === 2 ? mix('#ffffff', level.dirt.tint, 0.4) : '#d9e6f5');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    }
  }, 2));
  function puff(x, y, dirty) {
    if (!within(x, y)) return;
    const c = L.foam.getContext('2d');
    const s = 22 + Math.random() * 22;
    c.drawImage(suds[Math.random() < dirty ? 2 : Math.random() < 0.5 ? 0 : 1], x - s / 2, y - s / 2, s, s);
  }

  const S = () => STEPS[step];
  // the tool at (x, y) for a stretch of time (hose) or a stretch of way (the others)
  function work(x, y, dt, way) {
    if (ending || step > 4) return;
    const s = S();
    quiet = 0;
    if (s.id === 'hose') {
      const p = Math.min(1, dt * 11 + way * 0.022);
      hit(x, y, s.r, p);
      erase(L[s.layer], x, y, s.r * 1.12, p);
      const wet = step === 0 ? mix(level.dirt.tint, '#bcd6e8', frac() * 0.8) : '#eef6ff';
      if (Math.random() < 0.75) {
        const at = scr(x, y);
        fx.burst(at.x, at.y, { n: 2, kind: step ? 'bubble' : 'dot', colors: [wet, '#d9efff', lighter(wet, 0.3)], speed: 170, size: 3.4 * view.k, gravity: 340, life: 0.5, from: s.r * 0.5 * view.k });
      }
    } else if (s.id === 'soap') {
      hit(x, y, s.r, 0.085 * way);
      gel(x, y);
    } else if (s.id === 'brush') {
      const p = 0.024 * way;
      hit(x, y, s.r, p);
      erase(L.grime, x, y, s.r * 1.15, p * 0.95);
      erase(L.soap, x, y, s.r, p * 0.85);
      if (Math.random() < way * 0.17) { const a = Math.random() * 6.283; const d = Math.random() * s.r * 0.95; puff(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.75 - frac()); }
      for (const q of stains) if (q.left > 0 && Math.hypot(q.x - x, q.y - y) < q.r + s.r) q.left = meanAt(q);
      if (Math.random() < 0.12) { const at = scr(x, y); fx.burst(at.x, at.y, { n: 1, kind: 'bubble', colors: ['#ffffff', '#dff0ff'], speed: 60, size: 6 * view.k, gravity: -60, life: 1.1, from: s.r * 0.8 * view.k }); }
    } else {
      hit(x, y, s.r, 0.2 * way, angle);
      const c = L.wet.getContext('2d');
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.translate(x, y); c.rotate(angle);
      c.globalAlpha = Math.min(1, way * 0.34);
      c.fillRect(-s.r, -7, s.r * 2, 14);
      c.restore();
      if (Math.random() < 0.3) { const at = scr(x + Math.cos(angle) * s.r * (Math.random() * 2 - 1), y + Math.sin(angle) * s.r * (Math.random() * 2 - 1)); fx.burst(at.x, at.y, { n: 1, kind: 'dot', colors: ['#cfe6f5', '#e9f6ff'], speed: 60, size: 2.6 * view.k, gravity: 260, life: 0.45 }); }
    }
    ctx.progress((step + frac()) / 5);
    if (step === 0 && !lost.found && valueAt(lost.x, lost.y) <= 0.05) find();
    if (frac() > 0.955) finish();
  }
  const valueAt = (x, y) => grid[Math.floor(y / CELL) * cols + Math.floor(x / CELL)];
  function meanAt(q) {
    let t = 0;
    let n = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (Math.hypot((i + 0.5) * CELL - q.x, (j + 0.5) * CELL - q.y) < q.r) { t += Math.min(1, grid[j * cols + i] / 2.7); n++; }
    return n ? t / n : 0;
  }

  function find() {
    lost.found = true;
    const at = scr(lost.x, lost.y);
    fx.burst(at.x, at.y, { n: 12, colors: ['#fff3bf', '#ffd257', '#ffffff'], speed: 170, size: 8 });
    ctx.play('coin', 3);
    earn(2);
    ctx.toast(`There was ${lost.name} under there. +2 yarn`);
    stage.tween({ dur: 1.5, fn: t => t, on: t => { lost.t = t; } });
  }

  function finish() {
    if (ending) return;
    ending = 0.001;
    auto = null;
    ctx.loop(S().loop, false);
    ctx.play('match');
    ctx.buzz(18);
    const was = step;
    for (let i = 0; i < 7; i++) { const at = scr(M + Math.random() * RW, M + Math.random() * RH); fx.burst(at.x, at.y, { n: 3, colors: ['#ffffff', '#fff3bf'], speed: 40, size: 8, life: 0.8 }); }
    stage.tween({ dur: 0.45, on: t => { ending = Math.max(0.001, t); }, done: () => {
      const gone = STEPS[was].layer;
      if (gone !== 'soap') { const c = L[gone].getContext('2d'); c.clearRect(0, 0, W, H); }
      if (was === 2) { L.soap.getContext('2d').clearRect(0, 0, W, H); for (const q of stains) q.left = 0; for (let i = 0; i < 90; i++) puff(M + Math.random() * RW, M + Math.random() * RH, 0); }
      ending = 0;
      step++;
      if (step > 4) return clean();
      begin();
    } });
  }

  function begin() {
    setGrid();
    gelAt = null;
    ctx.note(S().note);
    ctx.progress(step / 5);
    ctx.keep({ step, found: lost.found });
    tools();
    stage.wake();
  }

  function clean() {
    ctx.note('');
    ctx.tools([]);
    const [after] = snapshot();
    for (let i = 0; i < 16; i++) { const at = scr(M + Math.random() * RW, M + Math.random() * RH); setTimeout(() => { if (!ctx.live()) return; fx.burst(at.x, at.y, { n: 4, colors: ['#ffffff', '#fff3bf', '#ffd257'], speed: 60, size: 11, life: 0.9 }); stage.wake(); }, i * 70); }
    stage.tween({ dur: 0.9, on: t => { L.lift = Math.sin(t * Math.PI); } });
    const fig = (cv, name) => el('figure', {}, cv, el('figcaption', {}, name));
    ctx.win({ wait: 1500, title: 'Good as new.', body: el('div', { class: 'pair' }, fig(before || beforeShot(), 'Before'), fig(after, 'After')) });
  }

  function tools() {
    const list = [['hose', 'hose', 'Hose', [0, 3]], ['soap', 'soap', 'Soap', [1]], ['brush', 'brush', 'Brush', [2]], ['blade', 'blade', 'Squeegee', [4]]];
    ctx.tools([
      ...list.map(([id, icon, label, at]) => {
        const on = at.includes(step);
        const did = !on && at.every(k => k < step);
        return { id, icon, label, on, kind: did ? 'did' : '', plain: true, run: () => ctx.toast(on ? S().note : did ? 'That part is done.' : `Next up: the ${S().id === 'blade' ? 'squeegee' : S().id}.`) };
      }),
      { id: 'finish', icon: 'wand', label: 'Finish', run: () => sweep() },
    ]);
  }
  // does the rest of a step by itself, back and forth
  function sweep() {
    if (auto || ending || step > 4 || !L.clean) return;
    const gap = S().r * 1.25;
    const pts = [];
    for (let y = M + gap * 0.42, k = 0; y < H - M * 0.4; y += gap, k++) pts.push(...(k % 2 ? [[W - M, y], [M, y]] : [[M, y], [W - M, y]]));
    auto = { pts, i: 0, t: 0 };
    stage.wake();
  }

  const scr = (x, y) => ({ x: view.x + x * view.k, y: view.y + y * view.k });
  const rug = p => ({ x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k });

  function moveTo(p, dt) {
    const from = pointer || p;
    const way = Math.hypot(p.x - from.x, p.y - from.y);
    if (way > 1.5 && S().id === 'blade') {
      const want = Math.atan2(p.y - from.y, p.x - from.x) + Math.PI / 2;
      let d = Math.atan2(Math.sin(want - angle), Math.cos(want - angle));
      if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; // a blade works both ways
      angle += d * Math.min(1, way / 34);
    }
    const n = Math.max(1, Math.ceil(way / 6));
    const was = step;
    for (let i = 1; i <= n && step === was && !ending; i++) work(lerp(from.x, p.x, i / n), lerp(from.y, p.y, i / n), dt / n, way / n);
    pointer = p;
  }

  // ---------- drawing ----------
  function draw(c, dt) {
    if (!L.clean) return false; // still loading the grain
    tick += dt;
    quiet += dt;
    if (auto) {
      const a = auto.pts[auto.i];
      const b = auto.pts[auto.i + 1];
      if (!b) { auto = null; ctx.loop(S()?.loop, false); if (!ending) { for (const k of grid.keys()) grid[k] = 0; left = 0; finish(); } } else {
        ctx.loop(S().loop, true);
        auto.t += dt * 1150 / Math.max(30, Math.hypot(b[0] - a[0], b[1] - a[1]));
        const t = Math.min(1, auto.t);
        moveTo({ x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t) }, dt);
        if (auto && t >= 1) { auto.i++; auto.t = 0; }
      }
    } else if (down && pointer && S()?.id === 'hose') work(pointer.x, pointer.y, dt, 0);

    const { k } = view;
    const lift = (L.lift || 0) * 7;
    // wet ground round the rug
    c.save();
    c.translate(view.x + W * k / 2, view.y + H * k / 2 + 10);
    c.fillStyle = ctx.eve ? 'rgba(6,10,24,.3)' : 'rgba(40,58,84,.2)';
    c.beginPath();
    for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283; const q = 1 + 0.03 * Math.sin(a * 5 + ctx.level) + 0.025 * Math.sin(a * 9); c.lineTo(Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.55 * W * k * 0.545 * q, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.55 * H * k * 0.53 * q); }
    c.fill();
    c.restore();
    c.save();
    c.translate(view.x, view.y);
    c.scale(k, k);
    c.save(); c.translate(2 + lift * 0.4, 5 + lift); shape(c); c.fillStyle = 'rgba(24,16,44,.34)'; c.fill(); c.restore();
    c.translate(0, -lift * 0.5);
    const layer = (name, a = 1, mode) => { if (a <= 0) return; if (mode) c.globalCompositeOperation = mode; c.globalAlpha = a; c.drawImage(L[name], 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
    const fade = name => (ending && S()?.layer === name ? 1 - ending : 1);
    layer('clean');
    if (step <= 2) {
      layer('grime', fade('grime'), 'multiply');
      for (const s of stains) if (s.left > 0.02) { c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 1; s.cv ||= still(W, H, q => paintStain(q, s), 1.4); c.globalAlpha = Math.min(1, s.left * 1.3) * fade('grime'); c.drawImage(s.cv, 0, 0, W, H); c.restore(); }
    }
    if (step <= 4) layer('wet', fade('wet'));
    if (!lost.found || lost.t < 1) {
      const im = itemImage(lost.id, () => stage.wake());
      if (im.complete && im.naturalWidth && step === 0) {
        const t = lost.t;
        c.save(); c.translate(lost.x, lost.y - t * 70); c.rotate(lost.rot * (1 - t)); c.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
        const s = 42 * (1 + 0.5 * Math.sin(Math.min(1, t * 2) * Math.PI));
        c.drawImage(im, -s / 2, -s / 2, s, s);
        c.restore();
      }
    }
    if (step === 0) layer('mud', fade('mud'));
    if (step === 1 || step === 2) layer('soap', step === 2 && ending ? 1 - ending : 1);
    if (step === 2 || step === 3) layer('foam', fade('foam'));

    // spots that were missed twinkle once most of it is done
    if (!ending && step <= 4 && frac() > 0.8 && !auto) {
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (grid[j * cols + i] < 0.25) continue;
        const a = 0.35 + 0.35 * Math.sin(tick * 5 + i + j);
        c.fillStyle = `rgba(255,214,90,${a})`;
        c.beginPath(); c.arc((i + 0.5) * CELL, (j + 0.5) * CELL, 3.2, 0, 7); c.fill();
      }
    }
    c.restore();

    const flying = fx.draw(c, dt);
    // the tool: in hand, under the mouse, or showing the way on the first rug
    let at = auto || down ? pointer : hover;
    let ghost = false;
    if (!at && step <= 4 && !ending) { ghost = true; const t = tick * 0.9; at = { x: W * (0.5 + 0.3 * Math.sin(t)), y: H * (0.62 + 0.06 * Math.cos(t * 2)) }; }
    if (at && step <= 4 && !ending) { c.save(); if (ghost) c.globalAlpha = 0.8; const p = scr(at.x, at.y); c.translate(p.x, p.y); c.scale(k, k); tool(c, S(), (down || auto) && !ghost); c.restore(); }
    return down || !!auto || flying || ending > 0 || (ghost && quiet < 12) || (step <= 4 && frac() > 0.8);
  }

  function tool(c, s, on) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (s.id === 'hose') {
      const nx = 62;
      const ny = 92;
      if (on) { // the fan of water
        const g = c.createLinearGradient(0, 0, nx, ny);
        g.addColorStop(0, 'rgba(235,248,255,.75)'); g.addColorStop(1, 'rgba(235,248,255,.3)');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(nx - 4, ny - 8); c.lineTo(-s.r * 0.86, s.r * 0.36); c.quadraticCurveTo(-s.r * 0.8, -s.r * 0.7, s.r * 0.72, -s.r * 0.62); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.85)';
        for (let i = 0; i < 9; i++) { const a = Math.random(); c.lineWidth = 0.8 + Math.random() * 1.4; c.beginPath(); const x = lerp(-s.r * 0.86, s.r * 0.72, a); const y = lerp(s.r * 0.36, -s.r * 0.62, a) - Math.sin(a * 3.14) * 12; const q = Math.random() * 0.5; c.moveTo(lerp(x, nx, q), lerp(y, ny, q)); c.lineTo(lerp(x, nx, q + 0.3), lerp(y, ny, q + 0.3)); c.stroke(); }
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, s.r * (0.8 + Math.random() * 0.2), s.r * 0.6, -0.4, 0, 7); c.stroke();
      }
      c.save(); c.translate(nx, ny); c.rotate(-0.6);
      for (const [w, col, dx] of [[15, 'rgba(20,12,40,.3)', 5], [13, '#2f8f5b', 0], [4, '#6fc48f', -2.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(dx, 40); c.bezierCurveTo(dx + 4, 80, dx + 70, 90, dx + 60, 190); c.stroke(); }
      body(c, -9, 6, 18, 38, 6, '#e0574a');
      body(c, -6.5, -8, 13, 17, 4, '#f3c14b');
      c.strokeStyle = '#5b2a2a'; c.lineWidth = 4; c.beginPath(); c.moveTo(12, 14); c.quadraticCurveTo(20, 24, 12, 36); c.stroke();
      c.restore();
    } else if (s.id === 'soap') {
      c.save(); c.translate(16, -12); c.rotate(-2.45 + (on ? Math.sin(tick * 14) * 0.05 : 0));
      body(c, -17, 14, 34, 58, 9, soapTint[0]);
      c.fillStyle = '#fffaf0'; roundRect(c, -12, 28, 24, 26, 4); c.fill();
      c.fillStyle = soapTint[0]; for (const [x, y, q] of [[-3, 40, 5], [5, 45, 3.4], [4, 36, 2.6]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }
      body(c, -7, 2, 14, 13, 3, '#fff6e0');
      c.restore();
      if (on) { c.strokeStyle = soapTint[0]; c.lineWidth = 5; c.beginPath(); c.moveTo(14, -11); c.lineTo(Math.sin(wiggle * 0.7) * 5, Math.sin(wiggle) * 17); c.stroke(); }
    } else if (s.id === 'brush') {
      c.save(); c.rotate(-0.35 + (on ? Math.sin(tick * 26) * 0.07 : 0));
      c.fillStyle = 'rgba(20,12,40,.3)'; roundRect(c, -34, -13, 72, 42, 16); c.fill();
      c.strokeStyle = '#f7ecd2'; c.lineWidth = 2.6;
      for (let i = 0; i < 17; i++) { const x = -31 + i * 3.9; const b = on ? Math.sin(tick * 30 + i) * 2.5 : 0; c.beginPath(); c.moveTo(x, 10); c.lineTo(x + b, 23); c.stroke(); }
      body(c, -36, -20, 72, 34, 15, '#c98a4e', 'wood');
      c.strokeStyle = '#4a7fb5'; c.lineWidth = 11; c.beginPath(); c.moveTo(-20, -4); c.quadraticCurveTo(0, -20, 20, -4); c.stroke();
      c.strokeStyle = '#7fb1df'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-18, -7); c.quadraticCurveTo(0, -22, 18, -7); c.stroke();
      c.restore();
    } else {
      c.save(); c.rotate(angle);
      if (on) { // the ridge of water it pushes along
        c.fillStyle = 'rgba(214,236,250,.75)';
        for (const d of [-1, 1]) { c.beginPath(); c.moveTo(-s.r, 0); for (let i = 0; i <= 12; i++) c.lineTo(-s.r + i / 12 * s.r * 2, d * (6 + Math.sin(tick * 18 + i * 1.7) * 2.4)); c.lineTo(s.r, 0); c.fill(); }
      }
      const side = Math.cos(angle) >= 0 ? 1 : -1;
      c.strokeStyle = 'rgba(20,12,40,.26)'; c.lineWidth = 12; c.beginPath(); c.moveTo(4, side * 14); c.lineTo(4, side * 100); c.stroke();
      c.strokeStyle = '#f3c14b'; c.lineWidth = 11; c.beginPath(); c.moveTo(0, side * 6); c.lineTo(0, side * 94); c.stroke();
      c.strokeStyle = '#ffe6a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-2.5, side * 8); c.lineTo(-2.5, side * 92); c.stroke();
      body(c, -s.r - 2, -2 + side * 4, s.r * 2 + 4, 12 * side, 5, '#5f7fb8');
      c.fillStyle = '#2d2838'; roundRect(c, -s.r, -3.5, s.r * 2, 7, 2.5); c.fill();
      c.restore();
    }
  }
  function body(c, x, y, w, h, rad, color, name) {
    if (h < 0) { y += h; h = -h; }
    const g = c.createLinearGradient(x, y, x + w, y + h * 0.4);
    g.addColorStop(0, lighter(color, 0.3)); g.addColorStop(0.45, color); g.addColorStop(1, darker(color, 0.25));
    roundRect(c, x, y, w, h, rad); c.fillStyle = g; c.fill();
    if (name) grain(c, name, { scale: 0.3, alpha: 0.9 });
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.4; roundRect(c, x + 1.4, y + 1.4, w - 2.8, h - 2.8, rad - 1); c.stroke();
  }

  stage = new Stage(ctx.stageEl, {
    size(w, h) {
      view.k = Math.min((w - 14) / W, (h - 14) / H);
      view.x = (w - W * view.k) / 2;
      view.y = (h - H * view.k) / 2;
    },
    draw,
    hover(p) { hover = rug(p); quiet = 0; stage.wake(); },
    down(p) {
      if (step > 4 || auto || !L.clean) return;
      down = true;
      hover = null;
      gelAt = null;
      pointer = rug(p);
      ctx.loop(S().loop, true);
      if (S().id !== 'hose') work(pointer.x, pointer.y, 0, 1);
    },
    move(p) { if (down && step <= 4) { if (!ending) ctx.loop(S().loop, true); moveTo(rug(p), 0); } },
    cancel() { lift(); },
    up() { lift(); },
  });
  function lift() { down = false; if (!auto) for (const s of STEPS) ctx.loop(s.loop, false); }

  const undress = whenDressed(() => { dress(); before = beforeShot(); });
  begin();
  if (ctx.level === 1 && step === 0) ctx.note('Hold and rub to hose the mud off.');

  return {
    destroy() { undress(); stage.destroy(); },
    test: {
      step: () => { if (step > 4) return false; for (const k of grid.keys()) grid[k] = 0; left = 0; finish(); return true; },
      left: () => 5 - step,
      state: () => ({ step, frac: frac(), view, W, H }),
    },
  };
}
