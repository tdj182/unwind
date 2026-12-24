// Loose Buttons: pop buttons off layered felt and sort them into tins.
import { makeLevel, open, replay, hint, distance, W, H, R, TRAY } from '../logic/buttons.js';
import { Stage, clamp, lerp, ease, roundRect, darker, lighter } from '../core/stage.js';

const COLORS = ['#e2496b', '#3e8fe0', '#ffc93c', '#4fb477', '#8f63d6', '#f58634', '#4cc3c9', '#f590b8'];
const FELT = ['#f3dfb8', '#a9c9ee', '#f4b6b0', '#bfe0b4', '#d5c2ef', '#f7cf94', '#a8dcd6', '#f0c3da'];

export function drawButton(c, x, y, r, color, { shadow = 1, spin = 0 } = {}) {
  c.save();
  c.translate(x, y);
  if (shadow) { c.fillStyle = 'rgba(42,30,60,.25)'; c.beginPath(); c.arc(0, r * 0.22, r * 1.02, 0, 7); c.fill(); }
  c.fillStyle = darker(color, 0.28);
  c.beginPath(); c.arc(0, r * 0.1, r, 0, 7); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = lighter(color, 0.4);
  c.lineWidth = r * 0.1;
  c.beginPath(); c.arc(0, 0, r * 0.88, 3.5, 5.6); c.stroke();
  c.strokeStyle = darker(color, 0.2);
  c.lineWidth = r * 0.09;
  c.beginPath(); c.arc(0, 0, r * 0.64, 0, 7); c.stroke();
  c.rotate(spin);
  c.fillStyle = darker(color, 0.62);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.arc(a * r * 0.23, b * r * 0.23, r * 0.13, 0, 7); c.fill(); }
  c.strokeStyle = '#fff6e0';
  c.lineWidth = r * 0.12;
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(-r * 0.23, -r * 0.23); c.lineTo(r * 0.23, r * 0.23); c.moveTo(r * 0.23, -r * 0.23); c.lineTo(-r * 0.23, r * 0.23); c.stroke();
  c.restore();
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  let taps = ctx.saved?.taps?.slice() || [];
  let extra = ctx.saved?.extra || 0;
  let st = replay(level, taps, TRAY + extra);
  if (!st) { taps = []; st = replay(level, taps, TRAY + extra); }
  let shown = snapshot(st);
  const fly = []; // buttons in the air
  const falling = new Map(); // plate -> { t, dir }
  let nudge = -1;
  let shake = { i: -1, t: 0 };
  let tick = 0;
  let streak = 0;
  let closing = false;
  const L = {};

  function snapshot(s) { return { tins: s.tins.map(t => t && { color: t.color, got: t.got.slice() }), tray: s.tray.slice(), queue: s.queue.slice() }; }

  function layout(w, h) {
    const top = clamp(h * 0.27, 120, 170);
    L.w = w;
    L.k = Math.min((w - 28) / W, (h - top - 14) / H, 5.6);
    L.x = (w - W * L.k) / 2;
    L.y = top + (h - top - H * L.k) / 2;
    L.r = R * L.k;
    L.b = Math.min(L.r * 0.92, 19); // button size up in the tins
    L.tinY = top * 0.3;
    L.trayY = top * 0.76;
  }
  const tinX = i => L.w / 2 + (i - 0.5) * L.b * 9.4;
  const tinSpot = (i, k) => ({ x: tinX(i) + (k - 1) * L.b * 2.35, y: L.tinY + L.b * 0.12 });
  const trayN = () => TRAY + extra;
  const traySpot = k => ({ x: L.w / 2 + (k - (trayN() - 1) / 2) * Math.min(L.b * 2.7, (L.w - 40) / trayN()), y: L.trayY });
  const board = b => ({ x: L.x + b.x * L.k, y: L.y + b.y * L.k });

  function felt(c, p, i, color, drop) {
    c.save();
    c.translate(L.x + p.x * L.k, L.y + p.y * L.k);
    if (drop) { c.translate(drop.dir * drop.t * 40, drop.t * drop.t * (stage.hh + 200)); c.rotate(drop.dir * drop.t * 1.6); c.globalAlpha = clamp(1.6 - drop.t * 1.5, 0, 1); }
    c.rotate(p.a);
    const w = p.w * L.k;
    const h = p.h * L.k;
    const r = p.r * L.k;
    c.save();
    c.rotate(-p.a);
    c.translate(0, 4);
    c.rotate(p.a);
    c.fillStyle = 'rgba(42,30,60,.24)';
    roundRect(c, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2, r);
    c.fill();
    c.restore();
    c.fillStyle = color;
    roundRect(c, -w / 2, -h / 2, w, h, r);
    c.fill();
    c.strokeStyle = darker(color, 0.14);
    c.lineWidth = 1.5;
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.setLineDash([6, 5]);
    const q = 6;
    roundRect(c, -w / 2 + q, -h / 2 + q, w - q * 2, h - q * 2, Math.max(2, r - q));
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  function draw(c, dt) {
    tick += dt;
    if (shake.t > 0) shake.t = Math.max(0, shake.t - dt);
    // tins
    for (let i = 0; i < 2; i++) {
      const t = shown.tins[i];
      const w = L.b * 8;
      const h = L.b * 3.1;
      const x = tinX(i) - w / 2;
      const y = L.tinY - h / 2;
      if (!t) { c.fillStyle = 'rgba(42,36,68,.08)'; roundRect(c, x, y, w, h, 12); c.fill(); continue; }
      const col = COLORS[t.color];
      const pop = t.pop ?? 1;
      c.save();
      c.translate(tinX(i), L.tinY);
      c.scale(pop, pop);
      c.translate(-tinX(i), -L.tinY);
      c.fillStyle = darker(col, 0.3);
      roundRect(c, x, y + 4, w, h, 13); c.fill();
      c.fillStyle = col;
      roundRect(c, x, y, w, h, 13); c.fill();
      c.fillStyle = darker(col, 0.42);
      roundRect(c, x + 6, y + 6, w - 12, h - 12, 9); c.fill();
      for (let k = 0; k < 3; k++) {
        const p = tinSpot(i, k);
        if (t.got[k] !== undefined && !fly.some(f => f.id === t.got[k])) drawButton(c, p.x, p.y, L.b, col, { shadow: 0 });
        else { c.fillStyle = darker(col, 0.58); c.beginPath(); c.arc(p.x, p.y, L.b * 0.86, 0, 7); c.fill(); }
      }
      c.restore();
    }
    // next tins waiting
    shown.queue.slice(0, 5).forEach((q, k) => {
      c.fillStyle = COLORS[q];
      c.globalAlpha = 1 - k * 0.15;
      roundRect(c, L.w / 2 + (k - (Math.min(5, shown.queue.length) - 1) / 2) * 17 - 6, L.tinY + L.b * 2 + 3, 12, 8, 3);
      c.fill();
      c.globalAlpha = 1;
    });
    // tray
    const a = traySpot(0);
    const z = traySpot(trayN() - 1);
    const tight = shown.tray.length >= trayN() - 1;
    c.fillStyle = '#c98f4e';
    roundRect(c, a.x - L.b * 1.6, L.trayY - L.b * 1.4, z.x - a.x + L.b * 3.2, L.b * 2.8, L.b * 1.4); c.fill();
    c.fillStyle = tight ? '#a4563c' : '#8a5a3b';
    roundRect(c, a.x - L.b * 1.35, L.trayY - L.b * 1.18, z.x - a.x + L.b * 2.7, L.b * 2.36, L.b * 1.18); c.fill();
    for (let k = 0; k < trayN(); k++) {
      const p = traySpot(k);
      c.fillStyle = 'rgba(42,20,20,.3)';
      c.beginPath(); c.arc(p.x, p.y, L.b * 0.86, 0, 7); c.fill();
      const id = shown.tray[k];
      if (id !== undefined && !fly.some(f => f.id === id)) drawButton(c, p.x, p.y, L.b, COLORS[level.buttons[id].color], { shadow: 0 });
    }

    // felt and buttons, bottom layer first
    level.plates.forEach((p, i) => {
      const drop = falling.get(i);
      if (p.ids.every(id => st.gone.has(id)) && !drop) return;
      felt(c, p, i, FELT[(i * 3 + ctx.level) % FELT.length], drop);
      for (const id of p.ids) {
        if (st.gone.has(id)) {
          if (drop) continue;
          const q = board(level.buttons[id]);
          c.fillStyle = 'rgba(42,30,60,.3)';
          for (const [u, v] of [[-1, -1], [1, 1]]) { c.beginPath(); c.arc(q.x + u * L.r * 0.18, q.y + v * L.r * 0.18, L.r * 0.13, 0, 7); c.fill(); }
          continue;
        }
        const b = level.buttons[id];
        const q = board(b);
        const wob = shake.i === id ? Math.sin(shake.t * 50) * shake.t * 16 : 0;
        const glow = nudge === id ? 0.5 + 0.5 * Math.sin(tick * 7) : 0;
        if (glow) { c.fillStyle = `rgba(255,255,255,${0.9 * glow})`; c.beginPath(); c.arc(q.x, q.y, L.r * 1.45, 0, 7); c.fill(); }
        drawButton(c, q.x + wob, q.y, L.r, COLORS[b.color], { spin: b.x });
      }
    });
    for (const f of fly) {
      const t = f.t;
      const x = lerp(f.from.x, f.to.x, t);
      const y = lerp(f.from.y, f.to.y, t) - Math.sin(t * Math.PI) * 34;
      drawButton(c, x, y, lerp(f.r0, L.b, t) * (1 + Math.sin(t * Math.PI) * 0.35), COLORS[level.buttons[f.id].color], { spin: t * 5 });
    }
    return nudge >= 0 || shake.t > 0;
  }

  const send = (id, from, to, r0, delay = 0) => {
    const f = { id, from, to, r0, t: 0 };
    fly.push(f);
    return stage.tween({ dur: 0.3, delay, fn: ease.inOut, on: t => { f.t = t; }, done: () => { fly.splice(fly.indexOf(f), 1); ctx.play('drop'); } });
  };

  let chain = Promise.resolve();
  function take(id) {
    if (closing || st.gone.has(id)) return false;
    if (!open(level, st.gone, id)) { shake = { i: id, t: 0.25 }; ctx.play('bump'); stage.wake(); return false; }
    const next = replay(level, [...taps, id], trayN());
    if (!next) { stuck(true); return false; }
    nudge = -1;
    ctx.note('');
    taps.push(id);
    st = next;
    ctx.play('pop', streak = (streak + 1) % 9);
    ctx.buzz(8);
    ctx.keep({ taps, extra });
    ctx.progress(taps.length / level.buttons.length);
    level.plates.forEach((p, i) => {
      if (p.ids.includes(id) && p.ids.every(q => st.gone.has(q))) {
        const d = { t: 0, dir: p.x > W / 2 ? 1 : -1 };
        falling.set(i, d);
        ctx.play('whoosh');
        stage.tween({ dur: 0.75, delay: 0.08, fn: ease.line, on: t => { d.t = t; }, done: () => falling.delete(i) });
      }
    });
    // show it step by step: the button lands, a full tin goes, the next opens
    const log = next.log;
    const goal = snapshot(next);
    const first = log[0];
    const to = first.slot >= 0 ? tinSpot(first.slot, first.spot) : traySpot(first.spot);
    const lands = send(id, board(level.buttons[id]), to, L.r);
    const before = chain;
    chain = (async () => {
      await before;
      if (!ctx.live()) return;
      if (first.slot >= 0) shown.tins[first.slot]?.got.push(id); else shown.tray.push(id);
      await lands;
      for (const e of log.slice(1)) {
        if (!ctx.live()) return;
        if (e.shut !== undefined) {
          const t = shown.tins[e.slot];
          ctx.play('match');
          ctx.buzz(14);
          if (t) await stage.tween({ dur: 0.24, fn: ease.in, on: k => { t.pop = 1 + Math.sin(k * 3.6) * 0.12 - (k > 0.87 ? (k - 0.87) * 7.6 : 0); } });
          shown.tins[e.slot] = null;
        } else if (e.open !== undefined) {
          shown.queue.shift();
          const t = { color: e.open, got: [], pop: 0.4 };
          shown.tins[e.slot] = t;
          await stage.tween({ dur: 0.18, fn: ease.back, on: k => { t.pop = lerp(0.4, 1, k); } });
          const at = e.from.map(q => traySpot(shown.tray.indexOf(q)));
          const jumps = e.from.map((q, k) => send(q, at[k], tinSpot(e.slot, k), L.b, k * 0.06));
          shown.tray = shown.tray.filter(q => !e.from.includes(q));
          t.got.push(...e.from);
          await Promise.all(jumps);
        }
      }
      if (st === next) shown = goal;
      stage.wake();
      if (taps.length === level.buttons.length && st === next) { closing = true; ctx.win({ wait: 300 }); }
    })();
    if (taps.length < level.buttons.length && !canMove()) setTimeout(() => { if (ctx.live() && st === next) stuck(); }, 900);
    return true;
  }
  function canMove() {
    if (st.tray.length < trayN()) return true;
    return level.buttons.some((b, i) => !st.gone.has(i) && st.tins.some(t => t && t.color === b.color) && open(level, st.gone, i));
  }
  function stuck(soft) {
    if (soft && canMove()) { ctx.toast('The tray is full. Fill a tin first, or add a spot.'); ctx.play('bump'); return; }
    ctx.stuck({ text: 'The tray is full and no open button matches a tin.', buttons: [{ label: 'Undo', main: true, run: undo }, ...(extra < 3 ? [{ label: 'Add a spot', run: addSpot }] : [])] });
  }
  function reset() {
    st = replay(level, taps, trayN());
    shown = snapshot(st);
    fly.length = 0;
    falling.clear();
    stage.tweens.clear();
    chain = Promise.resolve();
    nudge = -1;
    ctx.keep({ taps, extra });
    ctx.progress(taps.length / level.buttons.length);
    stage.wake();
  }
  function undo() {
    if (!taps.length) return ctx.toast('Nothing to undo yet.');
    taps.pop();
    reset();
  }
  function addSpot() {
    if (extra >= 3) return ctx.toast('That is the biggest tray there is.');
    extra++;
    ctx.play('pop', 5);
    reset();
  }

  const stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    tap(p) {
      const x = (p.x - L.x) / L.k;
      const y = (p.y - L.y) / L.k;
      let best = -1;
      let near = R * 1.7;
      level.buttons.forEach((b, i) => {
        if (st.gone.has(i)) return;
        // what is covered cannot be seen, so do not grab it over a visible one
        const d = Math.hypot(b.x - x, b.y - y) + (open(level, st.gone, i) ? 0 : R * 0.8);
        if (d < near) { near = d; best = i; }
      });
      if (best >= 0) take(best);
    },
  });
  ctx.progress(taps.length / level.buttons.length);
  if (ctx.level === 1 && !taps.length) ctx.note('Pop buttons off to fill the tins. The tray holds the odd ones.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { nudge = hint(level, taps, trayN()) ?? -1; if (nudge < 0) stuck(); stage.wake(); } },
    { id: 'spot', icon: 'plus', label: 'Add spot', run: addSpot },
  ]);
  return { destroy: () => stage.destroy(), test: { step: () => { const i = hint(level, taps, trayN()); return i === null ? false : take(i); }, left: () => level.buttons.length - taps.length, distance } };
}
