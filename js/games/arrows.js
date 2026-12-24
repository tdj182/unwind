// Arrow Out: tap an arrow, it slithers off the page head first.
import { makeLevel, room, DIRS } from '../logic/arrows.js';
import { Stage, clamp, ease, roundRect, darker } from '../core/stage.js';

const TINTS = ['#5b4bb7', '#d8527c', '#2f8f9d', '#e08a2c', '#3f7fd0', '#4a9b5e'];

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
  const L = {};

  // the arrow's path carried on past its head, off the page
  const paths = level.arrows.map(a => {
    const [dx, dy] = DIRS[a.dir];
    const pts = a.cells.map(c => c.slice());
    let [x, y] = pts[pts.length - 1];
    for (let i = 0; i < level.w + level.h + a.cells.length + 4; i++) { x += dx; y += dy; pts.push([x, y]); }
    return pts;
  });

  function layout(w, h) {
    L.k = Math.min((w - 34) / level.w, (h - 30) / level.h, 52);
    L.x = (w - L.k * level.w) / 2;
    L.y = (h - L.k * level.h) / 2;
  }

  function trace(c, i, wide, color) {
    const a = level.arrows[i];
    const p = paths[i];
    const at = s => {
      const k = Math.min(Math.floor(s), p.length - 2);
      const f = s - k;
      return [p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f];
    };
    const X = v => L.x + (v + 0.5) * L.k;
    const Y = v => L.y + (v + 0.5) * L.k;
    const from = slide[i];
    const to = from + a.cells.length - 1;
    const [dx, dy] = DIRS[a.dir];
    const [hx, hy] = at(to);
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = wide;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(X(at(from)[0]), Y(at(from)[1]));
    for (let k = Math.floor(from) + 1; k < to; k++) c.lineTo(X(p[k][0]), Y(p[k][1]));
    c.lineTo(X(hx - dx * 0.12), Y(hy - dy * 0.12));
    c.stroke();
    // head
    const r = L.k * 0.3;
    const grow = (wide - L.k * 0.27) * 0.5;
    c.lineWidth = Math.max(2, L.k * 0.12 + grow * 2);
    c.beginPath();
    const cx = X(hx) + dx * r * 0.25;
    const cy = Y(hy) + dy * r * 0.25;
    c.moveTo(cx + dx * r, cy + dy * r);
    c.lineTo(cx - dx * r * 0.7 - dy * r, cy - dy * r * 0.7 + dx * r);
    c.lineTo(cx - dx * r * 0.7 + dy * r, cy - dy * r * 0.7 - dx * r);
    c.closePath();
    c.fill();
    c.stroke();
  }

  function draw(c, dt) {
    tick += dt;
    c.fillStyle = 'rgba(42,36,68,.12)';
    roundRect(c, L.x - 13, L.y - 9, L.k * level.w + 26, L.k * level.h + 26, 20);
    c.fill();
    c.fillStyle = '#fffdf8';
    roundRect(c, L.x - 13, L.y - 13, L.k * level.w + 26, L.k * level.h + 26, 20);
    c.fill();
    c.fillStyle = 'rgba(91,75,183,.2)';
    for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) { c.beginPath(); c.arc(L.x + (x + 0.5) * L.k, L.y + (y + 0.5) * L.k, 1.8, 0, 7); c.fill(); }
    let busy = nudge >= 0;
    level.arrows.forEach((a, i) => {
      if (gone.has(i) && !leaving.has(i)) return;
      const tint = red[i] > 0.02 ? '#d9413d' : TINTS[a.tint];
      const glow = nudge === i ? 0.5 + 0.5 * Math.sin(tick * 7) : 0;
      if (glow) { c.globalAlpha = 0.25 + glow * 0.35; trace(c, i, L.k * 0.62, '#ffc94d'); c.globalAlpha = 1; }
      trace(c, i, L.k * 0.27, leaving.has(i) ? tint : darker(tint, 0.05));
    });
    return busy;
  }

  function tap(i) {
    if (gone.has(i)) return false;
    if (nudge === i) nudge = -1;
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
    ctx.progress(out.length / level.arrows.length);
    ctx.keep({ out, bumps });
    if (out.length === level.arrows.length) ctx.win({ wait: 700, ...(bumps === 0 ? { title: 'Not one bump!' } : {}) });
    return true;
  }

  const openOnes = () => level.arrows.map((_, i) => i).filter(i => !gone.has(i) && room(level, gone, i).free < 0);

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
  ctx.progress(out.length / level.arrows.length);
  if (ctx.level === 1 && !out.length) ctx.note('Tap an arrow with a clear way out.');
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: () => {
      if (!out.length) return ctx.toast('Nothing to undo yet.');
      const i = out.pop();
      stage.tweens.clear();
      leaving.clear();
      slide.fill(0);
      gone = new Set(out);
      ctx.progress(out.length / level.arrows.length);
      ctx.keep({ out, bumps });
      stage.wake();
      return i;
    } },
    { id: 'hint', icon: 'hint', label: 'Hint', run: () => { const o = openOnes(); nudge = o.length ? o[Math.floor(Math.random() * o.length)] : -1; stage.wake(); } },
  ]);
  return { destroy: () => stage.destroy(), test: { step: () => { const [i] = openOnes(); return i === undefined ? false : tap(i); }, left: () => level.arrows.length - out.length, clamp } };
}
