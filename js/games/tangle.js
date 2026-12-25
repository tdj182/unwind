// Untangle: drag the pins till no two cords cross.
import { makeLevel, tangles, hint } from '../logic/tangle.js';
import { Stage, clamp, lerp } from '../core/stage.js';
import { cord, pin, sprite, stamp, mix } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const CORDS = ['#e2557b', '#3f8fd1', '#f0a92c', '#4aa57a', '#8a6bd1', '#ee7b4b', '#2f9d9a'];
const HEADS = ['#fff0d6', '#ff8fa8', '#8fd0f5', '#ffd35e', '#a8e0b4', '#cdb3ff'];

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const { cords, nailed } = level;
  const pins = (ctx.saved?.pins || level.pins).map(p => ({ ...p }));
  const first = Math.max(1, tangles(level.pins, cords).filter(Boolean).length);
  let bad = tangles(pins, cords);
  const lit = cords.map((_, i) => (bad[i] ? 0 : 1)); // 0 dull to 1 bright, eased
  const lift = pins.map(() => 0);
  let past = [];
  let held = null; // { i, ox, oy, from }
  let tip = null; // { i, to }
  let over = false;
  let wave = -1; // the shine that runs over a finished board
  let intro = 0;
  let tick = 0;
  let streak = 0;
  const L = {};
  const fx = new Fx();
  let stage = null;
  const tint = cords.map((_, i) => CORDS[(i * 3 + ctx.level) % CORDS.length]);

  const scr = p => ({ x: L.x + p.x / 100 * L.bw, y: L.y + p.y / 100 * L.bh });
  const board = p => ({ x: (p.x - L.x) / L.bw * 100, y: (p.y - L.y) / L.bh * 100 });

  function layout(w, h) {
    L.w = w; L.h = h;
    L.r = clamp(Math.min(w, h) * 0.034, 10.5, 15);
    const m = L.r + 5;
    L.bw = Math.min(w - m * 2, (h - m * 2) * 1.15);
    L.bh = h - m * 2;
    L.x = (w - L.bw) / 2;
    L.y = m;
    L.wide = clamp(Math.min(w, h) * 0.018, 6, 9.5) * (pins.length > 18 ? 0.86 : 1);
  }

  function tack(c, x, y, r) { // nailed down: a flat brass tack with a slot
    c.fillStyle = 'rgba(34,16,44,.32)'; c.beginPath(); c.arc(x + 1, y + 2.6, r * 1.08, 0, 7); c.fill();
    stamp(c, sprite('tack', Math.round(r * 2.3), q => {
      const g = q.createRadialGradient(-r * 0.4, -r * 0.5, 1, 0, 0, r * 1.15);
      g.addColorStop(0, '#fff2c4'); g.addColorStop(0.45, '#dcae4e'); g.addColorStop(1, '#94651c');
      q.fillStyle = g; q.beginPath(); q.arc(0, 0, r * 1.05, 0, 7); q.fill();
      q.strokeStyle = '#8a5c18'; q.lineWidth = r * 0.12; q.beginPath(); q.arc(0, 0, r * 0.72, 0, 7); q.stroke();
      q.strokeStyle = '#6d4510'; q.lineWidth = r * 0.24; q.lineCap = 'round'; q.beginPath(); q.moveTo(-r * 0.36, r * 0.36); q.lineTo(r * 0.36, -r * 0.36); q.stroke();
    }), x, y, r * 2.3);
  }

  function draw(c, dt) {
    tick += dt;
    let busy = false;
    if (intro < 1) { intro = Math.min(1, intro + dt * 1.3); busy = true; }
    const at = pins.map((p, i) => {
      const s = scr(p);
      const k = clamp(intro * 1.8 - i / pins.length * 0.8, 0, 1);
      const e = 1 - (1 - k) ** 3;
      return { x: lerp(L.w / 2, s.x, e), y: lerp(L.h / 2, s.y, e) };
    });
    if (wave >= 0) { wave += dt * 1.1; busy = true; }
    const order = cords.map((_, i) => i).sort((a, b) => lit[a] - lit[b]);
    for (const i of order) {
      const want = bad[i] ? 0 : 1;
      if (Math.abs(lit[i] - want) > 0.01) { lit[i] = lerp(lit[i], want, 1 - Math.exp(-dt * 11)); busy = true; } else lit[i] = want;
      const [a, b] = cords[i].map(k => at[k]);
      const dull = ctx.eve ? '#7d6e78' : '#a08a86';
      const color = mix(dull, tint[i], 0.16 + lit[i] * 0.84);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      cord(c, L.wide * (0.78 + lit[i] * 0.3), color, { lit: 0.45 + lit[i] * 0.55 });
      if (wave >= 0) {
        const mid = ((a.x + b.x) / 2 + (a.y + b.y) / 2) / (L.w + L.h);
        const g = 1 - Math.abs(wave - mid) * 5;
        if (g > 0) { c.save(); c.globalAlpha = g * 0.8; c.strokeStyle = '#fffbe0'; c.lineCap = 'round'; c.lineWidth = L.wide * 0.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.restore(); }
      }
    }
    if (tip) {
      busy = true;
      const a = at[tip.i];
      const b = scr(tip.to);
      const k = (tick * 0.8) % 1;
      c.save();
      c.strokeStyle = ctx.eve ? '#ffe08a' : '#fff6d2'; c.lineWidth = 3.4; c.lineCap = 'round'; c.setLineDash([2, 9]); c.lineDashOffset = -tick * 30;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.arc(b.x, b.y, L.r * (1.1 + 0.18 * Math.sin(tick * 6)), 0, 7); c.stroke();
      c.globalAlpha = 0.55 * Math.sin(k * Math.PI); pin(c, lerp(a.x, b.x, k), lerp(a.y, b.y, k), L.r, HEADS[tip.i % HEADS.length]);
      c.restore();
    }
    pins.forEach((p, i) => {
      const up = held?.i === i ? 1 : 0;
      if (Math.abs(lift[i] - up) > 0.01) { lift[i] = lerp(lift[i], up, 1 - Math.exp(-dt * 20)); busy = true; } else lift[i] = up;
      const hop = wave >= 0 ? Math.max(0, 1 - Math.abs(wave - (at[i].x + at[i].y) / (L.w + L.h)) * 7) * 9 : 0;
      if (nailed.includes(i)) { tack(c, at[i].x, at[i].y, L.r); return; }
      if (held?.i === i) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.beginPath(); c.arc(at[i].x, at[i].y, L.r * 2.1, 0, 7); c.stroke(); }
      pin(c, at[i].x, at[i].y - lift[i] * 6 - hop, L.r * (1 + lift[i] * 0.2), HEADS[i % HEADS.length], { lift: lift[i] });
    });
    return fx.draw(c, dt) || busy;
  }

  function recount(sing = true) {
    const was = bad;
    bad = tangles(pins, cords);
    if (sing) {
      const freed = bad.filter((v, i) => !v && was[i]).length;
      if (freed) { ctx.play('pop', Math.min(14, streak += freed)); ctx.buzz(8); } else if (bad.some((v, i) => v && !was[i])) streak = 0;
    }
    ctx.progress(1 - bad.filter(Boolean).length / first);
    stage?.wake();
  }
  function check() {
    ctx.keep({ pins: pins.map(p => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })) });
    if (over || bad.some(Boolean)) return;
    over = true;
    wave = 0;
    ctx.play('big');
    pins.forEach(p => { const s = scr(p); fx.burst(s.x, s.y, { n: 3, colors: ['#fff3bf', '#ffd257', '#ffffff'], speed: 110, size: 8, life: 0.8 }); });
    ctx.win({ wait: 1500 });
  }
  function snap(i) { past.push([i, pins[i].x, pins[i].y]); if (past.length > 200) past.shift(); }
  function undo() {
    const m = past.pop();
    if (!m) return ctx.toast('Nothing to undo yet.');
    tip = null;
    slide(m[0], { x: m[1], y: m[2] });
  }
  // a pin that moves by itself
  function slide(i, to, done) {
    const from = { ...pins[i] };
    ctx.play('whoosh');
    stage.tween({ dur: 0.32, on: t => { pins[i].x = lerp(from.x, to.x, t); pins[i].y = lerp(from.y, to.y, t); recount(false); }, done: () => { recount(); check(); done?.(); } });
  }
  const bring = () => { const h = hint(level, pins); if (!h) { ctx.toast('Every pin is where it can be. Nearly there.'); return null; } return h; };

  stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(p) {
      if (over || intro < 1) return;
      let best = null;
      let far = Math.max(34, L.r * 2.6);
      pins.forEach((q, i) => { const s = scr(q); const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < far && !(nailed.includes(i) && d > L.r * 1.4)) { far = d; best = i; } });
      if (best === null) return;
      if (nailed.includes(best)) { ctx.play('bump'); ctx.toast('That one is nailed down. The rest move around it.'); return; }
      const s = scr(pins[best]);
      held = { i: best, ox: s.x - p.x, oy: s.y - p.y, moved: false };
      snap(best);
      streak = 0;
      ctx.play('pick');
      ctx.buzz(5);
    },
    move(p) {
      if (!held) return;
      const q = board({ x: clamp(p.x + held.ox, L.r + 2, L.w - L.r - 2), y: clamp(p.y + held.oy, L.r + 6, L.h - L.r - 2) });
      Object.assign(pins[held.i], q);
      if (!held.moved) { held.moved = true; ctx.note(''); if (tip?.i !== held.i) tip = null; }
      recount();
    },
    cancel() { if (held) { held = null; check(); } },
    up() {
      if (!held) return;
      if (!held.moved) past.pop();
      else {
        if (tip?.i === held.i) { if (Math.hypot(pins[held.i].x - tip.to.x, pins[held.i].y - tip.to.y) < 9) { Object.assign(pins[held.i], tip.to); recount(); } tip = null; }
        ctx.play('drop');
      }
      held = null;
      check();
    },
  });
  recount(false);
  if (ctx.level === 1) ctx.note('Drag the pins till no cords cross.');
  if (nailed.length) ctx.twist('tangle-nail', 'Nailed down', 'The brass tacks do not move. Work the other pins around them.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { if (!over) { const h = bring(); if (h) tip = h; stage.wake(); } } },
    { id: 'move', icon: 'wand', label: 'Move one', run: () => { if (over || held) return; const h = bring(); if (h) { tip = null; snap(h.i); slide(h.i, h.to); } } },
  ]);
  return {
    destroy: () => stage.destroy(),
    test: {
      step: () => { const h = hint(level, pins); if (!h) return false; snap(h.i); Object.assign(pins[h.i], h.to); recount(); check(); return true; },
      left: () => bad.filter(Boolean).length,
      aim: () => { const h = hint(level, pins); return h && [[scr(pins[h.i]), scr(h.to)]]; },
    },
  };
}
