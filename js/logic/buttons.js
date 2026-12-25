// Loose Buttons: felt shapes held on by buttons. A button can come off while no
// shape above covers it; it goes to a tin of its color, or waits on the tray.
// Colors are dealt along one full taking-apart, so that order always works.
import { makeRng, fitting } from '../core/rng.js';

export const W = 100;
export const H = 112;
export const TRAY = 5;
export const TINS = 2;
export const R = 5.2; // button radius

// signed distance from a point to a felt shape (negative inside)
export function distance(p, x, y) {
  const dx = x - p.x;
  const dy = y - p.y;
  const c = Math.cos(-p.a);
  const s = Math.sin(-p.a);
  const u = Math.abs(dx * c - dy * s) - p.w / 2 + p.r;
  const v = Math.abs(dx * s + dy * c) - p.h / 2 + p.r;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - p.r;
}

const KINDS = [
  r => { const w = r.range(44, 74); return { w, h: 17, r: 8.5, at: w > 58 ? [[-0.5, 0], [0.5, 0], [0, 0]] : [[-0.5, 0], [0.5, 0]] }; },
  r => { const s = r.range(32, 42); return { w: s, h: s, r: 7, at: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] }; },
  r => { const s = r.range(32, 40); return { w: s, h: s, r: s / 2, at: [[0, -0.55], [0.48, 0.28], [-0.48, 0.28]] }; },
  r => ({ w: r.range(46, 58), h: r.range(28, 34), r: 14, at: [[-0.5, 0], [0.5, 0]] }),
  r => ({ w: r.range(48, 60), h: r.range(32, 38), r: 6, at: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] }),
];

function place(r, want) {
  const plates = [];
  let tries = 0;
  while (plates.length < want && tries++ < 2500) {
    const k = r.pick(KINDS)(r);
    if (want > 7) { const f = 0.86; k.w *= k.h < 20 ? 0.94 : f; k.h *= k.h < 20 ? 1 : f; k.r = Math.min(k.r, k.h / 2, k.w / 2); }
    const a = r.pick([0, 0, Math.PI / 2, Math.PI / 4, -Math.PI / 4, r.range(-0.5, 0.5)]);
    const p = { ...k, a, x: r.range(18, W - 18), y: r.range(18, H - 18) };
    const inset = 9;
    p.holes = k.at.map(([u, v]) => {
      const lx = u * 2 * (p.w / 2 - inset);
      const ly = v * 2 * (p.h / 2 - inset);
      return [p.x + lx * Math.cos(a) - ly * Math.sin(a), p.y + lx * Math.sin(a) + ly * Math.cos(a)];
    });
    // whole shape on the board
    const c = Math.abs(Math.cos(a));
    const s = Math.abs(Math.sin(a));
    const hw = (p.w * c + p.h * s) / 2;
    const hh = (p.w * s + p.h * c) / 2;
    if (p.x - hw < 1 || p.x + hw > W - 1 || p.y - hh < 1 || p.y + hh > H - 1) continue;
    let ok = true;
    let over = 0;
    for (const q of plates) {
      for (const [x, y] of q.holes) {
        const d = distance(p, x, y);
        if (Math.abs(d) < R + 1.2) ok = false; // half covered would be unfair
        else if (d < 0) over++;
      }
      if (Math.hypot(p.x - q.x, p.y - q.y) < 9) ok = false;
    }
    if (!ok || (plates.length > 2 && !over && tries < 1200 && r.chance(0.75))) continue;
    plates.push(p);
  }
  return plates;
}

// nothing lies over it
function bare(level, gone, id) {
  const b = level.buttons[id];
  for (let k = b.plate + 1; k < level.plates.length; k++) {
    if (level.plates[k].ids.every(i => gone.has(i))) continue; // already fallen
    if (distance(level.plates[k], b.x, b.y) < 0) return false;
  }
  return true;
}

// A button can come off. Two sewn on with one thread must both be in the open first.
export function open(level, gone, id) {
  const mate = level.buttons[id].tied;
  return bare(level, gone, id) && (mate === undefined || gone.has(mate) || bare(level, gone, mate));
}

// Share of playouts won by taking any open button, matching a tin if one does.
function winRate(level, seed) {
  const r = makeRng(seed + 77);
  const N = 12;
  let won = 0;
  for (let k = 0; k < N; k++) {
    const taps = [];
    let st = replay(level, taps);
    while (st && taps.length < level.buttons.length) {
      const can = level.buttons.map((_, i) => i).filter(i => !st.gone.has(i) && open(level, st.gone, i));
      const good = can.filter(i => st.tins.some(t => t && t.color === level.buttons[i].color));
      taps.push(r.pick(good.length && r.chance(0.8) ? good : can));
      st = replay(level, taps);
    }
    if (st) won++;
  }
  return won / N;
}

export const makeLevel = n => fitting(n, k => build(n, k), winRate);

function build(n, variant) {
  const want = Math.min(3 + Math.floor(n * 0.8), 15);
  const colors = Math.min(2 + Math.ceil(n / 3), 7);
  const debt = n <= 2 ? 1 : n <= 8 ? 2 : 3; // most buttons waiting in the known order
  for (let k = 0; ; k++) {
    const r = makeRng('buttons:' + n + ':' + variant + ':' + k);
    const plates = place(r, want);
    const buttons = [];
    plates.forEach((p, i) => { p.ids = p.holes.map(([x, y]) => buttons.push({ x, y, plate: i, color: -1 }) - 1); });
    // the count must come in threes: drop middle buttons, or spare corners
    let extra = buttons.length % 3;
    for (const p of r.shuffle(plates)) {
      if (!extra) break;
      if (p.ids.length > 2) { buttons[p.ids.pop()].drop = true; p.holes.pop(); extra--; }
    }
    if (extra) continue;
    const keep = buttons.filter(b => !b.drop);
    plates.forEach((p, i) => { p.ids = keep.map((b, j) => (b.plate === i ? j : -1)).filter(j => j >= 0); });
    const level = { plates, buttons: keep };

    const gone = new Set();
    const order = [];
    while (order.length < keep.length) {
      const can = keep.map((_, i) => i).filter(i => !gone.has(i) && open(level, gone, i));
      const id = r.pick(can);
      gone.add(id);
      order.push(id);
    }

    const dealt = deal(order, colors, debt, r);
    if (!dealt) continue;
    dealt.colors.forEach((c, i) => { keep[order[i]].color = c; });
    const names = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    keep.forEach(b => { b.color = names[b.color]; });
    // from level 7, pairs on one thread: only where the known order never minds
    if (n >= 7) {
      const pairs = [];
      for (const p of plates) for (const a of p.ids) for (const b of p.ids) {
        const at = order.indexOf(a);
        if (at < order.indexOf(b) && bare(level, new Set(order.slice(0, at)), b)) pairs.push([a, b]);
      }
      const used = new Set();
      let want = Math.min(1 + Math.floor((n - 7) / 4), 4);
      for (const [a, b] of r.shuffle(pairs)) {
        if (!want) break;
        if (used.has(keep[a].plate)) continue;
        used.add(keep[a].plate);
        keep[a].tied = b;
        keep[b].tied = a;
        want--;
      }
    }
    return { ...level, tins: dealt.tins.map(c => names[c]), order };
  }
}

function deal(order, colors, debt, r) {
  const tins = [];
  const given = [];
  const active = [];
  const wait = new Array(colors).fill(0);
  let left = order.length;
  const waiting = () => wait.reduce((a, b) => a + b, 0);
  // buttons that must still come to finish every tin opened or owed
  const owed = () => active.reduce((t, a) => t + 3 - a.got, 0) + wait.reduce((t, w) => t + (w ? 3 - w : 0), 0);
  const refill = () => {
    while (active.length < TINS) {
      let c = -1;
      wait.forEach((w, i) => { if (w && (c < 0 || w > wait[c])) c = i; });
      if (c < 0) {
        if (left - owed() < 3) return;
        const fresh = Array.from({ length: colors }, (_, i) => i).filter(i => !active.some(a => a.color === i));
        c = r.pick(fresh.length ? fresh : [0]);
      }
      active.push({ color: c, got: wait[c] });
      wait[c] = 0;
      tins.push(c);
    }
  };
  refill();
  for (let i = 0; i < order.length; i++) {
    const opts = active.map(a => ({ a }));
    if (waiting() < debt) {
      for (let c = 0; c < colors; c++) {
        if (active.some(a => a.color === c) || wait[c] >= 2) continue;
        if (wait[c] ? true : left - owed() >= 3) opts.push({ c });
      }
    }
    if (!opts.length) return null;
    const later = opts.filter(o => o.c !== undefined);
    const o = later.length && r.chance(0.4) ? r.pick(later) : r.pick(opts.filter(q => q.a).length ? opts.filter(q => q.a) : opts);
    left--;
    if (o.a) {
      given.push(o.a.color);
      o.a.got++;
      if (o.a.got === 3) { active.splice(active.indexOf(o.a), 1); refill(); }
    } else { given.push(o.c); wait[o.c]++; }
  }
  return active.length || waiting() ? null : { colors: given, tins };
}

// The state after taking these buttons off in this order.
export function replay(level, taps, tray = TRAY) {
  const gone = new Set();
  const queue = level.tins.slice();
  const tins = [];
  let tray_ = [];
  const log = [];
  const pull = () => {
    while (tins.filter(Boolean).length < TINS && queue.length) {
      const t = { color: queue.shift(), got: [] };
      const at = tins.indexOf(null);
      if (at >= 0) tins[at] = t; else tins.push(t);
      const move = tray_.filter(i => level.buttons[i].color === t.color).slice(0, 3);
      tray_ = tray_.filter(i => !move.includes(i));
      t.got.push(...move);
      log.push({ open: t.color, slot: tins.indexOf(t), from: move });
      shut();
    }
  };
  const shut = () => {
    tins.forEach((t, i) => { if (t && t.got.length === 3) { tins[i] = null; log.push({ shut: t.color, slot: i }); } });
  };
  pull();
  for (const id of taps) {
    log.length = 0;
    const t = tins.find(q => q && q.color === level.buttons[id].color);
    if (t) t.got.push(id);
    else if (tray_.length < tray) tray_.push(id);
    else return null;
    gone.add(id);
    log.push({ take: id, slot: t ? tins.indexOf(t) : -1, spot: t ? t.got.length - 1 : tray_.length - 1 });
    shut();
    pull();
  }
  return { gone, tins, tray: tray_, queue, log: log.slice() };
}

export function hint(level, taps, tray, budget = 150) {
  if (taps.every((t, i) => t === level.order[i])) return level.order[taps.length] ?? null;
  const all = level.buttons.map((_, i) => i);
  const until = Date.now() + budget;
  let best = null;
  let far = -1;
  while (Date.now() < until) {
    const path = taps.slice();
    let st = replay(level, path, tray);
    while (st && path.length < all.length) {
      const can = all.filter(i => !st.gone.has(i) && open(level, st.gone, i));
      const fits = can.filter(i => st.tins.some(t => t && t.color === level.buttons[i].color));
      const from = fits.length && Math.random() < 0.9 ? fits : can;
      const id = from[Math.floor(Math.random() * from.length)];
      const nxt = replay(level, [...path, id], tray);
      if (!nxt) break;
      path.push(id);
      st = nxt;
    }
    if (path.length > far) { far = path.length; best = path[taps.length] ?? null; }
    if (far === all.length) break;
  }
  return best;
}
