// Pour: bottles tip, and the drink inside stays level.
import { makeLevel, canPour, pour, solve, solved, finished, run, DEPTH } from '../logic/pour.js';
import { planner } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect, lighter } from '../core/stage.js';

const INKS = ['#e84a6f', '#3e8fe0', '#ffc93c', '#4fb477', '#8f63d6', '#f58634', '#5fd0d6', '#f79ac0', '#8a5a3c', '#b6d94c', '#34427d', '#b9b4cc'];

// Clip a polygon to the part below a level line.
function below(poly, y) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (a[1] >= y) out.push(a);
    if ((a[1] >= y) !== (b[1] >= y)) { const t = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, y]); }
  }
  return out;
}
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]; const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };

export function start(ctx) {
  const level = makeLevel(ctx.level);
  let tubes = ctx.saved?.tubes || level.tubes.map(t => t.slice());
  let extra = ctx.saved?.extra || 0;
  let past = [];
  let picked = -1;
  let lift = [];
  let hinted = null;
  let hintedMove = null;
  let tick = 0;
  let act = null; // the pour being shown
  let queue = [];
  let shake = { i: -1, t: 0 };
  const caps = new Map(); // corks dropping onto finished bottles
  const L = {};
  const plan = planner(ts => solve(ts, 30000));

  function layout(w, h) {
    const n = tubes.length;
    let best = null;
    for (let rows = 1; rows <= 4; rows++) {
      const cols = Math.ceil(n / rows);
      const bw = Math.min((w - 24) / (cols * 1.42), (h - 30) / (rows * 4.75), 58);
      if (!best || bw > best.bw) best = { rows, cols, bw };
    }
    L.w = best.bw;
    L.h = best.bw * 3.5;
    const gapY = Math.min(L.w * 1.3, (h - best.rows * L.h) / (best.rows + 0.7));
    L.at = tubes.map((_, i) => {
      const row = Math.floor(i / best.cols);
      const inRow = Math.min(best.cols, n - row * best.cols);
      const col = i - row * best.cols;
      return { x: w / 2 + (col - (inRow - 1) / 2) * L.w * 1.42, y: (h - best.rows * L.h - (best.rows - 1) * gapY) / 2 + row * (L.h + gapY) + L.w * 0.25 };
    });
    lift = tubes.map((_, i) => (i === picked ? 1 : 0));
  }

  function shape(c) { // bottle outline around its own top center
    const w = L.w;
    const h = L.h;
    c.beginPath();
    c.moveTo(-w / 2, 0);
    c.lineTo(-w / 2, h - w / 2);
    c.arc(0, h - w / 2, w / 2, Math.PI, 0, true);
    c.lineTo(w / 2, 0);
  }

  // layers: [{ c, n }] from the bottom, n in quarter bottles, may be a fraction
  function bottle(c, x, y, tilt, layers, { done = 0, glow = 0 } = {}) {
    const w = L.w;
    const h = L.h;
    c.save();
    c.translate(x, y);
    if (glow) { c.fillStyle = `rgba(255,255,255,${glow * 0.9})`; c.save(); c.rotate(tilt); shape(c); c.lineWidth = 14; c.strokeStyle = c.fillStyle; c.stroke(); c.restore(); }
    c.save();
    c.rotate(tilt);
    shape(c);
    c.fillStyle = 'rgba(255,255,255,.62)';
    c.fill();
    c.clip();
    c.rotate(-tilt);
    // the inside as a leaning box, sliced by level lines
    const cs = Math.cos(tilt);
    const sn = Math.sin(tilt);
    const spin = ([a, b]) => [a * cs - b * sn, a * sn + b * cs];
    const box = [[-w / 2, h * 0.09], [w / 2, h * 0.09], [w / 2, h], [-w / 2, h]].map(spin);
    const full = area(box);
    const lo = Math.min(...box.map(p => p[1]));
    const hi = Math.max(...box.map(p => p[1]));
    const total = layers.reduce((t, l) => t + l.n, 0);
    let fill = total;
    for (let i = layers.length - 1; i >= 0; i--) {
      const want = fill / DEPTH * full;
      let a = lo;
      let b = hi;
      for (let k = 0; k < 16; k++) { const m = (a + b) / 2; if (area(below(box, m)) > want) a = m; else b = m; }
      const ink = INKS[level.tints[layers[i].c]];
      c.fillStyle = ink;
      c.fillRect(-h * 1.3, a, h * 2.6, h * 2.6);
      if (i === layers.length - 1) { c.fillStyle = lighter(ink, 0.35); c.fillRect(-h * 1.3, a, h * 2.6, Math.max(2.5, w * 0.07)); }
      fill -= layers[i].n;
    }
    c.rotate(tilt);
    c.fillStyle = 'rgba(255,255,255,.28)';
    roundRect(c, -w * 0.36, h * 0.1, w * 0.13, h * 0.68, w * 0.065);
    c.fill();
    c.restore();
    c.rotate(tilt);
    shape(c);
    c.lineWidth = Math.max(2.5, w * 0.07);
    c.strokeStyle = '#3b2f56';
    c.lineJoin = 'round';
    c.stroke();
    c.beginPath();
    c.lineCap = 'round';
    c.lineWidth = Math.max(4, w * 0.13);
    c.moveTo(-w * 0.53, 0);
    c.lineTo(w * 0.53, 0);
    c.stroke();
    if (done > 0) {
      const dy = -(1 - done) * w * 0.9;
      c.globalAlpha = clamp(done * 1.6, 0, 1);
      c.fillStyle = '#c98f4e';
      roundRect(c, -w * 0.33, dy - w * 0.34, w * 0.66, w * 0.5, w * 0.12);
      c.fill();
      c.fillStyle = '#e2b277';
      roundRect(c, -w * 0.33, dy - w * 0.34, w * 0.66, w * 0.15, w * 0.07);
      c.fill();
    }
    c.restore();
  }

  const layersOf = t => { const out = []; for (const q of t) { if (out.length && out[out.length - 1].c === q) out[out.length - 1].n++; else out.push({ c: q, n: 1 }); } return out; };

  function draw(c, dt) {
    tick += dt;
    if (shake.t > 0) shake.t = Math.max(0, shake.t - dt);
    const order = tubes.map((_, i) => i).filter(i => !act || i !== act.i);
    if (act) order.push(act.i);
    for (const i of order) {
      const home = L.at[i];
      let x = home.x + (shake.i === i ? Math.sin(shake.t * 50) * shake.t * 22 : 0);
      let y = home.y - (lift[i] || 0) * L.w * 0.5;
      let tilt = 0;
      let layers = layersOf(tubes[i]);
      if (act && i === act.i) {
        const to = L.at[act.j];
        const side = act.side;
        // the lip hangs over the other bottle's middle
        const lean = side * lerp(0.95, 1.5, act.flow) * act.move;
        const lipX = side * L.w * 0.5;
        const px = to.x - (lipX * Math.cos(lean));
        const py = to.y - L.w * 0.42 - lipX * Math.sin(lean);
        x = lerp(home.x, px, act.move);
        y = lerp(home.y - L.w * 0.5, py, act.move);
        tilt = lean;
        layers = layersOf(act.before);
        const top = layers[layers.length - 1];
        top.n -= act.count * act.flow;
        if (act.flow > 0.02 && act.flow < 0.98) {
          c.strokeStyle = INKS[level.tints[top.c]];
          c.lineWidth = L.w * 0.15;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(to.x, to.y - L.w * 0.36);
          const level_ = act.under.length + act.count * act.flow;
          c.lineTo(to.x, to.y + L.h * (1 - 0.91 * level_ / DEPTH) - 2);
          c.stroke();
        }
      } else if (act && i === act.j) {
        layers = layersOf(act.under);
        const ink = act.before[act.before.length - 1];
        const n = act.count * act.flow;
        if (n > 0) { if (layers.length && layers[layers.length - 1].c === ink) layers[layers.length - 1].n += n; else layers.push({ c: ink, n }); }
      }
      const glow = hinted && (hinted[0] === i || hinted[1] === i) ? 0.5 + 0.5 * Math.sin(tick * 6 - (hinted[1] === i ? 1.4 : 0)) : 0;
      bottle(c, x, y, tilt, layers, { done: act && (act.i === i || act.j === i) ? 0 : caps.get(i) ?? (finished(tubes[i]) ? 1 : 0), glow });
    }
    return shake.t > 0 || !!hinted;
  }

  const setLift = (i, to) => { const from = lift[i] || 0; stage.tween({ dur: 0.14, on: t => { lift[i] = lerp(from, to, t); } }); };

  function press(i) {
    if (act) { queue.push(i); return; }
    hinted = null;
    ctx.note('');
    if (picked < 0) {
      if (!tubes[i].length || finished(tubes[i])) { shake = { i, t: 0.25 }; stage.wake(); return; }
      picked = i;
      setLift(i, 1);
      ctx.play('pick');
      return;
    }
    if (picked === i) { setLift(i, 0); picked = -1; ctx.play('tap'); return; }
    if (!canPour(tubes[picked], tubes[i])) {
      setLift(picked, 0);
      if (tubes[i].length && !finished(tubes[i])) { picked = i; setLift(i, 1); ctx.play('pick'); } else { shake = { i, t: 0.25 }; picked = -1; ctx.play('bump'); }
      return;
    }
    go(picked, i);
  }

  async function go(i, j) {
    const before = tubes[i].slice();
    const under = tubes[j].slice();
    past.push({ tubes: tubes.map(t => t.slice()) });
    const next = pour(tubes, i, j);
    const idea = hintedMove;
    if (idea?.next && idea.next[0] === i && idea.next[1] === j) idea.follow(next.tubes);
    hintedMove = null;
    act = { i, j, before, under, count: next.count, move: 0, flow: 0, side: L.at[i].x <= L.at[j].x && L.at[j].x > 60 ? 1 : -1 };
    if (L.at[i].x === L.at[j].x) act.side = L.at[j].x > stage.w / 2 ? 1 : -1;
    const me = act;
    picked = -1;
    lift[i] = 0;
    tubes = next.tubes;
    ctx.keep({ tubes, extra });
    await stage.tween({ dur: 0.24, fn: ease.inOut, on: t => { me.move = t; } });
    const dur = 0.16 + next.count * 0.13;
    ctx.play('pour', dur);
    await stage.tween({ dur, fn: ease.line, on: t => { me.flow = t; } });
    await stage.tween({ dur: 0.2, fn: ease.inOut, on: t => { me.move = 1 - t; } });
    if (act !== me) return;
    act = null;
    if (finished(tubes[j]) && !finished(under)) {
      ctx.play('match');
      ctx.buzz(14);
      caps.set(j, 0);
      stage.tween({ dur: 0.3, fn: ease.out, on: t => caps.set(j, t), done: () => { caps.delete(j); ctx.play('drop'); } });
    }
    ctx.progress(tubes.filter(finished).length / level.colors);
    if (solved(tubes)) { ctx.win({ wait: 600 }); return; }
    if (!queue.length && !tubes.some((a, x) => !finished(a) && tubes.some((b, y) => x !== y && canPour(a, b) && !(b.length === 0 && run(a) === a.length)))) {
      ctx.stuck({ text: 'No pour is left that helps.', buttons: [{ label: 'Undo', main: true, run: undo }, ...(extra < 3 ? [{ label: 'Add a bottle', run: addBottle }] : [])] });
    }
    if (queue.length) press(queue.shift());
  }

  function undo() {
    const p = past.pop();
    if (!p) return ctx.toast('Nothing to undo yet.');
    act = null;
    queue = [];
    picked = -1;
    hinted = null;
    caps.clear();
    stage.tweens.clear();
    tubes = p.tubes;
    while (tubes.length < level.tubes.length + extra) tubes.push([]);
    lift = tubes.map(() => 0);
    ctx.keep({ tubes, extra });
    ctx.progress(tubes.filter(finished).length / level.colors);
    stage.wake();
  }
  function addBottle() {
    if (act) return;
    if (extra >= 3) return ctx.toast('That is plenty of bottles.');
    extra++;
    tubes.push([]);
    ctx.keep({ tubes, extra });
    ctx.play('pop', 5);
    stage.fit();
  }

  const stage = new Stage(ctx.stageEl, {
    size: layout, draw,
    tap(p) {
      let best = -1;
      let near = Infinity;
      L.at.forEach((a, i) => { const d = Math.hypot((p.x - a.x) * 1.6, p.y - a.y - L.h / 2); if (Math.abs(p.x - a.x) < L.w * 0.72 && p.y > a.y - L.w * 0.8 && p.y < a.y + L.h + L.w * 0.4 && d < near) { near = d; best = i; } });
      if (best >= 0) press(best);
    },
  });
  ctx.progress(tubes.filter(finished).length / level.colors);
  if (ctx.level === 1) ctx.note('Tap a bottle, then tap where to pour it.');
  function hint() {
    if (act) return;
    const idea = plan(tubes);
    if (!idea.next) return ctx.toast('No way through from here. Undo a few, or add a bottle.');
    if (picked >= 0) { setLift(picked, 0); picked = -1; }
    hinted = idea.next;
    hintedMove = idea;
    stage.wake();
  }
  ctx.tools([
    { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
    { id: 'hint', icon: 'hint', label: 'Hint', run: hint },
    { id: 'bottle', icon: 'plus', label: 'Add bottle', run: addBottle },
  ]);
  return { destroy: () => stage.destroy(), test: { step: () => { if (act) return false; const p = plan(tubes); if (!p.next) return false; hintedMove = p; go(...p.next); return true; }, left: () => (solved(tubes) ? 0 : 1), at: () => L.at.map(a => ({ x: a.x, y: a.y + L.h / 2, n: tubes.length })) } };
}
