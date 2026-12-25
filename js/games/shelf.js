// Shelf Sort: drag things between cubbies, three alike get packed away.
import { makeLevel, move, solve, done, copy, countLeft, locked } from '../logic/shelf.js';
import { makeRng, planner } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect, itemImage } from '../core/stage.js';
import { still, grain, plank, hollow, whenDressed, lighter, darker } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const PAINT = ['#8fbcae', '#d99c93', '#9ea3d2', '#d6b577', '#93b9d3', '#c39bc4']; // the backs of the cubbies

// things in the row behind, in the shade (Safari has no canvas filters)
const dim = new Map();
function dimmed(id, im, tone) {
  const key = id + tone;
  if (!dim.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0, 160, 160);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.72;
    c.fillStyle = tone;
    c.fillRect(0, 0, 160, 160);
    dim.set(key, cv);
  }
  return dim.get(key);
}

export function start(ctx) {
  const level = makeLevel(ctx.level, ctx.tricky);
  let shelves = ctx.saved?.shelves || copy(level.shelves);
  const total = level.total;
  const fx = new Fx();
  const opening = new Map(); // glass doors on their way out
  const wall = ctx.eve ? darker(PAINT[ctx.level % PAINT.length], 0.42) : PAINT[ctx.level % PAINT.length];
  const shade = darker(wall, 0.4);
  const wood = ctx.eve ? '#85583d' : '#c48b55';
  let past = [];
  let held = null; // { j, a, item, x, y, picked } the thing in hand
  let away = new Map(); // "j,a" -> { x, y } offset while an item glides home
  const pops = []; // packed triples floating off
  const slideIn = new Map(); // cubby -> 0..1 as its next row comes forward
  let nudge = null;
  let tick = 0;
  let streak = 0;
  const rattle = { j: -1, t: 0 }; // a locked door that was tapped
  const L = {};
  const plan = planner(s => solve(s, { tries: 200, seed: 7, budget: 250, level }));
  let idea = null;
  const next = () => { idea = plan(shelves); return idea.next; };
  for (const id of new Set(shelves.flat(2).filter(Boolean))) itemImage(id, () => stage?.wake());

  function layout(w, h) {
    const n = shelves.length;
    let best = null;
    for (let cols = 2; cols <= 4; cols++) {
      if (cols === 4 && w < 560) continue;
      const rows = Math.ceil(n / cols);
      const cw = Math.min((w - 24) / cols, (h - 24) / rows / 0.62, 250);
      if (!best || cw > best.cw * 1.02) best = { cols, rows, cw };
    }
    L.cols = best.cols;
    L.cw = best.cw;
    L.ch = Math.min(best.cw * 0.74, (h - 24) / best.rows, 150);
    L.s = Math.min(L.cw * 0.315, L.ch * 0.7);
    L.x = (w - L.cols * L.cw) / 2;
    L.y = (h - best.rows * L.ch) / 2;
    L.rows = best.rows;
    L.w = w;
    L.h = h;
    L.back = L.door = null;
  }
  const cell = j => {
    const row = Math.floor(j / L.cols);
    const inRow = Math.min(L.cols, shelves.length - row * L.cols);
    return { x: L.x + (j % L.cols) * L.cw + (L.cols - inRow) * L.cw / 2, y: L.y + row * L.ch };
  };
  const spot = (j, a) => { const c = cell(j); return { x: c.x + L.cw * (0.195 + a * 0.305), y: c.y + L.ch * 0.9 - L.s * 0.5 }; };

  function item(c, id, x, y, s, { behind = 0, rot = 0 } = {}) {
    const im = itemImage(id);
    if (!im.complete || !im.naturalWidth) return;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.drawImage(behind ? dimmed(id, im, shade) : im, -s / 2, -s / 2, s, s);
    c.restore();
  }

  const PAD = 7;
  const LIP = 13;
  const inside = j => { const { x, y } = cell(j); return [x + PAD, y + PAD, L.cw - PAD * 2, L.ch - PAD - LIP]; };
  // the empty cabinet
  function paintBack(c) {
    for (let row = L.rows - 1; row >= 0; row--) {
      const from = cell(row * L.cols);
      const n = Math.min(L.cols, shelves.length - row * L.cols);
      if (row === 0 && L.y > 9) plank(c, from.x - 7, from.y - 8, n * L.cw + 14, 14, { r: 6, tone: lighter(wood, 0.06), shadow: 1 });
      plank(c, from.x - 1, from.y, n * L.cw + 2, L.ch + (row === L.rows - 1 ? 3 : 1), { r: 7, tone: wood, shadow: 1.3, lip: 2 });
    }
    shelves.forEach((_, j) => {
      const [x, y, w, h] = inside(j);
      hollow(c, x, y, w, h, { r: 5, tone: wall, deep: 0.85, name: 'paper' });
      c.save();
      roundRect(c, x, y, w, h, 5);
      c.clip();
      c.fillStyle = 'rgba(255,255,255,.1)'; // painted boards
      for (let q = 0; q < w; q += 26) c.fillRect(x + q, y, 13, h);
      let g;
      if (ctx.eve) { // a little lamp in every cubby
        g = c.createRadialGradient(x + w / 2, y - 6, 2, x + w / 2, y, w * 0.62);
        g.addColorStop(0, 'rgba(255,214,140,.62)');
        g.addColorStop(1, 'rgba(255,190,110,0)');
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
      }
      // the board things stand on, seen from a little above
      g = c.createLinearGradient(0, y + h * 0.8, 0, y + h);
      g.addColorStop(0, darker(wood, 0.36));
      g.addColorStop(1, darker(wood, 0.06));
      c.fillStyle = g;
      c.fillRect(x, y + h * 0.8, w, h * 0.2);
      c.beginPath();
      c.rect(x, y + h * 0.8, w, h * 0.2);
      grain(c, 'wood', { scale: 0.4, x, y });
      c.restore();
      plank(c, x - 4, y + h - 1, w + 8, LIP - 3, { r: 4, tone: lighter(wood, 0.12), shadow: 0.5, lip: 2 });
    });
  }
  // a glass door with a cross bar
  function paintDoor(c) {
    const w = L.cw - PAD * 2;
    const h = L.ch - PAD - LIP;
    c.translate(4, 4);
    roundRect(c, 0, 0, w, h, 5);
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,.5)');
    g.addColorStop(0.3, 'rgba(214,232,244,.26)');
    g.addColorStop(0.34, 'rgba(255,255,255,.46)');
    g.addColorStop(0.46, 'rgba(255,255,255,.4)');
    g.addColorStop(0.5, 'rgba(200,222,240,.24)');
    g.addColorStop(1, 'rgba(190,214,236,.4)');
    c.fillStyle = g;
    c.fill();
    const bar = 7;
    const t = lighter(wood, 0.16);
    plank(c, 0, 0, w, bar, { r: 3, tone: t, shadow: 0.4, lip: 1 });
    plank(c, 0, h - bar, w, bar, { r: 3, tone: t, shadow: 0.4, lip: 1 });
    plank(c, 0, 0, bar, h, { r: 3, tone: t, shadow: 0.4, lip: 1, up: true });
    plank(c, w - bar, 0, bar, h, { r: 3, tone: t, shadow: 0.4, lip: 1, up: true });
  }
  function padlock(c, x, y, r, n, open) {
    c.lineCap = 'round';
    c.strokeStyle = '#7d8495';
    c.lineWidth = r * 0.3;
    const up = open * r * 0.45;
    c.beginPath();
    c.moveTo(x - r * 0.5, y - up);
    c.lineTo(x - r * 0.5, y - r * 0.7 - up);
    c.arc(x, y - r * 0.7 - up, r * 0.5, Math.PI, 0);
    c.lineTo(x + r * 0.5, y - (open ? r * 0.55 + up : 0));
    c.stroke();
    c.strokeStyle = '#c9cedb';
    c.lineWidth = r * 0.12;
    c.stroke();
    c.fillStyle = 'rgba(40,20,40,.3)';
    roundRect(c, x - r * 0.88, y - r * 0.36, r * 1.8, r * 1.62, r * 0.34); c.fill();
    const g = c.createLinearGradient(x - r, y, x + r, y + r);
    g.addColorStop(0, '#ffe38f'); g.addColorStop(0.5, '#e9b23c'); g.addColorStop(1, '#b97f1c');
    c.fillStyle = g;
    roundRect(c, x - r * 0.88, y - r * 0.46, r * 1.76, r * 1.58, r * 0.34); c.fill();
    c.strokeStyle = 'rgba(255,248,214,.8)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#5a3510';
    c.font = `800 ${Math.round(r * 1.2)}px Figtree, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (n) c.fillText(String(n), x, y + r * 0.38);
  }

  function draw(c, dt) {
    tick += dt;
    c.drawImage(L.back ||= still(L.w, L.h, paintBack), 0, 0, L.w, L.h);
    for (let j = 0; j < shelves.length; j++) {
      const [x, y, w, h] = inside(j);
      const s = shelves[j];
      const come = slideIn.get(j) ?? 1;
      const foot = (p, z) => { c.fillStyle = 'rgba(40,18,24,.34)'; c.beginPath(); c.ellipse(p.x, p.y + z * 0.47, z * 0.4, z * 0.085, 0, 0, 7); c.fill(); };
      if (s[1]) s[1].forEach((id, a) => { if (id) { const p = spot(j, a); item(c, id, p.x + L.s * 0.05, p.y - L.s * 0.2, L.s * 0.84, { behind: 1 }); } });
      if (s.length > 2) for (let k = 0; k < s.length - 1; k++) { // rows still waiting
        const qx = x + w / 2 + (k - (s.length - 2) / 2) * 10;
        c.fillStyle = 'rgba(70,34,20,.5)'; c.beginPath(); c.arc(qx, y + h + 4.4, 3, 0, 7); c.fill();
        c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(qx, y + h + 3.8, 2.6, 0, 7); c.fill();
      }
      s[0].forEach((id, a) => {
        if (!id || (held && held.j === j && held.a === a)) return;
        const p = spot(j, a);
        const off = away.get(j + ',' + a);
        const glow = nudge && nudge[0] === j && nudge[1] === a;
        const hop = glow ? -Math.abs(Math.sin(tick * 5)) * 7 : 0;
        const z = L.s * lerp(0.84, 1, come);
        if (!off) foot(p, z);
        if (glow) { c.fillStyle = 'rgba(255,226,130,.5)'; c.beginPath(); c.arc(p.x, p.y, L.s * 0.6, 0, 7); c.fill(); }
        item(c, id, p.x + (off?.x || 0), p.y + (off?.y || 0) + hop - (1 - come) * L.s * 0.2, z, {});
      });
      const shutFor = locked(level, shelves, j);
      const go = opening.get(j);
      if (shutFor || go !== undefined) {
        const t = go || 0;
        const jig = rattle.j === j ? Math.sin(rattle.t * 50) * rattle.t * 14 : 0;
        c.save();
        c.globalAlpha = 1 - ease.in(clamp(t * 1.2 - 0.2, 0, 1));
        c.translate(x + jig, y);
        c.scale(1 - ease.inOut(t) * 0.82, 1); // swings open on its left edge
        c.drawImage(L.door ||= still(w + 8, h + 8, paintDoor), -4, -4, w + 8, h + 8);
        c.restore();
        c.globalAlpha = 1 - t;
        padlock(c, x + w / 2 + jig * 1.4, y + h * 0.24 + t * t * L.ch * 0.8, Math.min(15, h * 0.17), shutFor, t > 0 ? 1 : 0);
        c.globalAlpha = 1;
      }
    }
    if (rattle.t > 0) rattle.t = Math.max(0, rattle.t - dt);
    if (nudge) {
      const p = spot(nudge[2], nudge[3]);
      c.strokeStyle = '#ffd257';
      c.lineWidth = 3;
      c.setLineDash([6, 5]);
      c.lineDashOffset = -tick * 14;
      roundRect(c, p.x - L.s * 0.48, p.y - L.s * 0.5, L.s * 0.96, L.s, 9);
      c.stroke();
      c.setLineDash([]);
    }
    if (held) {
      const t = target(held.x, held.y);
      if (t) {
        const p = spot(...t);
        c.fillStyle = 'rgba(255,246,224,.3)';
        roundRect(c, p.x - L.s * 0.48, p.y - L.s * 0.5, L.s * 0.96, L.s, 9);
        c.fill();
      }
      c.fillStyle = 'rgba(40,18,40,.22)';
      c.beginPath(); c.ellipse(held.x + 6, held.y + L.s * 0.34, L.s * 0.44, L.s * 0.12, 0, 0, 7); c.fill();
      item(c, held.item, held.x, held.y - L.s * 0.35, L.s * 1.22, { rot: clamp(held.vx * 0.012, -0.25, 0.25) });
    }
    for (const p of pops) {
      const y = p.y - p.t * L.ch * 0.55;
      c.globalAlpha = 1 - ease.in(p.t);
      for (let a = 0; a < 3; a++) item(c, p.id, lerp(p.x[a], p.x[1], ease.out(p.t) * 0.55), y, L.s * (1 + 0.35 * Math.sin(p.t * Math.PI)), {});
      c.globalAlpha = 1;
    }
    const flying = fx.draw(c, dt);
    return !!nudge || flying || rattle.t > 0;
  }

  // the free spot nearest to where the thing is held
  function target(x, y) {
    let best = null;
    let near = L.cw * 0.62;
    shelves.forEach((s, j) => !locked(level, shelves, j) && s[0].forEach((v, b) => {
      if (v !== null && !(held && held.j === j && held.a === b)) return;
      const p = spot(j, b);
      const d = Math.hypot(p.x - x, (p.y - (y - L.s * 0.35)) * 1.1);
      if (d < near) { near = d; best = [j, b]; }
    }));
    return best;
  }

  function place(from, a, to, b, at) {
    past.push(copy(shelves));
    const doors = shelves.map((_, j) => locked(level, shelves, j));
    const id = shelves[from][0][a];
    const p = spot(to, b);
    const three = [0, 1, 2].map(k => spot(to, k).x);
    const events = move(shelves, from, a, to, b);
    const n = idea?.next;
    if (n && n[0] === from && n[1] === a && n[2] === to && n[3] === b) idea.follow(shelves);
    idea = null;
    ctx.play('drop');
    ctx.buzz(5);
    const k = to + ',' + b;
    let landed = false;
    const from_ = { x: at.x - p.x, y: at.y - p.y };
    const cleared = events.some(e => e.clear === to);
    if (!cleared) stage.tween({ dur: 0.14, on: t => away.set(k, { x: from_.x * (1 - t), y: from_.y * (1 - t) }), done: () => { away.delete(k); landed = true; } });
    for (const e of events) {
      if (e.clear !== undefined) {
        const pop = { id, x: three, y: p.y, t: 0 };
        pops.push(pop);
        fx.ring(three[1], p.y, L.cw * 0.42, '#ffe9a8', 0.5);
        for (const q of three) fx.burst(q, p.y, { n: 6, colors: ['#fff3bf', '#ffd257', '#ffffff'], speed: 130, size: 8, life: 0.8 });
        ctx.play('match');
        ctx.play('pop', streak++);
        ctx.buzz(16);
        stage.tween({ dur: 0.6, fn: ease.line, on: t => { pop.t = t; }, done: () => pops.splice(pops.indexOf(pop), 1) });
      }
      if (e.forward !== undefined) {
        slideIn.set(e.forward, 0);
        stage.tween({ dur: 0.3, delay: 0.05, on: t => slideIn.set(e.forward, t) });
      }
    }
    if (!cleared) streak = 0;
    doors.forEach((n, j) => {
      if (!n || locked(level, shelves, j)) return;
      opening.set(j, 0);
      stage.tween({ dur: 0.7, delay: 0.25, fn: ease.line, on: t => opening.set(j, t), done: () => opening.delete(j) });
      stage.tween({ dur: 0.01, delay: 0.25, done: () => { ctx.play('screw'); ctx.play('coin', 4); const [x, y, w, h] = inside(j); fx.burst(x + w / 2, y + h / 2, { n: 10, colors: ['#ffe38f', '#ffffff'], speed: 120, size: 7 }); } });
    });
    ctx.progress(1 - countLeft(shelves) / total);
    ctx.keep({ shelves });
    if (done(shelves)) ctx.win({ wait: 750 });
    else if (!shelves.some((s, j) => !locked(level, shelves, j) && s[0].includes(null))) stuck();
    return landed;
  }

  function stuck() {
    ctx.stuck({ text: 'Every spot is taken.', buttons: [{ label: 'Undo', main: true, run: undo }, { label: 'Add a cubby', run: addCubby }] });
  }
  function undo() {
    if (!past.length) return ctx.toast('Nothing to undo yet.');
    shelves = past.pop();
    nudge = null;
    pops.length = 0;
    slideIn.clear();
    away.clear();
    opening.clear();
    ctx.progress(1 - countLeft(shelves) / total);
    ctx.keep({ shelves });
    stage.fit();
  }
  function addCubby() {
    if (shelves.length >= level.shelves.length + 3) return ctx.toast('No room for another cubby.');
    past = [];
    shelves.push([[null, null, null]]);
    ctx.keep({ shelves });
    ctx.play('pop', 5);
    stage.fit();
  }
  function shuffle() {
    past.push(copy(shelves));
    const all = makeRng(Date.now() >>> 0).shuffle(shelves.flat(2).filter(Boolean));
    shelves = shelves.map(s => s.map(row => row.map(v => (v ? all.pop() : null))));
    // a lucky triple clears itself
    shelves.forEach((s, j) => { while (s[0][0] && s[0][0] === s[0][1] && s[0][1] === s[0][2]) { s[0] = [null, null, null]; if (s.length > 1) s.shift(); } if (s[0].every(v => !v) && s.length > 1) s.shift(); slideIn.set(j, 0); stage.tween({ dur: 0.3, delay: j * 0.02, on: t => slideIn.set(j, t) }); });
    nudge = null;
    ctx.play('whoosh');
    ctx.keep({ shelves });
    ctx.progress(1 - countLeft(shelves) / total);
    if (done(shelves)) ctx.win({});
  }

  const pickAt = p => {
    let best = null;
    let near = L.s * 0.78;
    shelves.forEach((s, j) => !locked(level, shelves, j) && s[0].forEach((v, a) => { if (!v) return; const q = spot(j, a); const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < near) { near = d; best = [j, a, v]; } }));
    return best;
  };

  let stage = null;
  stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(p) {
      const g = pickAt(p);
      if (!g) {
        const j = shelves.findIndex((_, q) => { const [x, y, w, h] = inside(q); return locked(level, shelves, q) && p.x > x && p.x < x + w && p.y > y && p.y < y + h; });
        if (j >= 0) { const n = locked(level, shelves, j); Object.assign(rattle, { j, t: 0.3 }); ctx.play('glass'); ctx.note(`Locked. It opens after ${n} more ${n === 1 ? 'match' : 'matches'}.`); }
        return;
      }
      nudge = null;
      ctx.note('');
      held = { j: g[0], a: g[1], item: g[2], x: p.x, y: p.y, vx: 0 };
      ctx.play('pick');
      ctx.buzz(4);
    },
    move(p, d) { if (held) { held.x = p.x; held.y = p.y; held.vx = lerp(held.vx, d.dx * 2, 0.4); } },
    cancel() { held = null; },
    up(p) {
      if (!held) return;
      const h = held;
      const t = target(p.x, p.y);
      held = null;
      const at = { x: p.x, y: p.y - L.s * 0.35 };
      if (t && !(t[0] === h.j && t[1] === h.a)) place(h.j, h.a, ...t, at);
      else {
        const home = spot(h.j, h.a);
        const k = h.j + ',' + h.a;
        stage.tween({ dur: 0.18, on: q => away.set(k, { x: (at.x - home.x) * (1 - q), y: (at.y - home.y) * (1 - q) }), done: () => away.delete(k) });
      }
    },
  });
  const undress = whenDressed(() => { L.back = L.door = null; stage.wake(); });
  if (level.locks) ctx.twist('shelf-lock', 'Locked doors', 'The number on a padlock says how many matches open it. You can see what is inside, so plan ahead.');
  ctx.progress(1 - countLeft(shelves) / total);
  if (ctx.level === 1) ctx.note('Drag three of the same thing into one cubby.');

  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { nudge = next(); if (!nudge) ctx.toast('Tricky spot. Try a shuffle or another cubby.'); stage.wake(); } },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', run: shuffle },
    { id: 'cubby', icon: 'plus', label: 'Add cubby', run: addCubby },
  ]);
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { const m = next(); if (!m) return false; nudge = null; place(...m, spot(m[0], m[1])); return true; }, left: () => countLeft(shelves), aim: () => { const m = next(); if (!m) return null; const a = spot(m[0], m[1]); const b = spot(m[2], m[3]); return [[a, { x: b.x, y: b.y + L.s * 0.35 }]]; } } };
}
