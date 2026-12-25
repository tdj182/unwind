// Arrow Out: cords laid out on felt. Tap one and it slithers off, head first.
import { makeLevel, room, pinned, DIRS, MASKS } from '../logic/arrows.js';
import { Stage, ease, roundRect } from '../core/stage.js';
import { still, grain, plank, seamBox, puff, pin, whenDressed, lighter, darker, mix } from '../core/skin.js';
import { Fx } from '../core/fx.js';

const TINTS = ['#6a54cf', '#d8446f', '#1f8d97', '#dd7d1e', '#2f74cf', '#3f9654'];

export function start(ctx) {
  const level = makeLevel(ctx.level);
  let out = ctx.saved?.out?.slice() || [];
  let gone = new Set(out);
  const slide = level.arrows.map(() => 0); // how far along its way each arrow is
  const red = level.arrows.map(() => 0);
  const leaving = new Set();
  let nudge = -1;
  let tick = 0;
  let bumps = ctx.saved?.bumps || 0;
  let streak = 0;
  const loose = new Map(); // pins on their way out
  const fx = new Fx();
  const L = {};

  // the arrow's path carried on past its head, off the page
  const paths = level.arrows.map(a => {
    const [dx, dy] = DIRS[a.dir];
    const pts = a.cells.map(c => c.slice());
    let [x, y] = pts[pts.length - 1];
    for (let i = 0; i < level.w + level.h + a.cells.length + 4; i++) { x += dx; y += dy; pts.push([x, y]); }
    return pts;
  });

  const EDGE = 13; // felt round the cords, then the wooden frame
  function layout(w, h) {
    L.k = Math.min((w - 52) / level.w, (h - 52) / level.h, 54);
    L.x = (w - L.k * level.w) / 2;
    L.y = (h - L.k * level.h) / 2 - 2;
    L.w = w;
    L.h = h;
    L.back = L.full = null;
  }

  // frame, felt and the faint shape under the cords
  function paintBack(c) {
    const [x, y, w, h] = [L.x - EDGE, L.y - EDGE, L.k * level.w + EDGE * 2, L.k * level.h + EDGE * 2];
    plank(c, x - 9, y - 9, w + 18, h + 20, { r: 20, tone: ctx.eve ? '#8a6148' : '#c99360', shadow: 1.4 });
    roundRect(c, x, y, w, h, 13);
    c.fillStyle = ctx.eve ? '#cdbfa9' : '#f7eedc';
    c.fill();
    grain(c, 'felt', { scale: 0.4 });
    c.save();
    c.clip();
    c.shadowColor = 'rgba(40,18,30,.6)';
    c.shadowBlur = 12 * c.dpr;
    c.shadowOffsetY = 3 * c.dpr;
    c.strokeStyle = 'rgba(60,34,34,.7)';
    c.lineWidth = 3;
    roundRect(c, x - 1.5, y - 1.5, w + 3, h + 3, 14);
    c.stroke();
    c.restore();
    if (level.mask) patch(c, 0.34);
    else seamBox(c, x + 6, y + 6, w - 12, h - 12, 9, { color: ctx.eve ? '#a78bb8' : '#b8a4e0', wide: 1.8 });
    c.fillStyle = ctx.eve ? 'rgba(66,42,80,.32)' : 'rgba(91,75,140,.24)';
    for (let q = 0; q < level.h; q++) for (let p = 0; p < level.w; p++) if (!level.mask || MASKS[level.mask].in((p + 0.5) / level.w, (q + 0.5) / level.h)) { c.beginPath(); c.arc(L.x + (p + 0.5) * L.k, L.y + (q + 0.5) * L.k, Math.max(1.2, L.k * 0.045), 0, 7); c.fill(); }
  }
  // the shape itself, cut from colored felt and stitched down
  function patch(c, strong) {
    const m = MASKS[level.mask];
    const N = 150;
    const w = L.k * level.w;
    const h = L.k * level.h;
    const grow = 0.012;
    const cut = document.createElement('canvas');
    cut.width = cut.height = N * 2;
    const q = cut.getContext('2d');
    for (let b = 0; b < N * 2; b++) for (let a = 0; a < N * 2; a++) if (m.in(((a + 0.5) / N / 2 - 0.5) * (1 - grow) + 0.5, ((b + 0.5) / N / 2 - 0.5) * (1 - grow) + 0.5)) q.fillRect(a, b, 1.02, 1.02);
    const tone = mix(ctx.eve ? '#cdbfa9' : '#f7eedc', m.felt, strong);
    const felt = still(w, h, o => {
      o.imageSmoothingQuality = 'high';
      o.drawImage(cut, 0, 0, w, h);
      o.globalCompositeOperation = 'source-in';
      o.fillStyle = tone;
      o.fillRect(0, 0, w, h);
      o.globalCompositeOperation = 'source-atop';
      o.beginPath();
      o.rect(0, 0, w, h);
      grain(o, 'felt', { scale: 0.4 });
      o.beginPath();
      o.rect(0, 0, w, h);
      puff(o, 0, 0, w, h, 0.8 * strong);
    });
    c.save();
    c.shadowColor = `rgba(50,24,44,${0.2 + 0.3 * strong})`;
    c.shadowBlur = 7 * c.dpr;
    c.shadowOffsetY = 2.5 * c.dpr;
    c.drawImage(felt, L.x, L.y, w, h);
    c.restore();
    // running stitches a little inside the edge
    const s = 0.5 / N;
    const edge = [];
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const f = (da, db) => m.in(((a + da) / N - 0.5) * 1.075 + 0.5, ((b + db) / N - 0.5) * 1.075 + 0.5);
      if (f(0.5, 0.5) && !(f(1.5, 0.5) && f(-0.5, 0.5) && f(0.5, 1.5) && f(0.5, -0.5))) edge.push([a / N + s, b / N + s]);
    }
    c.save();
    c.lineCap = 'round';
    c.lineWidth = 2;
    c.strokeStyle = lighter(tone, 0.55);
    const at = new Set();
    for (const [u, v] of edge) { // a stitch every few steps, laid along the edge
      const X = L.x + u * w;
      const Y = L.y + v * h;
      if ([...at].some(o => Math.hypot(o[0] - X, o[1] - Y) < 10)) continue;
      at.add([X, Y]);
      const near = edge.filter(e => Math.hypot(e[0] - u, e[1] - v) < 0.035);
      let xx = 0; let yy = 0; let xy = 0;
      for (const e of near) { const a = e[0] - u; const b = e[1] - v; xx += a * a; yy += b * b; xy += a * b; }
      const t = 0.5 * Math.atan2(2 * xy, xx - yy);
      c.beginPath();
      c.moveTo(X - Math.cos(t) * 2.8, Y - Math.sin(t) * 2.8);
      c.lineTo(X + Math.cos(t) * 2.8, Y + Math.sin(t) * 2.8);
      c.stroke();
    }
    c.restore();
  }

  const X = v => L.x + (v + 0.5) * L.k;
  const Y = v => L.y + (v + 0.5) * L.k;
  const along = (p, s) => { const k = Math.max(0, Math.min(Math.floor(s), p.length - 2)); const f = s - k; return [p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f]; };
  // the cord's line from tail to neck, with soft corners
  function line(c, i) {
    const p = paths[i];
    const from = slide[i];
    const to = from + level.arrows[i].cells.length - 1 - 0.1;
    const pts = [along(p, from)];
    for (let k = Math.floor(from) + 1; k < to; k++) pts.push(p[k]);
    pts.push(along(p, to));
    c.beginPath();
    c.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let k = 1; k < pts.length - 1; k++) {
      const [a, b, d] = [pts[k - 1], pts[k], pts[k + 1]];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const l2 = Math.hypot(d[0] - b[0], d[1] - b[1]) || 1;
      const r1 = Math.min(0.42, l1 * 0.5);
      const r2 = Math.min(0.42, l2 * 0.5);
      c.lineTo(X(b[0] - (b[0] - a[0]) / l1 * r1), Y(b[1] - (b[1] - a[1]) / l1 * r1));
      c.quadraticCurveTo(X(b[0]), Y(b[1]), X(b[0] + (d[0] - b[0]) / l2 * r2), Y(b[1] + (d[1] - b[1]) / l2 * r2));
    }
    const e = pts[pts.length - 1];
    c.lineTo(X(e[0]), Y(e[1]));
  }
  function head(c, i, grow = 0) {
    const [dx, dy] = DIRS[level.arrows[i].dir];
    const [hx, hy] = along(paths[i], slide[i] + level.arrows[i].cells.length - 1);
    const r = L.k * (0.33 + grow);
    const cx = X(hx) + dx * L.k * 0.1;
    const cy = Y(hy) + dy * L.k * 0.1;
    c.beginPath();
    c.moveTo(cx + dx * r, cy + dy * r);
    c.lineTo(cx - dx * r * 0.62 - dy * r * 0.98, cy - dy * r * 0.62 + dx * r * 0.98);
    c.lineTo(cx - dx * r * 0.36, cy - dy * r * 0.36);
    c.lineTo(cx - dx * r * 0.62 + dy * r * 0.98, cy - dy * r * 0.62 - dx * r * 0.98);
    c.closePath();
  }
  function rope(c, i, tint) {
    const w = L.k * 0.3;
    c.lineCap = c.lineJoin = 'round';
    line(c, i);
    c.save();
    c.translate(0, w * 0.3);
    c.strokeStyle = 'rgba(50,24,50,.24)';
    c.lineWidth = w * 1.05;
    c.stroke();
    head(c, i);
    c.fillStyle = 'rgba(50,24,50,.24)';
    c.lineWidth = L.k * 0.14;
    c.fill();
    c.stroke();
    c.restore();
    line(c, i);
    c.strokeStyle = darker(tint, 0.3);
    c.lineWidth = w;
    c.stroke();
    c.strokeStyle = tint;
    c.lineWidth = w * 0.76;
    c.stroke();
    c.save();
    c.lineCap = 'butt';
    c.setLineDash([w * 0.32, w * 0.32]);
    c.lineDashOffset = slide[i] * L.k; // the twist travels with the cord
    c.strokeStyle = lighter(tint, 0.34);
    c.globalAlpha *= 0.6;
    c.lineWidth = w * 0.4;
    c.stroke();
    c.restore();
    head(c, i);
    c.strokeStyle = darker(tint, 0.3);
    c.lineWidth = L.k * 0.15;
    c.stroke();
    c.fillStyle = c.strokeStyle = tint;
    c.lineWidth = L.k * 0.07;
    c.fill();
    c.stroke();
    head(c, i, -0.14);
    c.fillStyle = lighter(tint, 0.22);
    c.fill();
  }

  function draw(c, dt) {
    tick += dt;
    const share = out.length / level.arrows.length;
    c.drawImage(L.back ||= still(L.w, L.h, paintBack), 0, 0, L.w, L.h);
    if (level.mask && share > 0) {
      c.globalAlpha = share ** 1.4;
      c.drawImage(L.full ||= still(L.w, L.h, q => patch(q, 1)), 0, 0, L.w, L.h);
      c.globalAlpha = 1;
    }
    c.save(); // cords slide under the frame
    roundRect(c, L.x - EDGE, L.y - EDGE, L.k * level.w + EDGE * 2, L.k * level.h + EDGE * 2, 13);
    c.clip();
    level.arrows.forEach((a, i) => {
      if (gone.has(i) && !leaving.has(i)) return;
      if (nudge === i) {
        c.globalAlpha = 0.45 + 0.35 * Math.sin(tick * 7);
        c.lineCap = c.lineJoin = 'round';
        c.strokeStyle = c.fillStyle = '#ffc531';
        line(c, i); c.lineWidth = L.k * 0.66; c.stroke();
        head(c, i, 0.1); c.lineWidth = L.k * 0.3; c.stroke(); c.fill();
        c.globalAlpha = 1;
      }
      const tint = red[i] > 0.02 ? mix(TINTS[a.tint], '#e0332f', red[i]) : TINTS[a.tint];
      rope(c, i, tint);
    });
    level.arrows.forEach((a, i) => {
      const left = pinned(level, gone, i);
      const go = loose.get(i);
      if (!a.pin || (!left && go === undefined)) return;
      const mid = a.cells[Math.floor((a.cells.length - 1) / 2)];
      const r = Math.max(10, L.k * 0.36);
      const x = X(mid[0]) + (red[i] ? Math.sin(tick * 60) * 2 * red[i] : 0);
      const y = Y(mid[1]) - (go || 0) * L.k * 2;
      c.globalAlpha = 1 - (go || 0) ** 2;
      pin(c, x, y, r, '#f4e3c0', { lift: go || 0 });
      if (left) { c.fillStyle = '#4a2f4c'; c.font = `800 ${Math.round(r * 1.15)}px Figtree, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(left), x, y + r * 0.06); }
      c.globalAlpha = 1;
    });
    c.restore();
    const flying = fx.draw(c, dt);
    return nudge >= 0 || flying || red.some(v => v > 0.02);
  }

  function tap(i) {
    if (gone.has(i)) return false;
    if (nudge === i) nudge = -1;
    const left = pinned(level, gone, i);
    if (left) {
      streak = 0;
      ctx.play('bump');
      ctx.buzz(10);
      ctx.note(`Pinned. It comes loose after ${left} more ${left === 1 ? 'leaves' : 'leave'}.`);
      stage.tween({ dur: 0.35, on: t => { red[i] = 1 - t; } });
      return false;
    }
    const way = room(level, gone, i);
    if (way.free >= 0) {
      streak = 0;
      bumps++;
      ctx.play('bump');
      ctx.buzz(14);
      const far = way.free + 0.3;
      stage.tween({ dur: 0.1 + far * 0.035, fn: ease.line, on: t => { slide[i] = Math.sin(t * Math.PI) * far; red[i] = 1; if (t > 0.5) red[way.by] = 1; }, done: () => {
        slide[i] = 0;
        stage.tween({ dur: 0.2, on: t => { red[i] = red[way.by] = 1 - t; } });
      } });
      return false;
    }
    const held = level.arrows.map((_, q) => pinned(level, gone, q) > 0);
    gone.add(i);
    out.push(i);
    leaving.add(i);
    ctx.play('pop', streak++);
    ctx.play('whoosh');
    ctx.buzz(6);
    const len = level.arrows[i].cells.length;
    const [hx, hy] = level.arrows[i].cells[len - 1];
    const [dx, dy] = DIRS[level.arrows[i].dir];
    const edge = dx > 0 ? level.w - hx : dx < 0 ? hx + 1 : dy > 0 ? level.h - hy : hy + 1;
    const far = edge + len + 6;
    stage.tween({ dur: 0.32 + far * 0.016, fn: t => t * t * 0.7 + t * 0.3, on: t => { slide[i] = t * far; }, done: () => leaving.delete(i) });
    const wall = { x: dx > 0 ? L.x + L.k * level.w + 8 : dx < 0 ? L.x - 8 : X(hx), y: dy > 0 ? L.y + L.k * level.h + 8 : dy < 0 ? L.y - 8 : Y(hy) };
    const tint = TINTS[level.arrows[i].tint];
    stage.tween({ dur: 0.01, delay: 0.16 + edge * 0.012, done: () => fx.burst(wall.x, wall.y, { n: 7, kind: 'fuzz', colors: [tint, lighter(tint, 0.4)], speed: 130, size: 5, life: 0.6, aim: Math.atan2(-dy, -dx), spread: 2.4 }) });
    level.arrows.forEach((_, q) => {
      if (!held[q] || pinned(level, gone, q)) return;
      ctx.play('cork');
      loose.set(q, 0);
      stage.tween({ dur: 0.45, on: t => loose.set(q, t), done: () => loose.delete(q) });
    });
    ctx.progress(out.length / level.arrows.length);
    ctx.keep({ out, bumps });
    if (out.length === level.arrows.length) {
      ctx.play('big');
      for (let q = 0; q < 12; q++) fx.burst(L.x + Math.random() * L.k * level.w, L.y + Math.random() * L.k * level.h, { n: 3, colors: ['#ffffff', '#fff3bf', '#ffd257'], speed: 60, size: 9, life: 1.1 });
      ctx.win({ wait: level.mask ? 1300 : 800, ...(bumps === 0 ? { title: 'Not one bump!' } : {}) });
    }
    return true;
  }

  const openOnes = () => level.arrows.map((_, i) => i).filter(i => !gone.has(i) && !pinned(level, gone, i) && room(level, gone, i).free < 0);

  const stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    tap(p) {
      let best = -1;
      let near = 0.85;
      level.arrows.forEach((a, i) => {
        if (gone.has(i)) return;
        for (const [x, y] of a.cells) {
          const d = Math.hypot((p.x - L.x) / L.k - x - 0.5, (p.y - L.y) / L.k - y - 0.5);
          if (d < near) { near = d; best = i; }
        }
      });
      if (best >= 0) { ctx.note(''); tap(best); }
    },
  });
  const undress = whenDressed(() => { L.back = L.full = null; stage.wake(); });
  if (level.arrows.some(a => a.pin)) ctx.twist('arrows-pin', 'Pinned down', 'The number on a pin says how many other arrows must leave before it comes loose.');
  ctx.progress(out.length / level.arrows.length);
  if (ctx.level === 1 && !out.length) ctx.note('Tap an arrow with a clear way out.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: () => {
      if (!out.length) return ctx.toast('Nothing to undo yet.');
      const i = out.pop();
      stage.tweens.clear();
      leaving.clear();
      loose.clear();
      red.fill(0);
      slide.fill(0);
      gone = new Set(out);
      ctx.progress(out.length / level.arrows.length);
      ctx.keep({ out, bumps });
      stage.wake();
      return i;
    } },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { const o = openOnes(); nudge = o.length ? o[Math.floor(Math.random() * o.length)] : -1; stage.wake(); } },
  ]);
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { const [i] = openOnes(); return i === undefined ? false : tap(i); }, left: () => level.arrows.length - out.length, aim: () => { const [i] = openOnes(); if (i === undefined) return null; const [x, y] = level.arrows[i].cells[0]; return [[{ x: X(x), y: Y(y) }]]; }, pins: () => level.arrows.map((_, i) => pinned(level, gone, i)).filter(Boolean) } };
}
