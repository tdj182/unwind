// Shelf Sort: drag things between cubbies, three alike get packed away.
import { makeLevel, move, solve, done, copy, countLeft } from '../logic/shelf.js';
import { makeRng, planner } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect, itemImage } from '../core/stage.js';

// things in the row behind, in the dark (Safari has no canvas filters)
const dim = new Map();
function dimmed(id, im) {
  if (!dim.has(id)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0, 160, 160);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(56,30,26,.66)';
    c.fillRect(0, 0, 160, 160);
    dim.set(id, cv);
  }
  return dim.get(id);
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  let shelves = ctx.saved?.shelves || copy(level.shelves);
  const total = countLeft(level.shelves);
  let past = [];
  let held = null; // { j, a, item, x, y, picked } the thing in hand
  let away = new Map(); // "j,a" -> { x, y } offset while an item glides home
  const pops = []; // packed triples floating off
  const slideIn = new Map(); // cubby -> 0..1 as its next row comes forward
  let nudge = null;
  let tick = 0;
  let busyUntil = 0;
  let streak = 0;
  const L = {};
  const plan = planner(s => solve(s, { tries: 200, seed: 7, budget: 250 }));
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
  }
  const cell = j => {
    const row = Math.floor(j / L.cols);
    const inRow = Math.min(L.cols, shelves.length - row * L.cols);
    return { x: L.x + (j % L.cols) * L.cw + (L.cols - inRow) * L.cw / 2, y: L.y + row * L.ch };
  };
  const spot = (j, a) => { const c = cell(j); return { x: c.x + L.cw * (0.195 + a * 0.305), y: c.y + L.ch * 0.9 - L.s * 0.5 }; };

  function item(c, id, x, y, s, { shade = 0, rot = 0 } = {}) {
    const im = itemImage(id);
    if (!im.complete || !im.naturalWidth) return;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.drawImage(shade ? dimmed(id, im) : im, -s / 2, -s / 2, s, s);
    c.restore();
  }

  function draw(c, dt) {
    tick += dt;
    const pad = 8;
    // the cabinet
    for (let j = 0; j < shelves.length; j++) {
      const { x, y } = cell(j);
      c.fillStyle = '#b9824c';
      roundRect(c, x + 1, y + 1, L.cw - 2, L.ch - 2, 10);
      c.fill();
    }
    for (let j = 0; j < shelves.length; j++) {
      const { x, y } = cell(j);
      c.fillStyle = '#74492f';
      roundRect(c, x + pad, y + pad, L.cw - pad * 2, L.ch - pad - 11, 6);
      c.fill();
      c.fillStyle = '#8a5a3b';
      roundRect(c, x + pad, y + pad + (L.ch - pad - 11) * 0.62, L.cw - pad * 2, (L.ch - pad - 11) * 0.38, 6);
      c.fill();
      c.fillStyle = '#e0ac70';
      roundRect(c, x + 4, y + L.ch - 12, L.cw - 8, 8, 4);
      c.fill();
      const s = shelves[j];
      const come = slideIn.get(j) ?? 1;
      if (s[1]) s[1].forEach((id, a) => { if (id) { const p = spot(j, a); item(c, id, p.x + L.s * 0.05, p.y - L.s * 0.2, L.s * 0.84, { shade: 1 }); } });
      if (s.length > 2) {
        c.fillStyle = 'rgba(255,246,224,.9)';
        for (let k = 0; k < s.length - 1; k++) { c.beginPath(); c.arc(x + L.cw / 2 + (k - (s.length - 2) / 2) * 9, y + L.ch - 8, 2.4, 0, 7); c.fill(); }
      }
      s[0].forEach((id, a) => {
        if (!id || (held && held.j === j && held.a === a)) return;
        const p = spot(j, a);
        const off = away.get(j + ',' + a);
        const glow = nudge && nudge[0] === j && nudge[1] === a;
        const hop = glow ? -Math.abs(Math.sin(tick * 5)) * 7 : 0;
        item(c, id, p.x + (off?.x || 0), p.y + (off?.y || 0) + hop - (1 - come) * L.s * 0.2, L.s * lerp(0.84, 1, come), {});
      });
    }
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
      item(c, held.item, held.x, held.y - L.s * 0.35, L.s * 1.22, { rot: clamp(held.vx * 0.012, -0.25, 0.25) });
    }
    for (const p of pops) {
      const y = p.y - p.t * L.ch * 0.55;
      c.globalAlpha = 1 - ease.in(p.t);
      for (let a = 0; a < 3; a++) item(c, p.id, lerp(p.x[a], p.x[1], ease.out(p.t) * 0.55), y, L.s * (1 + 0.35 * Math.sin(p.t * Math.PI)), {});
      c.fillStyle = '#ffd257';
      for (let k = 0; k < 8; k++) { const q = k / 8 * 6.283; c.beginPath(); c.arc(p.x[1] + Math.cos(q) * p.t * L.cw * 0.5, p.y + Math.sin(q) * p.t * L.ch * 0.5, 4 * (1 - p.t), 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    return !!nudge;
  }

  // the free spot nearest to where the thing is held
  function target(x, y) {
    let best = null;
    let near = L.cw * 0.62;
    shelves.forEach((s, j) => s[0].forEach((v, b) => {
      if (v !== null && !(held && held.j === j && held.a === b)) return;
      const p = spot(j, b);
      const d = Math.hypot(p.x - x, (p.y - (y - L.s * 0.35)) * 1.1);
      if (d < near) { near = d; best = [j, b]; }
    }));
    return best;
  }

  function place(from, a, to, b, at) {
    past.push(copy(shelves));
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
    ctx.progress(1 - countLeft(shelves) / total);
    ctx.keep({ shelves });
    if (done(shelves)) ctx.win({ wait: 750 });
    else if (!shelves.some(s => s[0].includes(null))) stuck();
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
    shelves.forEach((s, j) => s[0].forEach((v, a) => { if (!v) return; const q = spot(j, a); const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < near) { near = d; best = [j, a, v]; } }));
    return best;
  };

  let stage = null;
  stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(p) {
      const g = pickAt(p);
      if (!g) return;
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
  ctx.progress(1 - countLeft(shelves) / total);
  if (ctx.level === 1) ctx.note('Drag three of the same thing into one cubby.');

  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { nudge = next(); if (!nudge) ctx.toast('Tricky spot. Try a shuffle or another cubby.'); stage.wake(); } },
    { id: 'shuffle', icon: 'shuffle', label: 'Shuffle', run: shuffle },
    { id: 'cubby', icon: 'plus', label: 'Add cubby', run: addCubby },
  ]);
  return { destroy: () => stage.destroy(), test: { step: () => { const m = next(); if (!m) return false; nudge = null; place(...m, spot(m[0], m[1])); return true; }, left: () => countLeft(shelves), busyUntil } };
}
