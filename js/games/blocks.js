// Quilt Blocks: drag patches onto the quilt, full rows and columns come off.
import { makeLevel, dealThree, cellsOf, fits, put, places, bestPlace, N } from '../logic/blocks.js';
import { makeRng } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect, lighter, darker } from '../core/stage.js';

const FABRIC = ['#e2557b', '#f2a93b', '#4f9fdc', '#57b487', '#8a6bd1', '#ee7b5b'];

function patch(c, x, y, k, tint) {
  const col = FABRIC[tint];
  const g = k * 0.03;
  c.fillStyle = darker(col, 0.2);
  roundRect(c, x + g, y + g + k * 0.03, k - g * 2, k - g * 2, k * 0.17);
  c.fill();
  c.fillStyle = col;
  roundRect(c, x + g, y + g, k - g * 2, k - g * 2 - k * 0.03, k * 0.17);
  c.fill();
  c.fillStyle = lighter(col, 0.38);
  const m = [x + k / 2, y + k / 2 - k * 0.015];
  c.beginPath();
  if (tint % 3 === 0) { c.moveTo(m[0], m[1] - k * 0.21); c.lineTo(m[0] + k * 0.21, m[1]); c.lineTo(m[0], m[1] + k * 0.21); c.lineTo(m[0] - k * 0.21, m[1]); } else if (tint % 3 === 1) c.arc(m[0], m[1], k * 0.17, 0, 7);
  else for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.moveTo(m[0] + a * k * 0.13 + k * 0.08, m[1] + b * k * 0.13); c.arc(m[0] + a * k * 0.13, m[1] + b * k * 0.13, k * 0.08, 0, 7); }
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.75)';
  c.lineWidth = Math.max(1, k * 0.035);
  c.setLineDash([k * 0.1, k * 0.08]);
  roundRect(c, x + k * 0.1, y + k * 0.1, k * 0.8, k * 0.77, k * 0.11);
  c.stroke();
  c.setLineDash([]);
}

export function start(ctx) {
  const level = makeLevel(ctx.level);
  let s = ctx.saved || { board: level.board, lines: 0, hand: null };
  const rnd = makeRng((Date.now() ^ (ctx.level * 7919)) >>> 0);
  if (!s.hand) s = { ...s, hand: dealThree(s.board, rnd) };
  let past = [];
  let held = null; // { i, x, y }
  let back = null; // a piece gliding home
  const fades = []; // patches coming off
  let nudge = null;
  let tick = 0;
  let deal = 1;
  let combo = 0;
  let words = null;
  const L = {};

  function layout(w, h) {
    L.k = Math.floor(Math.min((w - 30) / N, (h * 0.7) / N, 62));
    L.b = L.k * N;
    L.x = (w - L.b) / 2;
    const rest = h - L.b;
    L.y = Math.max(12, rest * 0.12);
    L.w = w;
    L.hy = L.y + L.b + (h - L.y - L.b) / 2; // middle of the hand
    L.hk = Math.min(L.k * 0.62, (h - L.y - L.b - 10) / 4.4, (w - 30) / 3 / 4.2);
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

  function piece(c, id, tint, cx, cy, k) {
    const cells = cellsOf(id);
    const [w, h] = span(cells);
    for (const [a, b] of cells) patch(c, cx + (a - w / 2) * k, cy + (b - h / 2) * k, k, tint);
  }

  function draw(c, dt) {
    tick += dt;
    c.fillStyle = 'rgba(42,36,68,.14)';
    roundRect(c, L.x - 9, L.y - 5, L.b + 18, L.b + 19, 16); c.fill();
    c.fillStyle = '#fffaf0';
    roundRect(c, L.x - 9, L.y - 9, L.b + 18, L.b + 18, 16); c.fill();
    const spot = held && aim(held);
    let lit = null;
    if (spot) { const o = put(s.board, cellsOf(s.hand[held.i].id), ...spot, 0); lit = (x, y) => o.rows.includes(y) || o.cols.includes(x); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      c.fillStyle = (x + y) % 2 ? '#e8ecfa' : '#dfe5f7';
      roundRect(c, L.x + x * L.k + 1, L.y + y * L.k + 1, L.k - 2, L.k - 2, L.k * 0.15);
      c.fill();
      const t = s.board[y * N + x];
      if (t >= 0) {
        patch(c, L.x + x * L.k, L.y + y * L.k, L.k, t);
        if (lit?.(x, y)) { c.fillStyle = 'rgba(255,255,255,.45)'; roundRect(c, L.x + x * L.k + 1, L.y + y * L.k + 1, L.k - 2, L.k - 2, L.k * 0.15); c.fill(); }
      }
    }
    if (spot) {
      c.globalAlpha = 0.45;
      for (const [a, b] of cellsOf(s.hand[held.i].id)) patch(c, L.x + (spot[0] + a) * L.k, L.y + (spot[1] + b) * L.k, L.k, s.hand[held.i].tint);
      c.globalAlpha = 1;
    }
    if (nudge) {
      c.globalAlpha = 0.4 + 0.3 * Math.sin(tick * 6);
      const h = s.hand[nudge.i];
      for (const [a, b] of cellsOf(h.id)) patch(c, L.x + (nudge.x + a) * L.k, L.y + (nudge.y + b) * L.k, L.k, h.tint);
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
      patch(c, -L.k / 2, -L.k / 2, L.k, f.tint);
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
      piece(c, h.id, h.tint, x, y, k);
      c.globalAlpha = 1;
    });
    if (held) {
      const h = s.hand[held.i];
      piece(c, h.id, h.tint, held.x, held.y, lerp(L.hk, L.k * 0.97, held.grow));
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
    return !!nudge;
  }

  function drop(i, x, y) {
    past.push(JSON.stringify(s));
    if (past.length > 60) past.shift();
    const h = s.hand[i];
    const o = put(s.board, cellsOf(h.id), x, y, h.tint);
    const n = o.rows.length + o.cols.length;
    s = { board: o.board, lines: s.lines + n, hand: s.hand.map((q, k) => (k === i ? null : q)) };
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
        stage.tween({ dur: 0.4, delay: k * 0.028, fn: ease.line, on: t => { f.t = t; }, done: () => fades.splice(fades.indexOf(f), 1) });
      };
      for (const r of o.rows) for (let k = 0; k < N; k++) add(k, r, k);
      for (const q of o.cols) for (let k = 0; k < N; k++) add(q, k, k);
      if (n > 1 || combo > 1) {
        words = { t: 0, text: n > 1 ? `${n} at once!` : `${combo} in a row!` };
        stage.tween({ dur: 1, fn: ease.line, on: t => { words.t = t; } });
      }
    } else combo = 0;
    if (s.hand.every(q => !q)) {
      s.hand = dealThree(s.board, rnd);
      deal = 0;
      stage.tween({ dur: 0.3, on: t => { deal = t; } });
    }
    status();
    ctx.keep(s);
    if (s.lines >= level.goal) return ctx.win({ title: 'Quilt finished!', wait: 800 });
    if (!s.hand.some(q => q && places(s.board, cellsOf(q.id)).length)) setTimeout(() => { if (ctx.live()) stuck(); }, 500);
  }
  function status() {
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
    s = { ...s, hand: dealThree(s.board, rnd) };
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
  status();
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: hint },
    { id: 'fresh', icon: 'shuffle', label: 'New pieces', run: fresh },
    { id: 'snip', icon: 'snip', label: 'Snip a hole', run: () => { past.push(JSON.stringify(s)); snip(); ctx.keep(s); ctx.play('screw'); stage.wake(); } },
  ]);
  return { destroy: () => stage.destroy(), test: { step: () => { hint(); if (!nudge) return false; const n = nudge; nudge = null; drop(n.i, n.x, n.y); return true; }, left: () => Math.max(0, level.goal - s.lines) } };
}
