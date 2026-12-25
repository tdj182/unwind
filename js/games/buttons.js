// Loose Buttons: pop buttons off layered felt and sort them into tins.
import { makeLevel, open, replay, hint, W, H, R, TRAY } from '../logic/buttons.js';
import { Stage, clamp, lerp, ease, roundRect } from '../core/stage.js';
import { still, grain, shaded, plank, hollow, puff, seamBox, sprite, stamp, paintButton, cord, whenDressed, darker, lighter } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const COLORS = ['#e2496b', '#3e8fe0', '#ffc93c', '#4fb477', '#8f63d6', '#f58634', '#4cc3c9', '#f590b8'];
const FELT = ['#f3dfb8', '#a9c9ee', '#f4b6b0', '#bfe0b4', '#d5c2ef', '#f7cf94', '#a8dcd6', '#f0c3da'];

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
  const fx = new Fx();
  // every button is stamped from one picture of its color
  function drawButton(c, x, y, r, color, { shadow = 1, spin = 0 } = {}) {
    const hex = COLORS[color];
    if (shadow) { c.fillStyle = `rgba(34,16,44,${0.3 * shadow})`; c.beginPath(); c.ellipse(x + r * 0.06, y + r * 0.26, r * 1.05, r * 0.98, 0, 0, 7); c.fill(); }
    const cv = sprite('btn' + hex + color % 3, L.r * 2.3, q => paintButton(q, L.r, hex, { kind: color }));
    if (!spin) return stamp(c, cv, x, y, r * 2.3);
    c.save(); c.translate(x, y); c.rotate(spin); stamp(c, cv, 0, 0, r * 2.3); c.restore();
  }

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
    L.h = h;
    L.back = L.tray = null;
    L.felt = [];
    L.tin = {};
  }
  const tinX = i => L.w / 2 + (i - 0.5) * L.b * 9.4;
  const tinSpot = (i, k) => ({ x: tinX(i) + (k - 1) * L.b * 2.35, y: L.tinY + L.b * 0.12 });
  const trayN = () => TRAY + extra;
  const traySpot = k => ({ x: L.w / 2 + (k - (trayN() - 1) / 2) * Math.min(L.b * 2.7, (L.w - 40) / trayN()), y: L.trayY });
  const board = b => ({ x: L.x + b.x * L.k, y: L.y + b.y * L.k });

  // the linen everything is sewn on
  function paintBack(c) {
    const w = W * L.k + 12;
    const h = H * L.k + 12;
    const x = L.x - 6;
    const y = L.y - 6;
    roundRect(c, x, y, w, h, 16);
    shaded(c, ctx.eve ? '#8c8198' : '#fdf6e6', { blur: 16, dy: 6, alpha: 0.34 });
    roundRect(c, x, y, w, h, 16);
    grain(c, 'linen', { scale: 0.5 });
    seamBox(c, x + 6, y + 6, w - 12, h - 12, 11, { color: ctx.eve ? '#c7bbd6' : '#7ec4c0', wide: 2 });
  }
  function paintFelt(c, p, i) { // on a sheet with room for its shadow
    const color = ctx.eve ? darker(FELT[(i * 3 + ctx.level) % FELT.length], 0.16) : FELT[(i * 3 + ctx.level) % FELT.length];
    const w = p.w * L.k;
    const h = p.h * L.k;
    const r = p.r * L.k;
    c.translate(w / 2 + 16, h / 2 + 16);
    // the shadow falls down the page however the felt is turned
    const d = c.dpr;
    roundRect(c, -w / 2, -h / 2, w, h, r);
    c.save();
    c.shadowColor = 'rgba(44,20,50,.42)';
    c.shadowBlur = 9 * d;
    c.shadowOffsetX = Math.sin(p.a) * 5 * d;
    c.shadowOffsetY = Math.cos(p.a) * 5 * d;
    c.fillStyle = darker(color, 0.2);
    c.fill();
    c.restore();
    roundRect(c, -w / 2, -h / 2, w, h, r);
    c.fillStyle = color;
    c.fill();
    c.save();
    c.clip();
    c.globalAlpha = 0.3;
    c.fillStyle = c.strokeStyle = lighter(color, 0.6);
    const kind = (i * 5 + ctx.level) % 4;
    if (kind === 1) for (let y = -h / 2 + 7, k = 0; y < h / 2; y += 14, k++) for (let x = -w / 2 + (k % 2 ? 7 : 14); x < w / 2; x += 14) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
    if (kind === 2) for (let x = -w / 2; x < w / 2; x += 16) c.fillRect(x, -h / 2, 7, h);
    if (kind === 3) { c.lineWidth = 6; for (let x = -w / 2; x < w / 2; x += 18) c.fillRect(x, -h / 2, 6, h); for (let y = -h / 2; y < h / 2; y += 18) c.fillRect(-w / 2, y, w, 6); }
    c.restore();
    roundRect(c, -w / 2, -h / 2, w, h, r);
    grain(c, 'felt', { scale: 0.42, x: i * 31 });
    roundRect(c, -w / 2, -h / 2, w, h, r);
    puff(c, -w / 2, -h / 2, w, h, 0.7);
    c.strokeStyle = lighter(color, 0.45);
    c.globalAlpha = 0.7;
    c.lineWidth = 1.2;
    roundRect(c, -w / 2 + 0.8, -h / 2 + 0.8, w - 1.6, h - 1.6, r);
    c.stroke();
    c.globalAlpha = 1;
    const q = 6;
    seamBox(c, -w / 2 + q, -h / 2 + q, w - q * 2, h - q * 2, Math.max(2, r - q), { color: darker(color, 0.42), wide: 1.7, on: 6, off: 5 });
  }
  function felt(c, p, i, drop) {
    c.save();
    c.translate(L.x + p.x * L.k, L.y + p.y * L.k);
    if (drop) { c.translate(drop.dir * drop.t * 40, drop.t * drop.t * (stage.hh + 200)); c.rotate(drop.dir * drop.t * 1.6); c.globalAlpha = clamp(1.6 - drop.t * 1.5, 0, 1); }
    c.rotate(p.a);
    const w = p.w * L.k + 32;
    const h = p.h * L.k + 32;
    c.drawImage(L.felt[i] ||= still(w, h, q => paintFelt(q, p, i)), -w / 2, -h / 2, w, h);
    c.restore();
  }
  // an enamel tin with three wells
  const TW = () => L.b * 8;
  const TH = () => L.b * 3.1;
  function paintTin(c, col) {
    const w = TW();
    const h = TH();
    c.translate(10, 8);
    roundRect(c, 0, 0, w, h + 4, 14);
    shaded(c, darker(col, 0.36), { blur: 10, dy: 5, alpha: 0.36 });
    let g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, lighter(col, 0.3));
    g.addColorStop(0.25, col);
    g.addColorStop(1, darker(col, 0.14));
    roundRect(c, 0, 0, w, h, 14);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.65)';
    c.lineWidth = 1.5;
    roundRect(c, 1, 1, w - 2, h - 2, 13);
    c.stroke();
    hollow(c, 6, 6, w - 12, h - 12, { r: 9, tone: darker(col, 0.46), deep: 0.9, name: 'felt' });
    for (let k = 0; k < 3; k++) {
      const x = w / 2 + (k - 1) * L.b * 2.35;
      const y = h / 2 + L.b * 0.12;
      g = c.createRadialGradient(x, y - L.b * 0.2, L.b * 0.1, x, y, L.b);
      g.addColorStop(0, darker(col, 0.66));
      g.addColorStop(1, darker(col, 0.5));
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, L.b * 0.9, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.16)';
      c.lineWidth = 1.2;
      c.beginPath(); c.arc(x, y, L.b * 0.9, 0.3, 2.8); c.stroke();
    }
  }
  function paintTray(c) {
    const a = traySpot(0);
    const z = traySpot(trayN() - 1);
    const x = a.x - L.b * 1.65;
    const w = z.x - a.x + L.b * 3.3;
    plank(c, x, L.trayY - L.b * 1.45, w, L.b * 2.95, { r: L.b * 1.4, tone: ctx.eve ? '#94664a' : '#cb9660', shadow: 1.1 });
    hollow(c, x + 5, L.trayY - L.b * 1.45 + 5, w - 10, L.b * 2.95 - 13, { r: L.b * 1.15, tone: '#7a4d31', deep: 0.8 });
    for (let k = 0; k < trayN(); k++) { const p = traySpot(k); c.fillStyle = 'rgba(30,12,18,.34)'; c.beginPath(); c.arc(p.x, p.y, L.b * 0.88, 0, 7); c.fill(); }
  }

  function draw(c, dt) {
    tick += dt;
    if (shake.t > 0) shake.t = Math.max(0, shake.t - dt);
    c.drawImage(L.back ||= still(L.w, L.h, paintBack), 0, 0, L.w, L.h);
    // tins
    for (let i = 0; i < 2; i++) {
      const t = shown.tins[i];
      const w = TW();
      const h = TH();
      if (!t) { c.fillStyle = ctx.eve ? 'rgba(0,0,0,.2)' : 'rgba(60,30,30,.14)'; roundRect(c, tinX(i) - w / 2, L.tinY - h / 2, w, h, 14); c.fill(); continue; }
      const pop = t.pop ?? 1;
      c.save();
      c.translate(tinX(i), L.tinY);
      c.scale(pop, pop);
      c.drawImage(L.tin[t.color] ||= still(w + 20, h + 26, q => paintTin(q, COLORS[t.color])), -w / 2 - 10, -h / 2 - 8, w + 20, h + 26);
      c.translate(-tinX(i), -L.tinY);
      for (let k = 0; k < 3; k++) if (t.got[k] !== undefined && !fly.some(f => f.id === t.got[k])) { const p = tinSpot(i, k); drawButton(c, p.x, p.y, L.b, t.color, { shadow: 0.6, spin: t.got[k] }); }
      c.restore();
    }
    // next tins waiting, as little lids
    shown.queue.slice(0, 5).forEach((q, k) => {
      const x = L.w / 2 + (k - (Math.min(5, shown.queue.length) - 1) / 2) * 19;
      const y = L.tinY + L.b * 2 + 7;
      c.globalAlpha = 1 - k * 0.14;
      c.fillStyle = darker(COLORS[q], 0.32);
      roundRect(c, x - 7, y - 3, 14, 9, 3.5); c.fill();
      c.fillStyle = COLORS[q];
      roundRect(c, x - 7, y - 4.5, 14, 9, 3.5); c.fill();
      c.fillStyle = 'rgba(255,255,255,.5)';
      roundRect(c, x - 5, y - 3.4, 10, 2, 1); c.fill();
      c.globalAlpha = 1;
    });
    // tray
    c.drawImage(L.tray ||= still(L.w, L.tinY + L.trayY + L.b * 3, paintTray), 0, 0, L.w, L.tinY + L.trayY + L.b * 3);
    if (shown.tray.length >= trayN() - 1 && !closing) { // nearly full
      const a = traySpot(0);
      const z = traySpot(trayN() - 1);
      c.strokeStyle = '#e2496b';
      c.globalAlpha = 0.8;
      c.lineWidth = 2.5;
      roundRect(c, a.x - L.b * 1.65 + 4, L.trayY - L.b * 1.45 + 4, z.x - a.x + L.b * 3.3 - 8, L.b * 2.95 - 11, L.b * 1.2); c.stroke();
      c.globalAlpha = 1;
    }
    for (let k = 0; k < trayN(); k++) {
      const p = traySpot(k);
      const id = shown.tray[k];
      if (id !== undefined && !fly.some(f => f.id === id)) drawButton(c, p.x, p.y, L.b, level.buttons[id].color, { shadow: 0.7, spin: id });
    }

    // felt and buttons, bottom layer first
    level.plates.forEach((p, i) => {
      const drop = falling.get(i);
      if (p.ids.every(id => st.gone.has(id)) && !drop) return;
      felt(c, p, i, drop);
      for (const id of p.ids) {
        if (st.gone.has(id)) {
          if (drop) continue;
          const q = board(level.buttons[id]);
          c.strokeStyle = 'rgba(60,34,54,.32)'; // where it was sewn on
          c.lineWidth = Math.max(1.4, L.r * 0.1);
          c.lineCap = 'round';
          c.beginPath();
          for (const [u, v] of [[-1, -1], [1, -1]]) { c.moveTo(q.x + u * L.r * 0.2, q.y + v * L.r * 0.2); c.lineTo(q.x + u * L.r * 0.06, q.y + v * L.r * 0.06); c.moveTo(q.x - u * L.r * 0.2, q.y - v * L.r * 0.2); c.lineTo(q.x - u * L.r * 0.06, q.y - v * L.r * 0.06); }
          c.stroke();
          continue;
        }
        const b = level.buttons[id];
        const q = board(b);
        const wob = shake.i === id ? Math.sin(shake.t * 50) * shake.t * 16 : 0;
        const glow = nudge === id ? 0.5 + 0.5 * Math.sin(tick * 7) : 0;
        if (glow) { c.fillStyle = `rgba(255,214,90,${0.85 * glow})`; c.beginPath(); c.arc(q.x, q.y, L.r * 1.5, 0, 7); c.fill(); }
        drawButton(c, q.x + wob, q.y, L.r, b.color, { spin: b.x });
      }
      for (const id of p.ids) { // one thread through two buttons
        const mate = level.buttons[id].tied;
        if (drop || !(id < mate) || st.gone.has(id) || st.gone.has(mate)) continue;
        const u = board(level.buttons[id]);
        const v = board(level.buttons[mate]);
        const dx = (v.x - u.x) / Math.hypot(v.x - u.x, v.y - u.y);
        const dy = (v.y - u.y) / Math.hypot(v.x - u.x, v.y - u.y);
        const sag = shake.t > 0 && (shake.i === id || shake.i === mate) ? Math.sin(shake.t * 50) * 6 : 0;
        c.beginPath();
        c.moveTo(u.x + dx * L.r * 0.1, u.y + dy * L.r * 0.1);
        c.quadraticCurveTo((u.x + v.x) / 2 - dy * (7 + sag), (u.y + v.y) / 2 + dx * (7 + sag), v.x - dx * L.r * 0.1, v.y - dy * L.r * 0.1);
        cord(c, Math.max(4, L.r * 0.3), '#fff3d8');
      }
    });
    for (const f of fly) {
      const t = f.t;
      const x = lerp(f.from.x, f.to.x, t);
      const y = lerp(f.from.y, f.to.y, t) - Math.sin(t * Math.PI) * 34;
      drawButton(c, x, y, lerp(f.r0, L.b, t) * (1 + Math.sin(t * Math.PI) * 0.35), level.buttons[f.id].color, { spin: t * 5 });
    }
    const flying = fx.draw(c, dt);
    return nudge >= 0 || shake.t > 0 || flying;
  }

  const send = (id, from, to, r0, delay = 0) => {
    const f = { id, from, to, r0, t: 0 };
    fly.push(f);
    return stage.tween({ dur: 0.3, delay, fn: ease.inOut, on: t => { f.t = t; }, done: () => { fly.splice(fly.indexOf(f), 1); ctx.play('drop'); } });
  };

  let chain = Promise.resolve();
  function take(id) {
    if (closing || st.gone.has(id)) return false;
    if (!open(level, st.gone, id)) {
      const mate = level.buttons[id].tied;
      if (mate !== undefined && !st.gone.has(mate)) ctx.note('One thread holds both. Uncover the other button first.');
      shake = { i: id, t: 0.25 };
      ctx.play('bump');
      stage.wake();
      return false;
    }
    const next = replay(level, [...taps, id], trayN());
    if (!next) { stuck(true); return false; }
    nudge = -1;
    ctx.note('');
    taps.push(id);
    st = next;
    ctx.play('pop', streak = (streak + 1) % 9);
    ctx.buzz(8);
    const seat = board(level.buttons[id]);
    const hue = COLORS[level.buttons[id].color];
    fx.burst(seat.x, seat.y, { n: 8, kind: 'fuzz', colors: ['#fff6e0', lighter(hue, 0.4)], speed: 130, size: 5, life: 0.6 });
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
          if (t) { const hue2 = COLORS[t.color]; fx.ring(tinX(e.slot), L.tinY, L.b * 4, lighter(hue2, 0.4), 0.5); fx.burst(tinX(e.slot), L.tinY, { n: 14, colors: [lighter(hue2, 0.5), '#fff3bf', '#ffffff'], speed: 170, size: 8, life: 0.8 }); }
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
    L.tray = null;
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
  const undress = whenDressed(() => { L.back = L.tray = null; L.felt = []; L.tin = {}; stage.wake(); });
  if (level.buttons.some(b => b.tied !== undefined)) ctx.twist('buttons-thread', 'One thread, two buttons', 'Two buttons joined by a thread stay put until both are uncovered.');
  ctx.progress(taps.length / level.buttons.length);
  if (ctx.level === 1 && !taps.length) ctx.note('Pop buttons off to fill the tins. The tray holds the odd ones.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { nudge = hint(level, taps, trayN()) ?? -1; if (nudge < 0) stuck(); stage.wake(); } },
    { id: 'spot', icon: 'plus', label: 'Add spot', run: addSpot },
  ]);
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { const i = hint(level, taps, trayN()); return i === null ? false : take(i); }, left: () => level.buttons.length - taps.length, aim: () => { const i = hint(level, taps, trayN()); return i === null ? null : [[board(level.buttons[i])]]; } } };
}
