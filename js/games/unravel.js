// Unravel: tap spools, watch the picture come apart.
import { makeLevel, Yarn, fronts, hint, SLOTS } from '../logic/unravel.js';
import { Stage, clamp, lerp, ease, roundRect, darker, lighter, isLight } from '../core/stage.js';
import { still, plank, hollow, grain, whenDressed, shaded } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const FLY = 0.26;
const PULL = 0.028; // seconds a stitch

// one knitted stitch: two legs of yarn, lit from the top left
function knit(c, x, y, k, color) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const legs = (w, a, b, o) => {
    c.lineWidth = k * w;
    c.strokeStyle = a; c.beginPath(); c.moveTo(x + k * (0.17 + o), y + k * 0.1); c.lineTo(x + k * (0.48 + o), y + k * 0.84); c.stroke();
    c.strokeStyle = b; c.beginPath(); c.moveTo(x + k * (0.83 + o), y + k * 0.1); c.lineTo(x + k * (0.52 + o), y + k * 0.84); c.stroke();
  };
  legs(0.42, color, darker(color, 0.09), 0);
  legs(0.12, lighter(color, 0.28), lighter(color, 0.12), -0.06);
}

function drawSpool(c, x, y, s, color, fill, label, { spin = 0, dim = 0, glow = 0, secret = false } = {}) {
  const wood = '#d9a566';
  const h = s * 1.06;
  c.save();
  c.translate(x, y);
  if (glow) {
    c.fillStyle = `rgba(255,236,170,${0.85 * glow})`;
    c.beginPath();
    c.arc(0, 0, s * (0.72 + 0.1 * glow), 0, 7);
    c.fill();
  }
  c.globalAlpha *= 1 - dim;
  const half = lerp(s * 0.3, s * 0.45, fill);
  const body = h * 0.31;
  c.fillStyle = 'rgba(34,16,44,.26)';
  c.beginPath(); c.ellipse(s * 0.04, h * 0.5, s * 0.5, h * 0.1, 0, 0, 7); c.fill();
  const across = (w, a, b, d) => { const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, b); g.addColorStop(0.3, a); g.addColorStop(0.62, b); g.addColorStop(1, d); return g; };
  if (secret) { // still in its paper
    c.fillStyle = across(s * 0.46, '#fff6e2', '#e8d6b2', '#b99d70');
    roundRect(c, -s * 0.45, -h * 0.4, s * 0.9, h * 0.8, s * 0.12); c.fill();
    c.strokeStyle = 'rgba(140,104,60,.4)'; c.lineWidth = 1.2;
    for (const [a, b, d, e] of [[-0.3, -0.38, -0.2, 0.36], [0.12, -0.38, 0.2, 0.38]]) { c.beginPath(); c.moveTo(a * s, b * h); c.lineTo(d * s, e * h); c.stroke(); }
    c.strokeStyle = '#c4527f'; c.lineWidth = s * 0.07; c.beginPath(); c.moveTo(-s * 0.45, h * 0.24); c.lineTo(s * 0.45, h * 0.24); c.stroke();
  } else {
    c.fillStyle = across(half, lighter(color, 0.12), darker(color, 0.06), darker(color, 0.4));
    roundRect(c, -half, -body - 2, half * 2, body * 2 + 4, s * 0.1);
    c.fill();
    c.save();
    c.clip();
    for (let i = -3; i < 7; i++) {
      const yy = -body + i * s * 0.115 + (spin * s * 0.115) % (s * 0.115);
      for (const [w, col, o] of [[0.03, darker(color, 0.36), 0.052], [0.042, lighter(color, 0.24), 0]]) {
        c.strokeStyle = col; c.lineWidth = s * w; c.globalAlpha = 0.75 * (1 - dim);
        c.beginPath(); c.moveTo(-half, yy + o * s); c.quadraticCurveTo(0, yy + s * 0.1 + o * s, half, yy + s * 0.09 + o * s); c.stroke();
      }
    }
    c.globalAlpha = 1 - dim;
    c.fillStyle = across(half, 'rgba(255,255,255,.2)', 'rgba(255,255,255,0)', 'rgba(30,8,40,.34)');
    c.fillRect(-half, -body - 2, half * 2, body * 2 + 4);
    c.restore();
  }
  for (const [yy, tone] of [[-h * 0.46, lighter(wood, 0.1)], [h * 0.3, wood]]) {
    c.fillStyle = darker(tone, 0.34);
    roundRect(c, -s * 0.47, yy + h * 0.025, s * 0.94, h * 0.17, h * 0.07); c.fill();
    c.fillStyle = across(s * 0.47, lighter(tone, 0.3), tone, darker(tone, 0.22));
    roundRect(c, -s * 0.47, yy, s * 0.94, h * 0.155, h * 0.07); c.fill();
    c.strokeStyle = 'rgba(110,64,28,.28)'; c.lineWidth = s * 0.018;
    c.beginPath(); c.moveTo(-s * 0.4, yy + h * 0.06); c.bezierCurveTo(-s * 0.1, yy + h * 0.03, s * 0.1, yy + h * 0.1, s * 0.4, yy + h * 0.06); c.stroke();
  }
  if (label !== '') {
    const pale = secret || isLight(color);
    c.font = `800 ${Math.round(s * 0.37)}px Figtree, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = s * 0.11;
    c.lineJoin = 'round';
    c.strokeStyle = pale ? 'rgba(255,255,255,.8)' : darker(color, 0.45);
    c.strokeText(label, 0, s * 0.02);
    c.fillStyle = pale ? '#2a2444' : '#fff';
    c.fillText(label, 0, s * 0.02);
  }
  c.restore();
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const { pic, spools } = level;
  const size = pic.size;
  let taps = [];
  let extra = 0;
  let yarn;
  let clock = 0;
  let pending = []; // { t, id, x, y } still to be shown
  let free = []; // when each peg can take the next spool
  let peg = new Map(); // spool -> peg
  let vis = new Map(); // spool -> what is shown of it
  let colAt = new Float64Array(size);
  let lift = new Float64Array(level.lanes.length);
  let nudge = null; // hinted spool
  let shakes = 0;
  let tick = 0;
  let lastSound = 0;
  let closing = false;
  const L = {}; // layout
  const cloth = document.createElement('canvas');
  let backing = null;
  const fx = new Fx();
  const sprites = new Map();

  const pegs = () => SLOTS + extra;

  function layout(w, h) {
    L.w = w;
    L.h = h;
    const low = clamp(h * 0.4, 168, 270);
    L.p = Math.floor(Math.min(w - 44, h - low - 34, 560));
    L.k = L.p / size;
    L.px = (w - L.p) / 2;
    L.py = 19;
    const top = L.py + L.p + 24;
    const rest = h - top;
    L.s = clamp(Math.min(rest * 0.3, (w - 20) / 8), 34, 62);
    L.rack = top + L.s * 0.62;
    L.lane = L.rack + L.s * 1.42;
    backing = L.lip = null;
    paintCloth();
  }

  function paintCloth() {
    const d = stage?.dpr || devicePixelRatio || 1;
    cloth.width = cloth.height = Math.max(1, Math.round(L.p * d));
    const c = cloth.getContext('2d');
    c.scale(cloth.width / size, cloth.width / size);
    const shown = lowShown();
    for (let x = 0; x < size; x++) for (let y = 0; y <= shown[x]; y++) {
      const color = pic.colors[pic.cells[y * size + x]];
      c.fillStyle = darker(color, 0.13);
      c.fillRect(x - 0.02, y - 0.02, 1.04, 1.04);
    }
    for (let x = 0; x < size; x++) for (let y = 0; y <= shown[x]; y++) knit(c, x, y, 1, pic.colors[pic.cells[y * size + x]]);
  }
  // the frame, the bare cloth and the drawer, which never change
  function paintBacking(c) {
    const f = 15; // the frame's width
    const { px, py, p } = L;
    const wood = ctx.eve ? '#8f5c36' : '#bf844c';
    roundRect(c, px - f, py - f, p + f * 2, p + f * 2, 7);
    shaded(c, '#7a4a28', { blur: 20, dy: 9, alpha: 0.42 });
    plank(c, px - f, py - f, p + f * 2, f, { r: 5, tone: wood, shadow: 0, lip: 1 });
    plank(c, px - f, py + p, p + f * 2, f, { r: 5, tone: darker(wood, 0.06), shadow: 0, lip: 3 });
    plank(c, px - f, py - f + 3, f, p + f * 2 - 6, { r: 5, tone: lighter(wood, 0.04), shadow: 0, up: true, lip: 1 });
    plank(c, px + p, py - f + 3, f, p + f * 2 - 6, { r: 5, tone: darker(wood, 0.1), shadow: 0, up: true, lip: 1 });
    c.beginPath(); c.rect(px, py, p, p);
    c.fillStyle = ctx.eve ? '#cdbfa6' : '#f3e7cd'; c.fill();
    grain(c, 'linen', { scale: 0.42 });
    c.save(); c.clip();
    c.shadowColor = 'rgba(40,16,30,.6)'; c.shadowBlur = 14 * c.dpr; c.shadowOffsetY = 4 * c.dpr; c.strokeStyle = 'rgba(70,36,24,.8)'; c.lineWidth = 3;
    c.strokeRect(px - 1.5, py - 1.5, p + 3, p + 3);
    c.restore();
    for (const [a, b] of [[-0.5, -0.5], [1, -0.5], [-0.5, 1], [1, 1]]) { // brass nails
      const x = px + (a < 0 ? -f / 2 : p + f / 2);
      const y = py + (b < 0 ? -f / 2 : p + f / 2);
      const g = c.createRadialGradient(x - 1, y - 1.4, 0.3, x, y, 3.4); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#d8a947'); g.addColorStop(1, '#8a5c18');
      c.fillStyle = 'rgba(40,16,30,.35)'; c.beginPath(); c.arc(x + 0.5, y + 1.4, 3.3, 0, 7); c.fill();
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
    }
    // the drawer the spools wait in
    const wide = Math.min(level.lanes.length * Math.min(L.s * 1.5, (L.w - 16) / level.lanes.length) + 14, L.w - 4);
    const x0 = (L.w - wide) / 2;
    const y0 = L.lane - L.s * 0.72;
    plank(c, x0, y0 - 5, wide, L.h - y0 + 40, { r: 12, tone: wood, shadow: 0.8 });
    hollow(c, x0 + 7, y0 + 2, wide - 14, L.h - y0 + 40, { r: 8, tone: darker(wood, 0.42), deep: 0.8 });
    const lane = Math.min(L.s * 1.5, (L.w - 16) / level.lanes.length);
    for (let i = 1; i < level.lanes.length; i++) { const x = L.w / 2 + (i - level.lanes.length / 2) * lane; c.fillStyle = darker(wood, 0.16); c.fillRect(x - 1.6, y0 + 3, 3.2, L.h); c.fillStyle = 'rgba(255,230,190,.22)'; c.fillRect(x - 1.6, y0 + 3, 1.1, L.h); }
  }
  // waiting spools are drawn once each and stamped
  function stamp(c, x, y, s, color, need, dim, secret) {
    const id = (secret ? '?' : color + need) + '|' + Math.round(s);
    let cv = sprites.get(id);
    const d = devicePixelRatio || 1;
    const w = s * 1.3;
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = cv.height = Math.ceil(w * d);
      const q = cv.getContext('2d');
      q.scale(d, d);
      drawSpool(q, w / 2, w / 2, s, color, 0.55, secret ? '?' : String(need), { secret });
      sprites.set(id, cv);
    }
    c.globalAlpha = 1 - dim;
    c.drawImage(cv, x - w / 2, y - w / 2, w, w);
    c.globalAlpha = 1;
  }
  // lowest stitch still on screen in each column
  function lowShown() {
    const low = Array.from(yarn.low);
    for (const e of pending) low[e.x] = Math.max(low[e.x], e.y);
    return low;
  }

  function rebuild() {
    yarn = new Yarn(pic, spools, pegs());
    pending = [];
    free = new Array(pegs()).fill(0);
    peg = new Map();
    vis = new Map();
    colAt = new Float64Array(size);
    closing = false;
    for (const id of taps) { seat(id); yarn.tap(id); }
    for (const id of taps) {
      const a = yarn.active.find(q => q.id === id);
      vis.set(id, { got: a ? a.got : spools[id].need, next: 0, in: -9, gone: a ? Infinity : -9, spin: 0 });
    }
    if (L.p) paintCloth();
    ctx.progress(1 - yarn.left / (size * size));
  }

  function seat(id) {
    const used = new Set(yarn.active.map(a => peg.get(a.id)));
    let best = -1;
    for (let i = 0; i < pegs(); i++) if (!used.has(i) && (best < 0 || free[i] < free[best])) best = i;
    peg.set(id, best);
    return best;
  }

  function tapSpool(id) {
    if (yarn.full) { stuck(); return; }
    nudge = null;
    ctx.note('');
    const at = seat(id);
    const from = spotInLane(id);
    const begin = Math.max(clock, free[at]);
    vis.set(id, { got: 0, next: begin + FLY, in: begin, gone: Infinity, from, spin: 0 });
    free[at] = Infinity;
    const lane = level.lanes.findIndex(l => l.includes(id));
    lift[lane] = 1;
    stage.tween({ dur: 0.25, on: t => { lift[lane] = 1 - t; } });
    taps.push(id);
    ctx.play('pick');
    ctx.buzz();
    for (const e of yarn.tap(id)) {
      const v = vis.get(e.id);
      const t = Math.max(v.next, colAt[e.x], clock);
      v.next = t + PULL;
      colAt[e.x] = t + PULL * 0.6;
      pending.push({ t, ...e });
    }
    pending.sort((a, b) => a.t - b.t);
    for (const [sid, v] of vis) {
      if (v.gone === Infinity && !yarn.active.some(a => a.id === sid)) {
        v.gone = v.next + 0.12;
        free[peg.get(sid)] = v.gone + 0.16;
      }
    }
    ctx.keep({ taps, extra });
    stage.wake();
  }

  function stuck() {
    ctx.stuck({
      text: 'Every peg has a spool waiting for a color that is still covered.',
      buttons: [
        { label: 'Undo', main: true, run: undo },
        ...(extra < 3 ? [{ label: 'Add a peg', run: addPeg }] : []),
      ],
    });
  }
  function undo() {
    if (!taps.length) return ctx.toast('Nothing to undo yet.');
    taps.pop();
    rebuild();
    ctx.keep({ taps, extra });
    stage.wake();
  }
  function addPeg() {
    if (extra >= 3) return ctx.toast('That is all the pegs that fit.');
    extra++;
    yarn.slots = pegs();
    free.push(0);
    ctx.keep({ taps, extra });
    ctx.play('pop', 4);
    stage.wake();
  }

  const lanesNow = () => fronts(level, taps);
  const laneX = i => L.w / 2 + (i - (level.lanes.length - 1) / 2) * Math.min(L.s * 1.5, (L.w - 16) / level.lanes.length);
  const pegX = i => L.w / 2 + (i - (pegs() - 1) / 2) * Math.min(L.s * 1.28, (L.w - 14) / pegs());
  function spotInLane(id) {
    const ls = lanesNow();
    for (let i = 0; i < ls.length; i++) { const k = ls[i].indexOf(id); if (k >= 0) return { x: laneX(i), y: L.lane + k * L.s * 0.9 }; }
    return { x: L.w / 2, y: L.h };
  }

  function draw(c, dt) {
    clock += dt;
    tick += dt;
    // cloth behind, then what is left of the picture
    backing ||= still(L.w, L.h, paintBacking);
    c.drawImage(backing, 0, 0, L.w, L.h);
    const cc = cloth.getContext('2d');
    let n = 0;
    while (pending.length && pending[0].t <= clock) {
      const e = pending.shift();
      cc.clearRect(e.x - 0.03, e.y - 0.03, 1.06, size);
      const v = vis.get(e.id);
      v.got++;
      v.last = e;
      v.lastT = clock;
      n++;
      if (Math.random() < 0.16) fx.burst(L.px + (e.x + 0.5) * L.k, L.py + (e.y + 0.7) * L.k, { n: 1, kind: 'fuzz', colors: [pic.colors[spools[e.id].color]], speed: 46, size: 4, gravity: 130, life: 0.9 });
      if (clock - lastSound > 0.05) { lastSound = clock; ctx.play('stitch', v.got); }
    }
    if (n) {
      let left = yarn.left + pending.length;
      ctx.progress(1 - left / (size * size));
      ctx.count('stitches', n);
    }
    // the loose edge stands off the cloth behind it, with its loops showing
    const low = lowShown();
    c.fillStyle = 'rgba(50,20,40,.22)';
    for (let x = 0; x < size; x++) if (low[x] >= 0 && low[x] < size - 1) c.fillRect(L.px + x * L.k + 1.5, L.py + (low[x] + 1) * L.k - 1, L.k, Math.min(L.k * 0.5, (size - 1 - low[x]) * L.k));
    c.drawImage(cloth, L.px, L.py, L.p, L.p);
    c.lineCap = 'round';
    for (let x = 0; x < size; x++) {
      if (low[x] < 0 || low[x] >= size - 1) continue;
      const tone = pic.colors[pic.cells[low[x] * size + x]];
      const y = L.py + (low[x] + 1) * L.k;
      const X = L.px + (x + 0.5) * L.k;
      for (const [w, col] of [[0.27, darker(tone, 0.22)], [0.15, lighter(tone, 0.08)]]) { c.strokeStyle = col; c.lineWidth = L.k * w; c.beginPath(); c.arc(X, y - L.k * 0.04, L.k * 0.24, 0.1, Math.PI - 0.1); c.stroke(); }
    }

    // the rack
    const x0 = pegX(0) - L.s * 0.62;
    const x1 = pegX(pegs() - 1) + L.s * 0.62;
    const warn = yarn.active.length >= pegs() - 1 && yarn.left > 0;
    const rackKey = pegs() + '|' + L.w + '|' + L.h;
    if (L.rackKey !== rackKey || !L.rackCv) { // a plank with a peg for each spool
      L.rackKey = rackKey;
      L.rackCv = still(L.w, L.s * 1.9, q => {
        const tone = ctx.eve ? '#8f5c36' : '#bf844c';
        const y = L.s * 0.95;
        plank(q, Math.max(2, x0), y + L.s * 0.42, Math.min(L.w - 4, x1 - x0), 14, { r: 6, tone, shadow: 0.7 });
        for (let i = 0; i < pegs(); i++) {
          const X = pegX(i);
          const g = q.createLinearGradient(X - L.s * 0.1, 0, X + L.s * 0.1, 0);
          g.addColorStop(0, lighter(tone, 0.34)); g.addColorStop(0.5, lighter(tone, 0.1)); g.addColorStop(1, darker(tone, 0.3));
          q.fillStyle = 'rgba(40,16,30,.2)'; roundRect(q, X - L.s * 0.07, y - L.s * 0.32, L.s * 0.24, L.s * 0.76, L.s * 0.1); q.fill();
          q.fillStyle = g; roundRect(q, X - L.s * 0.1, y - L.s * 0.38, L.s * 0.2, L.s * 0.84, L.s * 0.1); q.fill();
        }
      });
    }
    c.drawImage(L.rackCv, 0, L.rack - L.s * 0.95, L.w, L.s * 1.9);
    if (warn) { c.strokeStyle = 'rgba(217,87,79,.75)'; c.lineWidth = 2.4; c.setLineDash([6, 5]); for (let i = 0; i < pegs(); i++) if (![...vis].some(([id, v]) => peg.get(id) === i && clock <= v.gone)) { roundRect(c, pegX(i) - L.s * 0.45, L.rack - L.s * 0.5, L.s * 0.9, L.s * 0.96, 8); c.stroke(); } c.setLineDash([]); }

    // yarn on its way, behind the spools
    for (const [id, v] of vis) {
      if (!v.last || clock - v.lastT > 0.09) continue;
      const sx = L.px + (v.last.x + 0.5) * L.k;
      const sy = L.py + (v.last.y + 0.6) * L.k;
      const tx = pegX(peg.get(id));
      const ty = L.rack - L.s * 0.1;
      const sway = Math.sin(clock * 26 + id) * 10;
      const tone = pic.colors[spools[id].color];
      const wide = Math.max(3, L.k * 0.34);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, sy);
      c.bezierCurveTo(sx + sway, lerp(sy, ty, 0.45), tx - sway * 1.6, lerp(sy, ty, 0.6), tx, ty);
      c.save(); c.translate(2, 5); c.strokeStyle = 'rgba(40,16,40,.2)'; c.lineWidth = wide; c.stroke(); c.restore();
      c.strokeStyle = darker(tone, 0.24); c.lineWidth = wide; c.stroke();
      c.strokeStyle = tone; c.lineWidth = wide * 0.72; c.stroke();
      c.strokeStyle = lighter(tone, 0.34); c.lineWidth = wide * 0.28; c.setLineDash([wide * 0.9, wide * 0.7]); c.lineDashOffset = clock * 260; c.stroke(); c.setLineDash([]);
    }

    // waiting lanes, back to front
    const ls = lanesNow();
    ls.forEach((l, i) => {
      for (let k = Math.min(l.length, 4) - 1; k >= 0; k--) {
        const s = L.s * (k ? 0.84 : 1);
        const y = L.lane + (k + lift[i]) * L.s * 0.92;
        if (y - s * 0.6 > L.h) continue;
        const sp = spools[l[k]];
        const wob = nudge === l[k] ? Math.abs(Math.sin(tick * 5)) : 0;
        if (wob) drawSpool(c, laneX(i), y - wob * 5, s, pic.colors[sp.color], 0.55, String(sp.need), { glow: wob });
        else stamp(c, laneX(i), y, s, pic.colors[sp.color], sp.need, k ? 0.1 + k * 0.12 : 0, sp.secret && (k > 0 || lift[i] > 0.6));
      }
    });

    // the front of the drawer
    L.lip ||= still(L.w, 34, q => {
      const wide = Math.min(level.lanes.length * Math.min(L.s * 1.5, (L.w - 16) / level.lanes.length) + 14, L.w - 4);
      plank(q, (L.w - wide) / 2 - 1, 10, wide + 2, 19, { r: 6, tone: ctx.eve ? '#9a643c' : '#cc9056', shadow: 0.5 });
      const g = q.createRadialGradient(L.w / 2 - 2, 16, 0.5, L.w / 2, 19, 6); g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#d8a947'); g.addColorStop(1, '#8a5c18');
      q.fillStyle = 'rgba(40,16,30,.35)'; q.beginPath(); q.arc(L.w / 2, 20.5, 5, 0, 7); q.fill();
      q.fillStyle = g; q.beginPath(); q.arc(L.w / 2, 18.5, 4.6, 0, 7); q.fill();
    });
    c.drawImage(L.lip, 0, L.h - 30, L.w, 34);

    // spools on the rack, flying in and leaving
    let busy = pending.length > 0 || nudge !== null;
    for (const [id, v] of vis) {
      if (clock > v.gone + 0.3) continue;
      const sp = spools[id];
      const px = pegX(peg.get(id));
      let x = px;
      let y = L.rack;
      let s = L.s;
      if (v.in > -1 && clock < v.in + FLY) {
        const t = ease.inOut(clamp((clock - v.in) / FLY, 0, 1));
        x = lerp(v.from.x, px, t);
        y = lerp(v.from.y, L.rack, t) - Math.sin(t * Math.PI) * 18;
        busy = true;
      }
      if (clock > v.gone) {
        const t = clamp((clock - v.gone) / 0.28, 0, 1);
        if (!v.said) { v.said = true; ctx.play('pop', Math.min(12, taps.length % 8 + 3)); ctx.buzz(12); fx.burst(x, y, { n: 12, colors: ['#fff3bf', '#ffd257', lighter(pic.colors[sp.color], 0.4)], speed: 170, size: 7 }); fx.burst(x, y, { n: 6, kind: 'fuzz', colors: [pic.colors[sp.color]], speed: 120, size: 6, gravity: 220, life: 0.8 }); }
        s *= 1 + t * 0.35;
        c.globalAlpha = 1 - t;
        y -= t * 26;
        busy = true;
      } else if (v.gone < Infinity) busy = true;
      const winding = v.last && clock - v.lastT < 0.09;
      if (winding) { v.spin += dt * 16; busy = true; }
      const left = sp.need - v.got;
      drawSpool(c, x, y, s, pic.colors[sp.color], v.got / sp.need, left > 0 ? String(left) : '', { spin: v.spin });
      c.globalAlpha = 1;
    }
    if (shakes > 0) { shakes -= dt; busy = true; }
    if (fx.draw(c, dt)) busy = true;

    if (!busy && !closing && taps.length) {
      if (yarn.left === 0) {
        closing = true;
        ctx.win({ title: pic.name + ', unraveled', body: portrait(), wait: 250 });
      } else if (yarn.full) { closing = true; stuck(); setTimeout(() => { closing = false; }, 0); }
    }
    return busy;
  }

  function portrait() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 480;
    cv.className = 'shot';
    const c = cv.getContext('2d');
    const k = 480 / size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const color = pic.colors[pic.cells[y * size + x]];
      c.fillStyle = darker(color, 0.13);
      c.fillRect(x * k, y * k, k + 1, k + 1);
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) knit(c, x * k, y * k, k, pic.colors[pic.cells[y * size + x]]);
    return cv;
  }

  if (ctx.saved) { taps = ctx.saved.taps.slice(); extra = ctx.saved.extra; }
  yarn = new Yarn(pic, spools, pegs());
  rebuild();
  let stage = null;
  stage = new Stage(ctx.stageEl, {
    size: layout,
    draw,
    tap(p) {
      const ls = lanesNow();
      if (p.y < L.lane - L.s * 0.7) return;
      let best = -1;
      ls.forEach((l, i) => { if (l.length && Math.abs(p.x - laneX(i)) < L.s * 0.8 && (best < 0 || Math.abs(p.x - laneX(i)) < Math.abs(p.x - laneX(best)))) best = i; });
      if (best >= 0) tapSpool(ls[best][0]);
    },
  });
  if (ctx.level === 1 && !taps.length) ctx.note('Tap a spool. It winds in its color from the bottom of the picture.');
  if (spools.some(q => q.secret)) ctx.twist('unravel-spool', 'Wrapped spools', 'Some spools come in paper with a ? on it. The paper comes off when they reach the front.');
  const undress = whenDressed(() => { backing = L.rackCv = L.lip = null; stage.wake(); });
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => {
      if (yarn.full) return stuck();
      nudge = hint(level, yarn, taps);
      stage.wake();
    } },
    { id: 'peg', icon: 'plus', label: 'Add peg', run: addPeg },
  ]);

  return {
    destroy: () => { undress(); stage.destroy(); },
    test: { step: () => { const id = hint(level, yarn, taps); if (id !== null) tapSpool(id); return id !== null; }, left: () => yarn.left, aim: () => { const id = hint(level, yarn, taps); const i = lanesNow().findIndex(l => l[0] === id); return i < 0 ? null : [[{ x: laneX(i), y: L.lane }]]; } },
  };
}
