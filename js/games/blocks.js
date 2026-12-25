// Quilt Blocks: drag patches onto the quilt, full rows and columns come off.
import { makeLevel, dealThree, cellsOf, fits, put, places, bestPlace, fabricOf, flowerOf, N } from '../logic/blocks.js';
import { makeRng } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect } from '../core/stage.js';
import { still, grain, shaded, plank, puff, seamBox, sprite, stamp, whenDressed, lighter, darker } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const FABRIC = ['#e2557b', '#f2a93b', '#4f9fdc', '#57b487', '#8a6bd1', '#ee7b5b'];

const PETALS = ['', '#ffffff', '#ff9fbe', '#8fc1ff'];

// A square of printed cotton, puffed and stitched down, around its middle.
function paintPatch(c, k, tint) {
  const col = FABRIC[tint];
  const m = k * 0.485;
  const box = q => roundRect(c, -q, -q, q * 2, q * 2, k * 0.15);
  c.fillStyle = darker(col, 0.34);
  roundRect(c, -m, -m + k * 0.035, m * 2, m * 2 - k * 0.02, k * 0.15); c.fill();
  c.save();
  roundRect(c, -m, -m, m * 2, m * 2 - k * 0.03, k * 0.15);
  c.fillStyle = col;
  c.fill();
  c.clip();
  c.fillStyle = c.strokeStyle = lighter(col, 0.42);
  c.globalAlpha = 0.85;
  c.lineCap = 'round';
  const dot = (x, y, r) => { c.beginPath(); c.arc(x * k, y * k, r * k, 0, 7); c.fill(); };
  if (tint === 0) for (const [x, y] of [[-0.25, -0.25], [0.25, -0.25], [0, 0], [-0.25, 0.25], [0.25, 0.25], [0, -0.48], [0, 0.48], [-0.48, 0], [0.48, 0]]) dot(x, y, 0.062);
  else if (tint === 1) { c.globalAlpha = 0.5; for (let i = -2; i <= 2; i++) c.fillRect((i * 0.21 - 0.05) * k, -k / 2, k * 0.1, k); }
  else if (tint === 2) { c.globalAlpha = 0.36; for (let i = -1; i <= 1; i++) { c.fillRect((i * 0.33 - 0.08) * k, -k / 2, k * 0.16, k); c.fillRect(-k / 2, (i * 0.33 - 0.08) * k, k, k * 0.16); } }
  else if (tint === 3) { for (const [x, y] of [[-0.24, -0.2], [0.2, -0.24], [-0.02, 0.05], [-0.26, 0.27], [0.27, 0.2]]) { c.save(); c.translate(x * k, y * k); c.rotate(x * 6 + y * 3); c.beginPath(); c.ellipse(0, 0, k * 0.085, k * 0.036, 0, 0, 7); c.fill(); c.restore(); } }
  else if (tint === 4) { c.lineWidth = k * 0.036; for (const [x, y] of [[-0.23, -0.23], [0.23, -0.23], [0, 0], [-0.23, 0.23], [0.23, 0.23]]) { c.beginPath(); for (let q = 0; q < 3; q++) { const a = q * 1.0472; c.moveTo((x - Math.cos(a) * 0.065) * k, (y - Math.sin(a) * 0.065) * k); c.lineTo((x + Math.cos(a) * 0.065) * k, (y + Math.sin(a) * 0.065) * k); } c.stroke(); } }
  else { c.lineWidth = k * 0.05; c.globalAlpha = 0.6; for (let y = -2; y <= 2; y++) { c.beginPath(); for (let x = -3; x <= 3; x++) c.lineTo(x * 0.17 * k, (y * 0.23 + (x % 2 ? 0.05 : -0.05)) * k); c.stroke(); } }
  c.globalAlpha = 1;
  c.restore();
  box(m);
  grain(c, 'linen', { scale: 0.34 });
  box(m);
  puff(c, -m, -m, m * 2, m * 2, 1.1);
  c.save();
  box(m); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = k * 0.045;
  roundRect(c, -m, -m + k * 0.012, m * 2, m * 2 + k * 0.1, k * 0.15); c.stroke();
  c.restore();
  seamBox(c, -k * 0.39, -k * 0.39, k * 0.78, k * 0.76, k * 0.1, { wide: Math.max(1, k * 0.034), on: k * 0.09, off: k * 0.075 });
}
// an embroidered flower on a little felt round
function paintFlower(c, r, kind) {
  c.fillStyle = 'rgba(34,16,48,.34)';
  c.beginPath(); c.arc(0, r * 0.1, r, 0, 7); c.fill();
  c.fillStyle = kind === 1 ? '#5aa36a' : '#fff8e6';
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  const n = kind === 1 ? 9 : kind === 2 ? 5 : 6;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832 - 1.57;
    const petal = () => { c.beginPath(); c.ellipse(r * (kind === 2 ? 0.46 : 0.5), 0, r * (kind === 2 ? 0.36 : 0.35), r * (kind === 1 ? 0.15 : kind === 2 ? 0.31 : 0.22), 0, 0, 7); };
    c.save(); c.rotate(a);
    petal(); c.fillStyle = PETALS[kind]; c.fill();
    c.strokeStyle = darker(PETALS[kind], kind === 1 ? 0.18 : 0.24); c.lineWidth = Math.max(0.7, r * 0.05); c.stroke();
    c.beginPath(); c.moveTo(r * 0.3, 0); c.lineTo(r * 0.68, 0); c.stroke(); // a stitch down each petal
    c.restore();
  }
  c.fillStyle = '#e59a1c'; c.beginPath(); c.arc(0, r * 0.03, r * 0.23, 0, 7); c.fill();
  c.fillStyle = '#ffd257'; c.beginPath(); c.arc(0, 0, r * 0.2, 0, 7); c.fill();
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const gather = level.gather;
  const fx = new Fx();
  const flights = []; // flowers on their way to their card
  let s = ctx.saved || { board: level.board, lines: 0, hand: null, got: gather?.map(() => 0) };
  const want = () => (gather ? gather.filter((g, i) => s.got[i] < g.n).map(g => g.kind) : []);
  const won = () => (gather ? !want().length : s.lines >= level.goal);
  const rnd = makeRng((Date.now() ^ (ctx.level * 7919)) >>> 0);
  if (!s.hand) s = { ...s, hand: dealThree(s.board, rnd, want()) };
  let past = [];
  let held = null; // { i, x, y }
  let back = null; // a piece gliding home
  const fades = []; // patches coming off
  let nudge = null;
  let tick = 0;
  let deal = 1;
  let combo = 0;
  let words = null;
  const pulse = new Map(); // cards that just got a flower
  const L = {};

  // a patch centered on x, y; every size is stamped from one picture
  function patch(c, x, y, k, v) {
    stamp(c, sprite('quilt' + fabricOf(v), L.k, q => paintPatch(q, L.k, fabricOf(v))), x, y, k);
    if (flowerOf(v)) flower(c, x, y - k * 0.01, k * 0.31, flowerOf(v));
  }
  function flower(c, x, y, r, kind) { const z = L.k * 0.8; stamp(c, sprite('bloom' + kind, z, q => paintFlower(q, z * 0.42, kind)), x, y, r / 0.42); }
  const chipX = i => L.w / 2 + (i - (gather.length - 1) / 2) * 104;

  function layout(w, h) {
    const head = gather ? 50 : 0;
    L.h = h;
    L.back = null;
    L.k = Math.floor(Math.min((w - 34) / N, ((h - head) * 0.7) / N, 62));
    L.b = L.k * N;
    L.x = (w - L.b) / 2;
    const rest = h - head - L.b;
    L.y = head + Math.max(14, rest * 0.1);
    L.chip = L.y - 40;
    L.w = w;
    const under = L.y + L.b + 18; // below the frame
    L.hy = (under + h) / 2; // middle of the hand
    L.hk = Math.min(L.k * 0.62, (h - under - 6) / 5, (w - 30) / 3 / 5);
    L.slot = Math.min((w - 20) / 3, 190);
  }
  const span = cells => [Math.max(...cells.map(c => c[0])) + 1, Math.max(...cells.map(c => c[1])) + 1];
  const slotX = i => L.w / 2 + (i - 1) * L.slot;

  // where the held piece would land
  function aim(p) {
    const cells = cellsOf(s.hand[p.i].id);
    const [cw, ch] = span(cells);
    const x = Math.round((p.x - L.x) / L.k - cw / 2);
    const y = Math.round((p.y - L.y) / L.k - ch / 2);
    for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      if (Math.hypot(p.x - (L.x + (x + dx + cw / 2) * L.k), p.y - (L.y + (y + dy + ch / 2) * L.k)) > L.k * 1.1) continue;
      if (fits(s.board, cells, x + dx, y + dy)) return [x + dx, y + dy];
    }
    return null;
  }

  function piece(c, h, cx, cy, k, lift = 0) {
    const cells = cellsOf(h.id);
    const [w, t] = span(cells);
    if (lift) { c.fillStyle = `rgba(34,16,48,${0.2 * lift})`; for (const [a, b] of cells) { roundRect(c, cx + (a - w / 2) * k + 5 * lift, cy + (b - t / 2) * k + 12 * lift, k, k, k * 0.2); c.fill(); } }
    cells.forEach(([a, b], i) => patch(c, cx + (a - w / 2 + 0.5) * k, cy + (b - t / 2 + 0.5) * k, k, h.tint + 10 * (h.f?.[i] || 0)));
  }
  const cellX = x => L.x + (x + 0.5) * L.k;
  const cellY = y => L.y + (y + 0.5) * L.k;
  // the frame and the bare quilt
  function paintBack(c) {
    plank(c, L.x - 13, L.y - 13, L.b + 26, L.b + 29, { r: 17, tone: ctx.eve ? '#8a6148' : '#cb9862', shadow: 1.5 });
    const [one, two] = ctx.eve ? ['#6f6888', '#635c7c'] : ['#f6f1e6', '#e3e8f6'];
    roundRect(c, L.x - 4, L.y - 4, L.b + 8, L.b + 8, 9);
    c.fillStyle = darker(two, 0.22);
    c.fill();
    c.save();
    c.clip();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [X, Y] = [L.x + x * L.k, L.y + y * L.k];
      roundRect(c, X + 0.8, Y + 0.8, L.k - 1.6, L.k - 1.6, L.k * 0.13);
      c.fillStyle = (x + y) % 2 ? two : one;
      c.fill();
      puff(c, X, Y, L.k, L.k, 0.35);
    }
    c.beginPath(); c.rect(L.x - 4, L.y - 4, L.b + 8, L.b + 8);
    grain(c, 'linen', { scale: 0.4 });
    c.strokeStyle = 'rgba(40,18,40,.5)';
    c.shadowColor = 'rgba(30,12,34,.7)'; c.shadowBlur = 10 * c.dpr; c.shadowOffsetY = 3 * c.dpr;
    c.lineWidth = 3;
    roundRect(c, L.x - 5.5, L.y - 5.5, L.b + 11, L.b + 11, 10); c.stroke();
    c.restore();
    gather?.forEach((_, i) => {
      roundRect(c, chipX(i) - 46, L.chip - 19, 92, 38, 19);
      shaded(c, ctx.eve ? '#e9dcc4' : '#fffaf0', { blur: 9, dy: 3, alpha: 0.3 });
      roundRect(c, chipX(i) - 46, L.chip - 19, 92, 38, 19);
      grain(c, 'felt', { scale: 0.35 });
      seamBox(c, chipX(i) - 42, L.chip - 15, 84, 30, 15, { color: '#9db4f0', wide: 1.6, on: 5, off: 4 });
    });
  }

  function draw(c, dt) {
    tick += dt;
    c.drawImage(L.back ||= still(L.w, L.h, paintBack), 0, 0, L.w, L.h);
    gather?.forEach((g, i) => {
      const left = Math.max(0, g.n - s.got[i] + flights.filter(f => f.i === i).length);
      const bump = 1 + 0.25 * (pulse.get(i) || 0);
      flower(c, chipX(i) - 22, L.chip, 13 * bump, g.kind);
      c.fillStyle = left ? '#2a2444' : '#2f8a57';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '800 20px Figtree, sans-serif';
      if (left) c.fillText(String(left), chipX(i) + 14, L.chip + 1);
      else { c.strokeStyle = '#2f8a57'; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(chipX(i) + 6, L.chip); c.lineTo(chipX(i) + 12, L.chip + 6); c.lineTo(chipX(i) + 23, L.chip - 7); c.stroke(); }
    });
    const spot = held && aim(held);
    let lit = null;
    if (spot) { const o = put(s.board, cellsOf(s.hand[held.i].id), ...spot, 0); lit = (x, y) => o.rows.includes(y) || o.cols.includes(x); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = s.board[y * N + x];
      if (t < 0) continue;
      patch(c, cellX(x), cellY(y), L.k, t);
      if (lit?.(x, y)) { c.fillStyle = `rgba(255,250,220,${0.42 + 0.14 * Math.sin(tick * 9)})`; roundRect(c, L.x + x * L.k + 1, L.y + y * L.k + 1, L.k - 2, L.k - 2, L.k * 0.15); c.fill(); }
    }
    if (spot) {
      c.globalAlpha = 0.5;
      piece(c, s.hand[held.i], L.x + (spot[0] + span(cellsOf(s.hand[held.i].id))[0] / 2) * L.k, L.y + (spot[1] + span(cellsOf(s.hand[held.i].id))[1] / 2) * L.k, L.k);
      c.globalAlpha = 1;
    }
    if (nudge) {
      c.globalAlpha = 0.4 + 0.3 * Math.sin(tick * 6);
      const h = s.hand[nudge.i];
      piece(c, h, L.x + (nudge.x + span(cellsOf(h.id))[0] / 2) * L.k, L.y + (nudge.y + span(cellsOf(h.id))[1] / 2) * L.k, L.k);
      c.globalAlpha = 1;
    }
    for (const f of fades) {
      const t = clamp(f.t, 0, 1);
      if (t >= 1) continue;
      c.save();
      c.globalAlpha = 1 - t;
      c.translate(L.x + (f.x + 0.5) * L.k, L.y + (f.y + 0.5) * L.k - t * L.k * 0.6);
      c.rotate(t * f.r);
      c.scale(1 - t * 0.5, 1 - t * 0.5);
      patch(c, 0, 0, L.k, f.tint);
      c.restore();
    }
    s.hand.forEach((h, i) => {
      if (!h || held?.i === i) return;
      const can = places(s.board, cellsOf(h.id)).length > 0;
      let x = slotX(i) + (1 - deal) * L.w * 0.6;
      let y = L.hy;
      let k = L.hk;
      if (back?.i === i) { x = lerp(back.x, x, back.t); y = lerp(back.y, y, back.t); k = lerp(L.k, k, back.t); }
      if (nudge?.i === i) y -= Math.abs(Math.sin(tick * 5)) * 6;
      c.globalAlpha = can ? 1 : 0.38;
      piece(c, h, x, y, k);
      c.globalAlpha = 1;
    });
    if (held) {
      const h = s.hand[held.i];
      piece(c, h, held.x, held.y, lerp(L.hk, L.k * 0.99, held.grow), held.grow);
    }
    for (const f of flights) {
      const t = ease.inOut(f.t);
      flower(c, lerp(f.x, chipX(f.i) - 22, t) + Math.sin(f.t * Math.PI) * f.bend, lerp(f.y, L.chip, t), lerp(L.k * 0.31, 13, t) * (1 + Math.sin(f.t * Math.PI) * 0.5), gather[f.i].kind);
    }
    if (words && words.t < 1) {
      c.save();
      c.globalAlpha = clamp(3 - words.t * 3, 0, 1);
      c.translate(L.w / 2, L.y + L.b / 2 - words.t * 40);
      const z = ease.back(clamp(words.t * 4, 0, 1));
      c.scale(z, z);
      c.font = '400 40px "Bagel Fat One", sans-serif';
      c.textAlign = 'center';
      c.lineWidth = 10;
      c.lineJoin = 'round';
      c.strokeStyle = '#fffaf0';
      c.strokeText(words.text, 0, 0);
      c.fillStyle = '#3a55ab';
      c.fillText(words.text, 0, 0);
      c.restore();
    }
    const flying = fx.draw(c, dt);
    return !!nudge || flying || !!lit;
  }

  function drop(i, x, y) {
    past.push(JSON.stringify(s));
    if (past.length > 60) past.shift();
    const h = s.hand[i];
    const o = put(s.board, cellsOf(h.id), x, y, h.tint, h.f);
    const n = o.rows.length + o.cols.length;
    const clean = n && o.board.every(v => v < 0); // nothing left on the quilt
    s = { board: o.board, lines: s.lines + n + (clean ? 2 : 0), got: s.got?.slice(), hand: s.hand.map((q, k) => (k === i ? null : q)) };
    ctx.play('drop');
    ctx.buzz(8);
    if (n) {
      combo++;
      ctx.play(n > 1 ? 'big' : 'match');
      ctx.play('pop', combo + n);
      ctx.buzz(20);
      const seen = new Set();
      const add = (a, b, k) => {
        const id = b * N + a;
        if (seen.has(id)) return;
        seen.add(id);
        const f = { x: a, y: b, tint: o.before[id], t: 0, r: (Math.random() - 0.5) * 2 };
        fades.push(f);
        const col = FABRIC[fabricOf(f.tint)];
        const which = gather ? gather.findIndex(g => g.kind === flowerOf(f.tint)) : -1;
        if (which >= 0) {
          f.tint = fabricOf(f.tint);
          if (s.got[which] < gather[which].n) {
            s.got[which]++;
            const fl = { i: which, x: cellX(a), y: cellY(b), t: 0, bend: (Math.random() - 0.5) * 90 };
            flights.push(fl);
            stage.tween({ dur: 0.65, delay: 0.1 + k * 0.05, fn: ease.line, on: t => { fl.t = t; }, done: () => {
              flights.splice(flights.indexOf(fl), 1);
              ctx.play('coin', s.got[which]);
              fx.burst(chipX(which) - 22, L.chip, { n: 6, kind: 'petal', colors: [PETALS[gather[which].kind], '#ffd257'], speed: 90, size: 5, life: 0.6 });
              stage.tween({ dur: 0.25, on: t => pulse.set(which, 1 - t) });
            } });
          }
        }
        stage.tween({ dur: 0.01, delay: k * 0.028, done: () => fx.burst(cellX(a), cellY(b), { n: 4, kind: k % 2 ? 'fuzz' : 'patch', colors: [col, lighter(col, 0.4), '#fff8e6'], speed: 120, size: 5, life: 0.7, gravity: 160 }) });
        stage.tween({ dur: 0.4, delay: k * 0.028, fn: ease.line, on: t => { f.t = t; }, done: () => fades.splice(fades.indexOf(f), 1) });
      };
      for (const r of o.rows) for (let k = 0; k < N; k++) add(k, r, k);
      for (const q of o.cols) for (let k = 0; k < N; k++) add(q, k, k);
      if (clean || n > 1 || combo > 1) {
        words = { t: 0, text: clean ? 'Clean quilt!' : n > 1 ? `${n} at once!` : `${combo} in a row!` };
        stage.tween({ dur: 1, fn: ease.line, on: t => { words.t = t; } });
      }
    } else combo = 0;
    if (s.hand.every(q => !q)) {
      s.hand = dealThree(s.board, rnd, want());
      deal = 0;
      stage.tween({ dur: 0.3, on: t => { deal = t; } });
    }
    status();
    ctx.keep(s);
    if (won()) {
      for (let q = 0; q < 14; q++) fx.burst(L.x + Math.random() * L.b, L.y + Math.random() * L.b, { n: 3, colors: ['#ffffff', '#fff3bf', '#ffd257'], speed: 70, size: 9, life: 1.1 });
      return ctx.win({ title: gather ? 'All gathered!' : 'Quilt finished!', wait: gather ? 1300 : 900 });
    }
    if (!s.hand.some(q => q && places(s.board, cellsOf(q.id)).length)) setTimeout(() => { if (ctx.live()) stuck(); }, 500);
  }
  function status() {
    if (gather) return ctx.progress(gather.reduce((t, g, i) => t + Math.min(g.n, s.got[i]), 0) / gather.reduce((t, g) => t + g.n, 0));
    ctx.progress(s.lines / level.goal);
    const left = Math.max(0, level.goal - s.lines);
    ctx.note(left ? `${left} more ${left === 1 ? 'row or column' : 'rows or columns'} to finish this quilt` : '');
  }
  function stuck() {
    ctx.stuck({ text: 'None of these pieces fit.', buttons: [{ label: 'New pieces', main: true, run: fresh }, { label: 'Undo', run: undo }] });
  }
  function fresh() {
    past.push(JSON.stringify(s));
    if (!places(s.board, [[0, 0]]).length || !places(s.board, [[0, 0], [1, 0]]).length) snip();
    s = { ...s, hand: dealThree(s.board, rnd, want()) };
    nudge = null;
    deal = 0;
    ctx.keep(s);
    ctx.play('whoosh');
    stage.tween({ dur: 0.3, on: t => { deal = t; } });
  }
  // cut a three by three hole where the quilt is fullest
  function snip() {
    let best = [0, 0];
    let most = -1;
    for (let y = 0; y <= N - 3; y++) for (let x = 0; x <= N - 3; x++) {
      let n = 0;
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) if (s.board[(y + b) * N + x + a] >= 0) n++;
      if (n > most) { most = n; best = [x, y]; }
    }
    const board = s.board.slice();
    for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
      const id = (best[1] + b) * N + best[0] + a;
      if (board[id] >= 0) {
        const f = { x: best[0] + a, y: best[1] + b, tint: board[id], t: 0, r: 1 };
        fades.push(f);
        stage.tween({ dur: 0.4, fn: ease.line, on: t => { f.t = t; }, done: () => fades.splice(fades.indexOf(f), 1) });
      }
      board[id] = -1;
    }
    s = { ...s, board };
    return most;
  }
  function undo() {
    if (!past.length) return ctx.toast('Nothing to undo yet.');
    s = JSON.parse(past.pop());
    nudge = null;
    combo = 0;
    fades.length = 0;
    flights.length = 0;
    stage.tweens.clear();
    deal = 1;
    ctx.keep(s);
    status();
    stage.wake();
  }
  function hint() {
    let best = null;
    s.hand.forEach((h, i) => { if (h) { const p = bestPlace(s.board, cellsOf(h.id)); if (p && (!best || p.score > best.score)) best = { i, ...p }; } });
    if (!best) return stuck();
    nudge = best;
    stage.wake();
  }

  const REACH = 1.5; // the piece floats this many squares above the finger
  const stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    down(p) {
      if (p.y < L.y + L.b + 4) return;
      const i = clamp(Math.round((p.x - L.w / 2) / L.slot) + 1, 0, 2);
      if (!s.hand[i]) return;
      nudge = null;
      held = { i, x: p.x, y: p.y, grow: 0, up: 0 };
      const me = held;
      const [, h] = span(cellsOf(s.hand[i].id));
      const lift = L.k * (REACH * 0.5 + h / 2);
      stage.tween({ dur: 0.14, on: t => { me.grow = t; me.y += lift * (me.up - t); me.up = t; } });
      me.lift = lift;
      ctx.play('pick');
      ctx.buzz(5);
    },
    move(p) { if (held) { held.x = p.x; held.y = p.y - held.lift * held.up; } },
    cancel() { held = null; },
    up() {
      if (!held) return;
      const at = aim(held);
      const h = held;
      held = null;
      if (at && h.up > 0.3) return drop(h.i, ...at);
      back = { i: h.i, x: h.x, y: h.y, t: 0 };
      const me = back;
      stage.tween({ dur: 0.18, on: t => { me.t = t; }, done: () => { if (back === me) back = null; } });
    },
  });
  const undress = whenDressed(() => { L.back = null; stage.wake(); });
  if (gather) ctx.twist('blocks-gather', 'Gather the flowers', 'Some patches have a flower sewn on. Finish the row or column it sits in to pick it.');
  status();
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: hint },
    { id: 'fresh', icon: 'shuffle', label: 'New pieces', run: fresh },
    { id: 'snip', icon: 'snip', label: 'Snip a hole', run: () => { past.push(JSON.stringify(s)); snip(); ctx.keep(s); ctx.play('screw'); stage.wake(); } },
  ]);
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { hint(); if (!nudge) return false; const n = nudge; nudge = null; drop(n.i, n.x, n.y); return true; }, left: () => (gather ? gather.reduce((t, g, i) => t + Math.max(0, g.n - s.got[i]), 0) : Math.max(0, level.goal - s.lines)), aim: () => {
    hint();
    if (!nudge) return null;
    const { i, x, y } = nudge;
    const [w, h] = span(cellsOf(s.hand[i].id));
    return [[{ x: slotX(i), y: L.hy }, { x: L.x + (x + w / 2) * L.k, y: L.y + (y + h / 2) * L.k + L.k * (REACH * 0.5 + h / 2) }]];
  } } };
}
