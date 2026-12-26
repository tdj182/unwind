// Rug Wash. Every tool is used in its own way: the mallet breaks up clumps, each
// spot wants the right cleaner, soap is laid in lines that spread, the brush likes
// circles, the rinse herds the foam off, the squeegee wants one long pull.
import { makeLevel, paintRug, jobs, CURES, WIDE } from '../logic/rugs.js';
import { makeRng } from '../core/rng.js';
import { Stage, roundRect, clamp, lerp, itemImage } from '../core/stage.js';
import { still, grain, whenDressed, lighter, darker, mix } from '../core/skin.js';
import { Fx } from '../core/fx.js';
import { el, calm } from '../core/ui.js';
import { earn } from '../core/wallet.js';

const RW = WIDE; // the rug is this wide in its own units, whatever the screen
const M = 17; // room round it for the fringe
const CELL = 10;
const [CHIP, HOSE, SPOT, SOAP, BRUSH, RINSE, DRY] = [0, 1, 2, 3, 4, 5, 6];
const STEPS = [
  { id: 'chip', note: 'Tap the clumps to break them up.' },
  { id: 'hose', layer: 'mud', r: 46, loop: 'spray', note: 'Hose the mud off.' },
  { id: 'spot', note: '' },
  { id: 'soap', r: 44, loop: 'foam', note: 'Drag lines of soap. They spread out.' },
  { id: 'brush', layer: 'grime', r: 40, loop: 'brush', note: 'Scrub in circles to build up the suds.' },
  { id: 'hose', layer: 'foam', r: 40, loop: 'rinse', note: 'Chase the foam off the edge.' },
  { id: 'blade', layer: 'wet', r: 58, loop: 'squeegee', note: 'One long pull, right over the edge.' },
];
const LAST = STEPS.length - 1;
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
  const todo = jobs(level);
  const clods = todo.clods.map(q => ({ ...q, x: q.x + M, y: q.y + M, hp: 1 }));
  const spots = todo.spots.map(q => ({ ...q, x: q.x + M, y: q.y + M, kinds: q.kinds.slice(), fizz: 0, shake: 0 }));
  const layers = spots.reduce((t, q) => t + q.kinds.length, 0);
  let cleaner = 'vinegar';
  let lines = []; // of soap, each a list of points: { x, y, at }
  let clumps = []; // foam on the move
  let clumps0 = 1;
  let swirl = 0; // 0 to 1: how round the brush is going
  let turn = 0;
  let mark = null; // where the brush's way was last looked at
  let carry = 0; // water in front of the squeegee
  let pulls = 0;
  let pulled = false; // this stroke took some water over the edge
  let byHand = !ctx.saved; // for the line on the last sheet

  let step = clamp(ctx.saved?.step || 0, 0, LAST);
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

  // one spot, drawn round 0, 0
  function paintSpot(c, kind, seed) {
    const q = makeRng(seed + kind);
    const lump = (r, a) => { c.beginPath(); for (let i = 0; i <= 28; i++) { const t = i / 28 * 6.283; const k = r * (1 + a * Math.sin(t * 3 + seed) + a * 0.6 * Math.sin(t * 5 + seed * 2)); c.lineTo(Math.cos(t) * k, Math.sin(t) * k); } c.closePath(); };
    if (kind === 'coffee') { // the bottom of a mug, and a splash
      c.fillStyle = 'rgba(82,42,18,.42)'; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.fill();
      c.strokeStyle = 'rgba(58,26,10,.9)'; c.lineWidth = 4.6; c.beginPath(); c.arc(0, 0, 23, 0.4, 6.3); c.stroke();
      c.fillStyle = 'rgba(58,26,10,.8)';
      for (let i = 0; i < 6; i++) { const a = q() * 6.283; const d = q.range(28, 36); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, q.range(1.6, 4), 0, 7); c.fill(); }
    } else if (kind === 'grease') { // a shiny yellow smear
      c.fillStyle = 'rgba(120,92,8,.55)'; lump(31, 0.1); c.fill();
      c.fillStyle = 'rgba(232,190,44,.72)'; lump(27, 0.1); c.fill();
      c.strokeStyle = 'rgba(255,250,200,.9)'; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath(); c.arc(-2, -2, 18, 3.5, 4.7); c.stroke();
      c.beginPath(); c.arc(-2, -2, 11, 3.7, 4.3); c.stroke();
    } else { // chewed, and trodden on
      c.fillStyle = 'rgba(60,10,40,.45)'; c.save(); c.translate(1.5, 4); lump(18, 0.12); c.fill(); c.restore();
      c.fillStyle = '#d9558f'; lump(18, 0.12); c.fill();
      c.fillStyle = '#f58fbd'; c.save(); c.translate(-1.5, -2.5); lump(13.5, 0.14); c.fill(); c.restore();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(-2, -3, 8.5, 3.4, 4.6); c.stroke();
      c.strokeStyle = 'rgba(150,40,96,.6)'; c.lineWidth = 1.8; for (const y of [2, 7]) { c.beginPath(); c.moveTo(-6, y); c.quadraticCurveTo(1, y + 3, 9, y - 1); c.stroke(); }
    }
  }
  const pics = new Map();
  function spot(c, q) {
    if (!q.kinds.length) return;
    c.save();
    c.translate(q.x + Math.sin(q.shake * 24) * q.shake * 7, q.y);
    q.kinds.forEach((kind, i) => {
      const key = kind + q.seed;
      if (!pics.has(key)) pics.set(key, still(90, 90, p => { p.translate(45, 45); paintSpot(p, kind, q.seed); }, Q));
      const top = i === q.kinds.length - 1;
      c.globalAlpha = (top ? 1 - q.fizz : 1) * (ending && step === SPOT ? 1 - ending : 1);
      const s = 90 * (top ? 1 + q.fizz * 0.12 : 1) * (q.kinds.length > 1 && i === 0 && kind === 'gum' ? 1.5 : 1);
      c.drawImage(pics.get(key), -s / 2, -s / 2, s, s);
    });
    if (step === SPOT && !q.busy && !ending) {
      const good = CURES[topOf(q)] === cleaner;
      const beat = still_ ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 4.5);
      c.globalAlpha = 1;
      c.beginPath(); c.arc(0, 0, good ? 40 + beat * 4 : 40, 0, 7);
      if (good) { c.strokeStyle = `rgba(255,214,90,${0.25 + beat * 0.25})`; c.lineWidth = 11; c.stroke(); c.strokeStyle = '#ffe28a'; c.lineWidth = 3.6; c.stroke(); } else { c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2; c.setLineDash([4, 7]); c.stroke(); }
    }
    c.restore();
  }
  function clod(c, q) {
    if (q.hp <= 0) return;
    const jig = q.hot > 0 ? Math.sin(tick * 60) * 1.6 : 0;
    q.cv ||= still(70, 70, p => {
      const g = makeRng(q.seed);
      const { tint, blots } = level.dirt;
      // a flat cake of earth, cracked, with pebbles and grass in it
      const n = 11;
      const rim_ = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + g.range(-0.16, 0.16); const d = q.r * g.range(0.86, 1.22); return [Math.cos(a) * d, Math.sin(a) * d * 0.88]; });
      const cake = (k, dy) => { p.beginPath(); for (const [x, y] of rim_) p.lineTo(35 + x * k, 34 + y * k + dy); p.closePath(); };
      p.lineJoin = 'round';
      p.fillStyle = p.strokeStyle = 'rgba(14,6,10,.36)'; p.lineWidth = 5; cake(1.06, 5); p.fill(); p.stroke();
      p.fillStyle = p.strokeStyle = darker(blots, 0.28); p.lineWidth = 4; cake(1, 2.6); p.fill(); p.stroke();
      const top = lighter(tint, 0.2);
      p.fillStyle = p.strokeStyle = top; cake(0.95, -1); p.fill(); p.stroke();
      p.save(); cake(0.98, -1); p.clip();
      for (let i = 0; i < 16; i++) { p.fillStyle = g.chance(0.5) ? tint : lighter(tint, 0.34); p.globalAlpha = 0.5; p.beginPath(); p.arc(35 + g.range(-1, 1) * q.r, 33 + g.range(-1, 1) * q.r, g.range(1.5, 5), 0, 7); p.fill(); }
      p.globalAlpha = 1;
      p.strokeStyle = darker(blots, 0.2); p.lineWidth = 1.7;
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + g(); p.beginPath(); p.moveTo(35 + g.range(-2, 2), 33 + g.range(-2, 2)); for (let k = 1; k <= 3; k++) p.lineTo(35 + Math.cos(a + g.range(-0.35, 0.35)) * q.r * k * 0.36, 33 + Math.sin(a + g.range(-0.35, 0.35)) * q.r * k * 0.32); p.stroke(); }
      p.restore();
      for (let i = 0; i < 4; i++) { const a = g() * 6.283; const d = q.r * g.range(0.3, 0.8); const z = g.range(2, 3.8); const x = 35 + Math.cos(a) * d; const y = 33 + Math.sin(a) * d * 0.85; p.fillStyle = 'rgba(20,10,14,.5)'; p.beginPath(); p.ellipse(x + 0.6, y + 1.4, z, z * 0.8, 0, 0, 7); p.fill(); p.fillStyle = g.pick(['#b9b4ac', '#938c86', '#d2c8b8']); p.beginPath(); p.ellipse(x, y, z, z * 0.78, 0, 0, 7); p.fill(); }
      p.lineCap = 'round'; p.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = g() * 6.283; const x = 35 + Math.cos(a) * q.r * 0.8; const y = 33 + Math.sin(a) * q.r * 0.7; p.strokeStyle = i % 2 ? '#86a648' : '#5f8236'; p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + g.range(-5, 5), y - 6, x + g.range(-9, 9), y - g.range(7, 12)); p.stroke(); }
    }, Q);
    // knocked, it comes apart in four
    const gap = (1 - q.hp) * 7;
    if (!gap) c.drawImage(q.cv, q.x - 35, q.y - 35, 70, 70);
    else for (let i = 0; i < 4; i++) {
      const a = q.seed % 6 + i * 1.5708;
      c.save();
      c.translate(q.x + jig + Math.cos(a + 0.785) * gap, q.y + Math.sin(a + 0.785) * gap);
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 40, a, a + 1.5708); c.closePath(); c.clip();
      c.drawImage(q.cv, -35, -35, 70, 70);
      c.restore();
    }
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
    L.mud = L.mud || still(W, H, step <= HOSE ? paintMud : () => {}, Q);
    L.grime = L.grime || still(W, H, step <= BRUSH ? paintGrime : () => {}, Q);
    L.wet = L.wet || still(W, H, paintWet, Q);
    L.soap = L.soap || still(W, H, () => {}, Q);
    L.foam = L.foam || still(W, H, () => {}, Q);
    L.dab = still(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#000'); g.addColorStop(0.62, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 1);
    if (step === BRUSH) { if (!lines.length) lines = lanes(); bake(); }
    if (step === RINSE && !clumps.length) lather();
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
      grid[j * cols + i] = 1;
      total++;
    }
    left = total;
  }
  const clear = () => 1 - left / total;
  // how much of this step is done
  const frac = () => {
    if (step === CHIP) return 1 - clods.reduce((t, q) => t + Math.max(0, q.hp), 0) / clods.length;
    if (step === SPOT) return 1 - spots.reduce((t, q) => t + q.kinds.length, 0) / layers;
    if (step === RINSE) return 1 - clumps.length / clumps0;
    return clear();
  };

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
    if (ending || step > LAST) return;
    const s = S();
    quiet = 0;
    if (s.id === 'hose') {
      const p = Math.min(1, dt * 11 + way * 0.022);
      if (step === HOSE) {
        hit(x, y, s.r, p);
        erase(L.mud, x, y, s.r * 1.12, p);
      } else shove(x, y, dt, way);
      const wet = step === HOSE ? mix(level.dirt.tint, '#bcd6e8', clear() * 0.8) : '#eef6ff';
      if (Math.random() < 0.75) {
        const at = scr(x, y);
        fx.burst(at.x, at.y, { n: 2, kind: step === RINSE ? 'bubble' : 'dot', colors: [wet, '#d9efff', lighter(wet, 0.3)], speed: 170, size: 3.4 * view.k, gravity: 340, life: 0.5, from: s.r * 0.5 * view.k });
      }
    } else if (s.id === 'soap') squeeze(x, y);
    else if (s.id === 'brush') {
      const p = way * lerp(0.0035, 0.05, swirl);
      const rad = brushR();
      hit(x, y, rad, p);
      erase(L.grime, x, y, rad * 1.15, p * 0.95);
      erase(L.soap, x, y, rad, p * 0.85);
      if (Math.random() < way * lerp(0.08, 0.34, swirl)) { const a = Math.random() * 6.283; const d = Math.random() * rad * 0.95; puff(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.75 - frac()); }
      if (Math.random() < 0.12) { const at = scr(x, y); fx.burst(at.x, at.y, { n: 1, kind: 'bubble', colors: ['#ffffff', '#dff0ff'], speed: 60, size: 6 * view.k, gravity: -60, life: 1.1, from: s.r * 0.8 * view.k }); }
    } else {
      if (carry < 640) carry += hit(x, y, s.r, 0.2 * way, angle);
      if (rim({ x, y }) < 2) over({ x, y });
      const c = L.wet.getContext('2d');
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.translate(x, y); c.rotate(angle);
      c.globalAlpha = Math.min(1, way * 0.34);
      c.fillRect(-s.r, -7, s.r * 2, 14);
      c.restore();
      if (Math.random() < 0.3) { const at = scr(x + Math.cos(angle) * s.r * (Math.random() * 2 - 1), y + Math.sin(angle) * s.r * (Math.random() * 2 - 1)); fx.burst(at.x, at.y, { n: 1, kind: 'dot', colors: ['#cfe6f5', '#e9f6ff'], speed: 60, size: 2.6 * view.k, gravity: 260, life: 0.45 }); }
    }
    ctx.progress((step + frac()) / STEPS.length);
    if (step === HOSE && !lost.found && valueAt(lost.x, lost.y) <= 0.05) find();
    check();
  }
  function check() {
    if (ending || step > LAST) return;
    if (step === CHIP || step === SPOT || step === RINSE) { if (frac() < 1) return; } else if (step === DRY) { if (clear() < 0.955 || carry > 6) return; if (pulled) { pulls++; pulled = false; } } else if (clear() < (step === SOAP ? 0.965 : 0.955)) return;
    finish();
  }

  // ---------- each tool's own way of working ----------
  // two or three good knocks break a clump, and its crumbs are left for the hose
  let struck = -9;
  const still_ = calm();
  function knock(q) {
    const at = scr(q.x, q.y);
    const { tint, blots } = level.dirt;
    struck = tick;
    pointer = { x: q.x, y: q.y };
    q.hp -= 1 / (q.r > 20 ? 3 : 2);
    if (q.hp < 0.05) q.hp = 0;
    q.hot = 0.16;
    fx.burst(at.x, at.y, { n: q.hp ? 7 : 20, kind: 'patch', colors: [lighter(tint, 0.2), tint, blots], speed: q.hp ? 190 : 330, size: (q.hp ? 6 : 10) * view.k, gravity: 620, life: 0.7, from: q.r * 0.5 * view.k });
    ctx.play(q.hp ? 'clunk' : 'thud');
    ctx.buzz(q.hp ? 9 : 20);
    if (!q.hp) {
      ctx.play('pop', clods.filter(z => !z.hp).length);
      fx.ring(at.x, at.y, q.r * 2 * view.k, '#fff3d6');
      const c = L.mud.getContext('2d');
      const g = makeRng(q.seed + 5);
      c.save(); shape(c, 2.5); c.clip();
      for (let i = 0; i < 24; i++) { const a = g() * 6.283; const d = q.r * g.range(0.2, 1.9); const z = g.range(1.4, 4.4); const x = q.x + Math.cos(a) * d; const y = q.y + Math.sin(a) * d; c.fillStyle = 'rgba(16,8,10,.4)'; c.beginPath(); c.arc(x + 0.7, y + 1.4, z, 0, 7); c.fill(); c.fillStyle = g.chance(0.5) ? lighter(tint, 0.2) : tint; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); }
      c.restore();
    }
    ctx.progress((step + frac()) / STEPS.length);
    if (!auto) check();
  }
  function knockAt(p) {
    let q = null;
    let near = 48;
    for (const z of clods) { const d = Math.hypot(z.x - p.x, z.y - p.y); if (z.hp > 0 && d < near) { near = d; q = z; } }
    if (q) knock(q); else { struck = tick; ctx.play('tap'); }
  }

  const CLEANERS = { vinegar: ['Vinegar', 'coffee', 'Vinegar lifts coffee.'], soda: ['Soda', 'grease', 'Soda soaks up grease.'], ice: ['Ice', 'gum', 'Ice makes gum let go.'] };
  let wanted = null; // the cleaner to switch to, which its button shows
  const topOf = q => q.kinds[q.kinds.length - 1];
  const waiting = id => spots.filter(q => q.kinds.length && !q.busy && CURES[topOf(q)] === id).length;
  // says what the cleaner in hand is for, or which one to take next
  function guide() {
    const [name, kind, does] = CLEANERS[cleaner];
    wanted = null;
    if (waiting(cleaner)) ctx.note(`${does} Tap the glowing spots.`);
    else {
      wanted = Object.keys(CLEANERS).find(waiting) || null;
      if (wanted) ctx.note(`No more ${kind} for ${name.toLowerCase()}. Switch to ${CLEANERS[wanted][0]}.`);
    }
    tools();
    stage.wake();
  }
  function treat(q, done) {
    const kind = q.kinds[q.kinds.length - 1];
    q.busy = true;
    if (!auto) { wanted = null; tools(); }
    ctx.play(cleaner === 'ice' ? 'glass' : cleaner === 'soda' ? 'whoosh' : 'squish');
    stage.tween({ dur: 0.75, fn: t => t, on: t => {
      q.fizz = t;
      if (Math.random() < 0.5) { const at = scr(q.x, q.y); fx.burst(at.x, at.y, { n: 1, kind: cleaner === 'ice' ? 'spark' : 'bubble', colors: cleaner === 'ice' ? ['#dff5ff', '#ffffff'] : ['#ffffff', '#fff3c8'], speed: 60, size: 6 * view.k, gravity: -70, life: 0.7, from: 16 * view.k }); }
    }, done: () => {
      q.kinds.pop();
      q.fizz = 0;
      q.busy = false;
      const at = scr(q.x, q.y);
      ctx.buzz(10);
      if (q.kinds.length) ctx.play('pick'); else { ctx.play('pop', layers - spots.reduce((t, s) => t + s.kinds.length, 0)); fx.burst(at.x, at.y, { n: 9, colors: ['#fff3bf', '#ffffff'], speed: 120, size: 8 }); }
      ctx.progress((step + frac()) / STEPS.length);
      done?.();
      if (auto) return;
      check();
      if (ending) return;
      guide();
      if (q.kinds.length && wanted) { wanted = CURES[topOf(q)]; tools(); } // the one just uncovered comes first
      if (q.kinds.length) ctx.note(wanted ? `There is ${topOf(q)} under the ${kind}. Switch to ${CLEANERS[wanted][0]}.` : `There is ${topOf(q)} under the ${kind}.`);
    } });
  }
  function dabAt(p) {
    let q = null;
    let near = 46;
    for (const s of spots) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (s.kinds.length && !s.busy && d < near) { near = d; q = s; } }
    if (!q) return;
    const kind = q.kinds[q.kinds.length - 1];
    if (CURES[kind] === cleaner) { treat(q); return; }
    ctx.play('bump');
    wanted = CURES[kind];
    ctx.note(`That is ${kind}. Switch to ${CLEANERS[wanted][0]}.`);
    tools();
    stage.tween({ dur: 0.4, on: t => { q.shake = 1 - t; } });
  }

  // a line of soap follows the finger and runs out to both sides
  let laying = false; // the line is still being drawn
  function squeeze(x, y) {
    const line = lines[lines.length - 1];
    const end = laying && line[line.length - 1];
    if (end && Math.hypot(end.x - x, end.y - y) < 8) return;
    if (!laying) lines.push([]);
    laying = true;
    lines[lines.length - 1].push({ x, y, at: tick });
    hit(x, y, S().r, 9);
  }
  const spread = q => { const t = clamp((tick - q.at) / 0.6, 0, 1); return 0.2 + 0.8 * (1 - (1 - t) ** 3); };
  const running = () => step === SOAP && lines.some(line => tick - line[line.length - 1].at < 0.7);
  const lanes = () => { const out = []; for (let y = M + 26; y < H - M + 20; y += 55) { const line = []; for (let x = M; x <= W - M; x += 9) line.push({ x, y, at: -9 }); out.push(line); } return out; };
  function paintSoap(c) {
    const pool = (grow, dy) => { c.beginPath(); for (const line of lines) line.forEach((q, i) => { const rad = (46 + 3 * Math.sin(i * 0.8 + q.y)) * spread(q) + grow; c.moveTo(q.x + rad, q.y + dy); c.arc(q.x, q.y + dy, rad, 0, 7); }); c.fill(); };
    c.fillStyle = darker(soapTint[0], 0.3); pool(1, 2.4);
    c.fillStyle = soapTint[0]; pool(0, 0);
    // the bead itself, wavy as it leaves the bottle
    c.lineCap = c.lineJoin = 'round';
    for (const line of lines) {
      const way = () => { c.beginPath(); line.forEach((q, i) => { const a = line[Math.max(0, i - 1)]; const b = line[Math.min(line.length - 1, i + 1)]; const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; const o = Math.sin(i * 1.15) * 8; c.lineTo(q.x - (b.y - a.y) / d * o, q.y + (b.x - a.x) / d * o); }); if (line.length === 1) c.lineTo(line[0].x + 0.1, line[0].y); c.stroke(); };
      c.strokeStyle = darker(soapTint[0], 0.16); c.lineWidth = 10; way();
      c.strokeStyle = soapTint[1]; c.lineWidth = 6.5; way();
    }
  }
  function bake() { const c = L.soap.getContext('2d'); c.clearRect(0, 0, W, H); for (const line of lines) for (const q of line) q.at = -9; c.save(); shape(c, -1); c.clip(); paintSoap(c); c.restore(); }

  // going round and round builds suds under the brush, and it reaches further
  function whirl(p) {
    if (!mark) { mark = { ...p, a: null }; return; }
    const way = Math.hypot(p.x - mark.x, p.y - mark.y);
    if (way < 5) return;
    const a = Math.atan2(p.y - mark.y, p.x - mark.x);
    let d = mark.a === null ? 0 : Math.atan2(Math.sin(a - mark.a), Math.cos(a - mark.a));
    if (Math.abs(d) > 2) d = 0; // straight back again is not a turn
    turn += (d / way - turn) * Math.min(1, way / 240); // a whole loop or two, not just the end of a row
    swirl += (clamp((Math.abs(turn) - 0.013) * 75, 0, 1) - swirl) * Math.min(1, way / 90);
    mark = { ...p, a };
  }
  const brushR = () => lerp(32, 60, swirl);

  // foam slides away from the water, and off the edge
  function lather() {
    clumps = [];
    for (let y = M + 6, k = 0; y < H - M + 6; y += 25, k++) for (let x = M + (k % 2 ? 4 : 17); x < W - M + 6; x += 27) {
      if (within(x, y)) clumps.push({ x: x + Math.random() * 8 - 4, y: y + Math.random() * 8 - 4, vx: 0, vy: 0, s: 42 + Math.random() * 14, k: Math.floor(Math.random() * 3), life: 1 });
    }
    clumps0 = clumps.length;
    L.foam.getContext('2d').clearRect(0, 0, W, H);
  }
  const REACH = 58;
  function shove(x, y, dt, way) {
    const push = dt * 1500 + way * 16;
    for (const q of clumps) {
      const dx = q.x - x;
      const dy = q.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > REACH) continue;
      const f = push * (1.1 - d / REACH);
      q.vx += dx / d * f;
      q.vy += dy / d * f;
      q.life -= dt * 0.35; // and the last of it melts
    }
  }
  function drift(dt) {
    if (step !== RINSE || !clumps.length) return false;
    let moving = false;
    const slow = Math.exp(-dt * 4.2);
    clumps = clumps.filter(q => {
      const v = Math.hypot(q.vx, q.vy);
      if (v > 3) {
        moving = true;
        const m = Math.min(1, 420 / v);
        q.vx *= m * slow; q.vy *= m * slow;
        q.x += q.vx * dt; q.y += q.vy * dt;
      }
      if (within(q.x, q.y) && q.life > 0) return true;
      const at = scr(q.x, q.y);
      fx.burst(at.x, at.y, { n: 3, kind: 'bubble', colors: ['#ffffff', '#dff0ff'], speed: 70, size: 6 * view.k, gravity: 90, life: 0.6 });
      if (tick - (drift.at || 0) > 0.07) { drift.at = tick; ctx.play('pop', Math.floor(frac() * 12)); }
      return false;
    });
    ctx.progress((step + frac()) / STEPS.length);
    if (!auto) check();
    return moving;
  }

  // the squeegee's water has to go over an edge; let go early and it runs back
  const rim = p => (level.round ? RW / 2 - Math.hypot(p.x - W / 2, p.y - H / 2) : Math.min(p.x - M, M + RW - p.x, p.y - M, M + RH - p.y));
  function over(p) {
    if (carry > 6) {
      const at = scr(p.x, p.y);
      fx.burst(at.x, at.y, { n: 16, kind: 'dot', colors: ['#cfe6f5', '#e9f6ff', '#ffffff'], speed: 220, size: 4.4 * view.k, gravity: 420, life: 0.6, from: 24 * view.k });
      ctx.play('whoosh');
      ctx.buzz(10);
      pulled = true;
    }
    carry = 0;
  }
  function letGo(p) {
    const spill = carry > 6 && rim(p) >= 30;
    if (!spill) over(p);
    if (spill || pulled) pulls++;
    pulled = false;
    if (!spill) { check(); return; }
    const rad = 24 + Math.min(26, Math.sqrt(carry) * 1.4);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * CELL;
      const y = (j + 0.5) * CELL;
      if (!within(x, y) || Math.hypot(x - p.x, y - p.y) > rad) continue;
      left += 1 - grid[j * cols + i];
      grid[j * cols + i] = 1;
    }
    const c = L.wet.getContext('2d');
    c.save(); shape(c, 1); c.clip(); c.beginPath(); c.arc(p.x, p.y, rad, 0, 7); c.clip();
    c.clearRect(0, 0, W, H);
    c.drawImage(L.pool ||= still(W, H, paintWet, Q), 0, 0, W, H);
    c.restore();
    carry = 0;
    const at = scr(p.x, p.y);
    fx.ring(at.x, at.y, rad * view.k, '#d6ecfa');
    ctx.play('drop');
    ctx.note('The water ran back. Pull right over the edge.');
    ctx.progress((step + frac()) / STEPS.length);
  }
  const valueAt = (x, y) => grid[Math.floor(y / CELL) * cols + Math.floor(x / CELL)];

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
    hum(false);
    ctx.play('match');
    if (step === CHIP) for (const q of clods) q.hp = 0;
    if (step === SPOT) for (const q of spots) q.kinds = [];
    carry = 0;
    ctx.buzz(18);
    const was = step;
    for (let i = 0; i < 7; i++) { const at = scr(M + Math.random() * RW, M + Math.random() * RH); fx.burst(at.x, at.y, { n: 3, colors: ['#ffffff', '#fff3bf'], speed: 40, size: 8, life: 0.8 }); }
    stage.tween({ dur: 0.45, on: t => { ending = Math.max(0.001, t); }, done: () => {
      const gone = STEPS[was].layer;
      if (gone) L[gone].getContext('2d').clearRect(0, 0, W, H);
      if (was === SOAP) bake();
      if (was === BRUSH) L.soap.getContext('2d').clearRect(0, 0, W, H);
      if (was === RINSE) clumps = [];
      ending = 0;
      step++;
      if (step > LAST) return clean();
      begin();
    } });
  }

  function begin() {
    setGrid();
    swirl = turn = carry = 0;
    mark = pointer = null;
    if (step === RINSE && L.foam) lather();
    ctx.note(S().note);
    ctx.progress(step / STEPS.length);
    ctx.keep({ step, found: lost.found });
    if (step === SPOT) { cleaner = Object.keys(CLEANERS).find(waiting) || cleaner; guide(); }
    tools(true);
    stage.wake();
  }

  function clean() {
    ctx.note('');
    ctx.tools([]);
    const [after] = snapshot();
    for (let i = 0; i < 16; i++) { const at = scr(M + Math.random() * RW, M + Math.random() * RH); setTimeout(() => { if (!ctx.live()) return; fx.burst(at.x, at.y, { n: 4, colors: ['#ffffff', '#fff3bf', '#ffd257'], speed: 60, size: 11, life: 0.9 }); stage.wake(); }, i * 70); }
    stage.tween({ dur: 0.9, on: t => { L.lift = Math.sin(t * Math.PI); } });
    const fig = (cv, name) => el('figure', {}, cv, el('figcaption', {}, name));
    ctx.win({ wait: 1500, title: 'Good as new.', text: byHand ? `Soaped in ${lines.length} ${lines.length === 1 ? 'line' : 'lines'}, and dry in ${pulls} ${pulls === 1 ? 'pull' : 'pulls'}. All by hand.` : undefined, body: el('div', { class: 'pair' }, fig(before || beforeShot(), 'Before'), fig(after, 'After')) });
  }

  // fresh: a new step has just begun, so its tool gives a little wave
  function tools(fresh = false) {
    const list = [['chip', 'mallet', 'Mallet', [CHIP]], ['hose', 'hose', 'Hose', [HOSE, RINSE]], ['soap', 'soap', 'Soap', [SOAP]], ['brush', 'brush', 'Brush', [BRUSH]], ['blade', 'blade', 'Squeegee', [DRY]]];
    const finishing = { id: 'finish', icon: 'wand', label: 'Finish', run: () => sweep() };
    if (step === SPOT) return ctx.tools([
      ...Object.entries(CLEANERS).map(([id, [label]]) => {
        const n = waiting(id);
        const on = cleaner === id;
        return { id, icon: id, label, on, count: n, kind: wanted === id ? 'want' : on && fresh ? 'fresh' : !n && !on ? 'spent' : '', plain: true, run: () => { if (auto) return; cleaner = id; guide(); } };
      }),
      finishing,
    ]);
    const now = list.find(t => t[3].includes(step));
    return ctx.tools([
      // five fit on a phone: the mallet makes way once it is done with
      ...(step === CHIP ? list.slice(0, 4) : list.slice(1)).map(([id, icon, label, at]) => {
        const on = at.includes(step);
        const did = !on && at.every(k => k < step);
        return { id, icon, label, on, kind: did ? 'did' : on && fresh ? 'fresh' : '', plain: true, run: () => ctx.toast(on ? S().note : did ? 'That part is done.' : `Next up: the ${now?.[2].toLowerCase()}.`) };
      }),
      finishing,
    ]);
  }
  // does the rest of a step by itself, back and forth
  function sweep() {
    if (auto || ending || step > LAST || !L.clean) return;
    byHand = false;
    down = false;
    if (step === CHIP) {
      auto = { idle: true };
      const next = () => { const q = clods.find(z => z.hp > 0); if (!q) { finish(); return; } q.hp = 0.1; knock(q); stage.tween({ dur: 0.22, done: next }); };
      next();
      return;
    }
    if (step === SPOT) {
      auto = { idle: true };
      const next = () => {
        const q = spots.find(z => z.kinds.length && !z.busy);
        if (!q) { if (spots.some(z => z.busy)) stage.tween({ dur: 0.2, done: next }); else finish(); return; }
        cleaner = CURES[q.kinds[q.kinds.length - 1]];
        tools();
        treat(q, next);
      };
      next();
      return;
    }
    const gap = S().r * 1.25;
    const pts = [];
    if (step === BRUSH) swirl = 1;
    if (step === DRY) for (let x = M + 50, k = 0; x < W; x += 100, k++) pts.push(...(k % 2 ? [[x, H], [x, 0]] : [[x, 0], [x, H]])); else for (let y = M + gap * 0.42, k = 0; y < H - M * 0.4; y += gap, k++) pts.push(...(k % 2 ? [[W - M, y], [M, y]] : [[M, y], [W - M, y]]));
    auto = { pts, i: 0, t: 0 };
    stage.wake();
  }

  const scr = (x, y) => ({ x: view.x + x * view.k, y: view.y + y * view.k });
  const rug = p => ({ x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k });

  function moveTo(p, dt) {
    const from = pointer || p;
    const way = Math.hypot(p.x - from.x, p.y - from.y);
    if (S().id === 'brush' && !auto) whirl(p);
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
  // where the tool goes while it shows how a step is done
  function showMe(t) {
    if (step === BRUSH) return { x: W * 0.5 + Math.cos(t * 4) * 40, y: H * 0.55 + Math.sin(t * 4) * 40 };
    if (step === DRY) { const q = (t * 0.45) % 1; angle = 0; return { x: W * 0.5, y: H * (0.04 + q * 0.96) }; }
    if (step === SOAP) return { x: W * (0.5 + 0.3 * Math.sin(t * 1.6)), y: H * (0.3 + 0.35 * ((t * 0.12) % 1)) };
    if (step === CHIP) return clods.find(z => z.hp > 0) || clods[0];
    return { x: W * 0.5 + Math.cos(t) * W * 0.2, y: H * 0.5 + Math.sin(t) * H * 0.2 };
  }
  function draw(c, dt) {
    if (!L.clean) return false; // still loading the grain
    tick += dt;
    quiet += dt;
    const foamy = drift(dt);
    for (const q of clods) if (q.hot > 0) q.hot -= dt;
    if (auto?.idle) { /* spots run on tweens */ } else if (auto) {
      const a = auto.pts[auto.i];
      const b = auto.pts[auto.i + 1];
      if (!b) { auto = null; hum(false); if (!ending) { for (const k of grid.keys()) grid[k] = 0; left = 0; finish(); } } else {
        hum(true);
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
    if (step <= BRUSH) layer('grime', fade('grime'), 'multiply');
    if (step <= LAST) layer('wet', fade('wet'));
    if (step <= SPOT) for (const q of spots) spot(c, q);
    if (!lost.found || lost.t < 1) {
      const im = itemImage(lost.id, () => stage.wake());
      if (im.complete && im.naturalWidth && step <= HOSE) {
        const t = lost.t;
        c.save(); c.translate(lost.x, lost.y - t * 70); c.rotate(lost.rot * (1 - t)); c.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
        const s = 42 * (1 + 0.5 * Math.sin(Math.min(1, t * 2) * Math.PI));
        c.drawImage(im, -s / 2, -s / 2, s, s);
        c.restore();
      }
    }
    if (step <= HOSE) layer('mud', fade('mud'));
    if (step === CHIP) clods.forEach(q => clod(c, q));
    if (step === SOAP) { c.save(); shape(c, -1); c.clip(); paintSoap(c); c.restore(); }
    if (step === BRUSH) { layer('soap', ending ? 1 - ending : 1); layer('foam'); }
    if (step === RINSE) { c.globalAlpha = ending ? 1 - ending : 1; for (const q of clumps) { const s = q.s * (0.6 + 0.4 * q.life); c.drawImage(suds[q.k], q.x - s / 2, q.y - s / 2, s, s); } c.globalAlpha = 1; }

    // spots that were missed twinkle once most of it is done
    if (!ending && !auto && ![CHIP, SPOT, RINSE].includes(step) && step <= LAST && clear() > (step === SOAP ? 0.6 : 0.8)) {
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
    const knocking = step === CHIP && tick - struck < 0.4;
    let at = auto || down || knocking ? pointer : hover;
    let ghost = false;
    if (!at && step <= LAST && step !== SPOT && !ending) { ghost = true; const t = tick * 0.9; at = showMe(t); }
    if (at && step <= LAST && !ending && !(step === SPOT && auto)) { c.save(); if (ghost) c.globalAlpha = 0.8; const p = scr(at.x, at.y); c.translate(p.x, p.y); c.scale(k, k); tool(c, S(), (down || auto) && !ghost); c.restore(); }
    return down || !!auto || flying || foamy || running() || ending > 0 || (ghost && quiet < 12) || knocking || (step === SPOT && !still_) || (step <= LAST && clear() > 0.6);
  }

  function tool(c, s, on) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (s.id === 'chip') {
      const t = tick - struck;
      const lift = t < 0.07 ? 1 - t / 0.07 : t < 0.4 ? (t - 0.07) / 0.33 : 1 - 0.18 * (0.5 + 0.5 * Math.sin(tick * 5));
      c.save(); c.translate(64, 74); c.rotate(0.12 + lift * 0.55); c.translate(-64, -74);
      c.strokeStyle = 'rgba(20,12,40,.28)'; c.lineWidth = 12; c.beginPath(); c.moveTo(12, 14); c.lineTo(78, 92); c.stroke();
      c.strokeStyle = '#b9793e'; c.lineWidth = 11; c.beginPath(); c.moveTo(6, 4); c.lineTo(74, 84); c.stroke();
      c.strokeStyle = '#e3ab6b'; c.lineWidth = 3; c.beginPath(); c.moveTo(5, 0); c.lineTo(71, 78); c.stroke();
      c.strokeStyle = '#4a7fb5'; c.lineWidth = 13; c.beginPath(); c.moveTo(54, 60.5); c.lineTo(74, 84); c.stroke();
      c.rotate(-0.72);
      body(c, -17, -28, 34, 56, 8, '#c98a4e', 'wood');
      body(c, -19, -30, 38, 11, 4, '#8a5a34');
      body(c, -19, 19, 38, 11, 4, '#8a5a34');
      c.restore();
    } else if (s.id === 'hose') {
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
    } else if (s.id === 'spot') {
      c.save(); c.translate(20, -30); c.rotate(0.35 + (on ? 0.35 : 0));
      if (cleaner === 'vinegar') { body(c, -12, -34, 24, 46, 7, '#e8c98a'); body(c, -5, -46, 10, 14, 3, '#7a4a2c'); c.fillStyle = '#fffaf0'; roundRect(c, -9, -20, 18, 18, 3); c.fill(); c.fillStyle = '#c4527f'; c.beginPath(); c.arc(0, -11, 5, 0, 7); c.fill(); } else if (cleaner === 'soda') { body(c, -16, -36, 32, 46, 4, '#e98a4a'); c.fillStyle = '#fffaf0'; roundRect(c, -11, -26, 22, 22, 11); c.fill(); c.fillStyle = '#5a76c9'; roundRect(c, -7, -18, 14, 6, 2); c.fill(); } else { c.rotate(-0.2); body(c, -17, -20, 34, 32, 7, '#bfe6f7'); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-9, 2); c.lineTo(-9, -11); c.lineTo(3, -11); c.stroke(); }
      c.restore();
    } else if (s.id === 'soap') {
      c.save(); c.translate(16, -12); c.rotate(-2.45 + (on ? Math.sin(tick * 14) * 0.05 : 0));
      body(c, -17, 14, 34, 58, 9, soapTint[0]);
      c.fillStyle = '#fffaf0'; roundRect(c, -12, 28, 24, 26, 4); c.fill();
      c.fillStyle = soapTint[0]; for (const [x, y, q] of [[-3, 40, 5], [5, 45, 3.4], [4, 36, 2.6]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }
      body(c, -7, 2, 14, 13, 3, '#fff6e0');
      c.restore();
      if (on) { c.strokeStyle = soapTint[0]; c.lineWidth = 5; c.beginPath(); c.moveTo(14, -11); c.lineTo(0, 0); c.stroke(); }
    } else if (s.id === 'brush') {
      if (swirl > 0.05) { // how far the suds reach
        c.strokeStyle = `rgba(255,255,255,${0.35 + swirl * 0.5})`; c.lineWidth = 3 + swirl * 3; c.setLineDash([9, 9]); c.lineDashOffset = -tick * 60 * Math.sign(turn || 1);
        c.beginPath(); c.arc(0, 0, brushR(), 0, 7); c.stroke(); c.setLineDash([]);
      }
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
      if (on && carry > 6) { // the ridge of water it pushes along, higher as it gathers
        const fat = 4 + Math.min(12, carry / 40);
        c.fillStyle = 'rgba(214,236,250,.75)';
        for (const d of [-1, 1]) { c.beginPath(); c.moveTo(-s.r, 0); for (let i = 0; i <= 12; i++) c.lineTo(-s.r + i / 12 * s.r * 2, d * (fat + Math.sin(tick * 18 + i * 1.7) * 2.4)); c.lineTo(s.r, 0); c.fill(); }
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
      if (step > LAST || auto || ending || !L.clean) return;
      hover = null;
      pointer = rug(p);
      if (step === CHIP) { knockAt(pointer); return; }
      if (step === SPOT) { dabAt(pointer); return; }
      laying = false;
      down = true;
      mark = null;
      carry = 0;
      hum(true);
      if (S().id !== 'hose') work(pointer.x, pointer.y, 0, 1);
    },
    move(p) { if (down && step <= LAST) { if (!ending) hum(true); moveTo(rug(p), 0); } },
    cancel() { lift(); },
    up() { lift(); },
  });
  function lift() { laying = false; if (down && step === DRY && !auto && !ending && pointer) letGo(pointer); down = false; swirl *= 0.3; if (!auto) for (const s of STEPS) if (s.loop) ctx.loop(s.loop, false); }
  function hum(on) { const s = S(); if (s?.loop) ctx.loop(s.loop, on); }

  const undress = whenDressed(() => { dress(); before = beforeShot(); });
  begin();

  return {
    destroy() { undress(); stage.destroy(); },
    test: {
      step: () => { if (step > LAST || ending) return false; for (const k of grid.keys()) grid[k] = 0; left = 0; finish(); return true; },
      left: () => STEPS.length - step,
      state: () => ({ step, frac: frac(), clear: clear(), view, W, H, clods, spots, clumps: clumps.length, swirl, carry, pulls, lines: lines.length, cleaner, ready: !!L.clean && !ending }),
    },
  };
}
