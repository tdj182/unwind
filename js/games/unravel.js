// Unravel: tap spools, watch the picture come apart.
import { makeLevel, Yarn, fronts, hint, SLOTS } from '../logic/unravel.js';
import { Stage, clamp, lerp, ease, roundRect, darker, lighter, isLight } from '../core/stage.js';

const FLY = 0.26;
const PULL = 0.028; // seconds a stitch

function knit(c, x, y, k, color) {
  c.strokeStyle = color;
  c.lineWidth = k * 0.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(x + k * 0.17, y + k * 0.12);
  c.lineTo(x + k * 0.5, y + k * 0.82);
  c.lineTo(x + k * 0.83, y + k * 0.12);
  c.stroke();
}

function drawSpool(c, x, y, s, color, fill, label, { spin = 0, dim = 0, glow = 0 } = {}) {
  const wood = '#d9a566';
  const h = s * 1.06;
  c.save();
  c.translate(x, y);
  if (glow) {
    c.fillStyle = `rgba(255,255,255,${0.75 * glow})`;
    c.beginPath();
    c.arc(0, 0, s * (0.72 + 0.1 * glow), 0, 7);
    c.fill();
  }
  c.globalAlpha *= 1 - dim;
  const half = lerp(s * 0.3, s * 0.45, fill);
  const body = h * 0.31;
  c.fillStyle = 'rgba(42,36,68,.16)';
  roundRect(c, -s * 0.47, h * 0.34, s * 0.94, h * 0.22, s * 0.1);
  c.fill();
  c.fillStyle = darker(color, 0.12);
  roundRect(c, -half, -body - 2, half * 2, body * 2 + 4, s * 0.1);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = lighter(color, 0.16);
  c.lineWidth = s * 0.075;
  for (let i = -3; i < 6; i++) {
    const yy = -body + i * s * 0.14 + (spin * s * 0.14) % (s * 0.14);
    c.beginPath();
    c.moveTo(-half, yy);
    c.lineTo(half, yy + s * 0.12);
    c.stroke();
  }
  c.restore();
  for (const [yy, tone] of [[-h * 0.46, lighter(wood, 0.18)], [h * 0.3, wood]]) {
    c.fillStyle = tone;
    roundRect(c, -s * 0.47, yy, s * 0.94, h * 0.17, h * 0.085);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    roundRect(c, -s * 0.4, yy + h * 0.03, s * 0.8, h * 0.035, 2);
    c.fill();
  }
  if (label !== '') {
    c.font = `800 ${Math.round(s * 0.36)}px Figtree, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = s * 0.1;
    c.lineJoin = 'round';
    c.strokeStyle = isLight(color) ? 'rgba(255,255,255,.65)' : darker(color, 0.35);
    c.strokeText(label, 0, s * 0.02);
    c.fillStyle = isLight(color) ? '#2a2444' : '#fff';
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
  const backing = document.createElement('canvas');
  const sprites = new Map();

  const pegs = () => SLOTS + extra;

  function layout(w, h) {
    L.w = w;
    L.h = h;
    const low = clamp(h * 0.4, 168, 270);
    L.p = Math.floor(Math.min(w - 36, h - low - 26, 560));
    L.k = L.p / size;
    L.px = (w - L.p) / 2;
    L.py = 14;
    const top = L.py + L.p + 16;
    const rest = h - top;
    L.s = clamp(Math.min(rest * 0.3, (w - 20) / 8), 34, 62);
    L.rack = top + L.s * 0.62;
    L.lane = L.rack + L.s * 1.42;
    paintBacking();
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
  // the frame and bare cloth, which never change
  function paintBacking() {
    const d = devicePixelRatio || 1;
    backing.width = Math.round(L.w * d);
    backing.height = Math.round(L.h * d);
    const c = backing.getContext('2d');
    c.scale(d, d);
    c.fillStyle = 'rgba(42,36,68,.14)';
    roundRect(c, L.px - 9, L.py - 5, L.p + 18, L.p + 20, 14);
    c.fill();
    c.fillStyle = '#fffaf0';
    roundRect(c, L.px - 9, L.py - 9, L.p + 18, L.p + 18, 14);
    c.fill();
    c.fillStyle = 'rgba(42,36,68,.1)';
    for (let y = 1; y < size; y += 1) for (let x = (y % 2) + 1; x < size; x += 2) c.fillRect(L.px + x * L.k - 0.8, L.py + y * L.k - 0.8, 1.6, 1.6);
    c.strokeStyle = '#e2557b';
    c.lineWidth = 1.8;
    c.setLineDash([6, 5]);
    roundRect(c, L.px - 5, L.py - 5, L.p + 10, L.p + 10, 10);
    c.stroke();
    c.setLineDash([]);

  }
  // waiting spools are drawn once each and stamped
  function stamp(c, x, y, s, color, need, dim) {
    const id = color + need + '|' + Math.round(s);
    let cv = sprites.get(id);
    const d = devicePixelRatio || 1;
    const w = s * 1.3;
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = cv.height = Math.ceil(w * d);
      const q = cv.getContext('2d');
      q.scale(d, d);
      drawSpool(q, w / 2, w / 2, s, color, 0.55, String(need));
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
      if (clock - lastSound > 0.05) { lastSound = clock; ctx.play('stitch', v.got); }
    }
    if (n) {
      let left = yarn.left + pending.length;
      ctx.progress(1 - left / (size * size));
    }
    c.drawImage(cloth, L.px, L.py, L.p, L.p);

    // the rack
    const x0 = pegX(0) - L.s * 0.62;
    const x1 = pegX(pegs() - 1) + L.s * 0.62;
    const warn = yarn.active.length >= pegs() - 1 && yarn.left > 0;
    c.fillStyle = '#a9713f';
    roundRect(c, x0, L.rack + L.s * 0.5, x1 - x0, 9, 4.5);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.25)';
    roundRect(c, x0 + 4, L.rack + L.s * 0.5 + 2, x1 - x0 - 8, 2, 1);
    c.fill();
    for (let i = 0; i < pegs(); i++) {
      c.fillStyle = warn ? 'rgba(217,87,79,.28)' : 'rgba(42,36,68,.12)';
      roundRect(c, pegX(i) - L.s * 0.13, L.rack - L.s * 0.3, L.s * 0.26, L.s * 0.8, L.s * 0.13);
      c.fill();
    }

    // yarn on its way, behind the spools
    for (const [id, v] of vis) {
      if (!v.last || clock - v.lastT > 0.09) continue;
      const sx = L.px + (v.last.x + 0.5) * L.k;
      const sy = L.py + (v.last.y + 0.6) * L.k;
      const tx = pegX(peg.get(id));
      const ty = L.rack - L.s * 0.1;
      const sway = Math.sin(clock * 26 + id) * 10;
      c.strokeStyle = pic.colors[spools[id].color];
      c.lineWidth = Math.max(2.4, L.k * 0.3);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, sy);
      c.bezierCurveTo(sx + sway, lerp(sy, ty, 0.45), tx - sway * 1.6, lerp(sy, ty, 0.6), tx, ty);
      c.stroke();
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
        else stamp(c, laneX(i), y, s, pic.colors[sp.color], sp.need, k ? 0.22 + k * 0.13 : 0);
      }
    });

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
        if (!v.said) { v.said = true; ctx.play('pop', Math.min(12, taps.length % 8 + 3)); ctx.buzz(12); }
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
    destroy: () => stage.destroy(),
    test: { step: () => { const id = hint(level, yarn, taps); if (id !== null) tapSpool(id); return id !== null; }, left: () => yarn.left },
  };
}
