// Pour: bottles tip, and the drink inside stays level.
import { makeLevel, canPour, pour, solve, solved, finished, run, DEPTH } from '../logic/pour.js';
import { planner } from '../core/rng.js';
import { Stage, clamp, lerp, ease, roundRect } from '../core/stage.js';
import { still, grain, shaded, plank, whenDressed, lighter, darker } from '../core/skin.js';
import { Fx } from '../core/fx.js';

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
  const level = makeLevel(ctx.level, ctx.tricky);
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
  // how many layers from the bottom are still a secret, bottle by bottle
  const dark = ctx.saved?.dark || tubes.map(t => (level.hidden && t.length ? t.length - run(t) : 0));
  const caps = new Map(); // corks dropping onto finished bottles
  const shine = new Map(); // layers just come to light
  const fx = new Fx();
  const VEIL = ctx.eve ? '#4b4260' : '#8d84a3';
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
    L.sw = w;
    L.sh = h;
    L.back = L.glass = L.front = L.cork = null;
    L.rows = best.rows;
    const gapY = Math.min(L.w * 1.3, (h - best.rows * L.h) / (best.rows + 0.7));
    L.cols = best.cols;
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
    const r = w * 0.3;
    c.beginPath();
    c.moveTo(-w / 2, 0);
    c.lineTo(-w / 2, h - r);
    c.quadraticCurveTo(-w / 2, h, -w / 2 + r, h);
    c.lineTo(w / 2 - r, h);
    c.quadraticCurveTo(w / 2, h, w / 2, h - r);
    c.lineTo(w / 2, 0);
  }
  // shelves, one for each row of bottles
  function paintBack(c) {
    const x = 7;
    const w = L.sw - 14;
    for (let q = 0; q < L.rows; q++) {
      const a = L.at[Math.min(q * L.cols, L.at.length - 1)];
      const y = a.y + L.h;
      const t = Math.max(11, L.w * 0.26);
      for (const bx of [w * 0.16, w * 0.84]) { // brackets
        c.beginPath();
        c.moveTo(x + bx - 5, y + t - 2);
        c.lineTo(x + bx + 5, y + t - 2);
        c.lineTo(x + bx + 5, y + t + L.w * 0.3);
        c.quadraticCurveTo(x + bx, y + t + L.w * 0.42, x + bx - 5, y + t + L.w * 0.3);
        c.closePath();
        shaded(c, ctx.eve ? '#4d352f' : '#8a5a3b', { blur: 7, dy: 3, alpha: 0.3 });
      }
      plank(c, x, y - 1, w, t, { r: 5, tone: ctx.eve ? '#80573f' : '#c58d58', shadow: 1.5 });
      L.at.slice(q * L.cols, (q + 1) * L.cols).forEach(o => { // where each bottle stands
        const g = c.createRadialGradient(0, 0, 0, 0, 0, L.w * 0.62);
        g.addColorStop(0, 'rgba(50,20,24,.5)');
        g.addColorStop(1, 'rgba(50,20,24,0)');
        c.save(); c.translate(o.x + L.w * 0.05, y + 1.5); c.scale(1, 0.14); c.fillStyle = g; c.beginPath(); c.arc(0, 0, L.w * 0.62, 0, 7); c.fill(); c.restore();
      });
    }
  }
  // the bottle itself: what is behind the drink, and what is in front of it
  const PAD = 12;
  const pane = paint => still(L.w + PAD * 2, L.h + PAD * 2, c => { c.translate(PAD + L.w / 2, PAD); paint(c); });
  const put = (c, cv) => c.drawImage(cv, -L.w / 2 - PAD, -PAD, L.w + PAD * 2, L.h + PAD * 2);
  function paintGlass(c) {
    const w = L.w;
    shape(c);
    c.fillStyle = ctx.eve ? 'rgba(196,206,240,.2)' : 'rgba(255,255,255,.5)';
    c.fill();
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(70,90,140,.3)');
    g.addColorStop(0.24, 'rgba(255,255,255,.12)');
    g.addColorStop(0.76, 'rgba(255,255,255,.12)');
    g.addColorStop(1, 'rgba(70,90,140,.36)');
    c.fillStyle = g;
    c.fill();
  }
  function paintFront(c) {
    const w = L.w;
    const h = L.h;
    c.save();
    shape(c);
    c.clip();
    let g = c.createLinearGradient(-w / 2, 0, w / 2, 0); // round, so darker toward the sides
    g.addColorStop(0, 'rgba(30,14,60,.42)');
    g.addColorStop(0.13, 'rgba(30,14,60,.08)');
    g.addColorStop(0.3, 'rgba(255,255,255,.12)');
    g.addColorStop(0.62, 'rgba(30,14,60,0)');
    g.addColorStop(0.88, 'rgba(30,14,60,.14)');
    g.addColorStop(1, 'rgba(30,14,60,.46)');
    c.fillStyle = g;
    c.fillRect(-w, -4, w * 2, h + 8);
    g = c.createLinearGradient(0, h * 0.8, 0, h); // thick at the foot
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.75, 'rgba(30,14,60,.2)');
    g.addColorStop(1, 'rgba(255,255,255,.35)');
    c.fillStyle = g;
    c.fillRect(-w, h * 0.8, w * 2, h * 0.2 + 2);
    g = c.createLinearGradient(0, h * 0.05, 0, h * 0.85);
    g.addColorStop(0, 'rgba(255,255,255,.85)');
    g.addColorStop(0.6, 'rgba(255,255,255,.4)');
    g.addColorStop(1, 'rgba(255,255,255,.08)');
    c.fillStyle = g;
    roundRect(c, -w * 0.37, h * 0.07, w * 0.12, h * 0.74, w * 0.06);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.34)';
    roundRect(c, w * 0.32, h * 0.2, w * 0.05, h * 0.52, w * 0.025);
    c.fill();
    c.restore();
    shape(c);
    c.lineJoin = c.lineCap = 'round';
    c.lineWidth = Math.max(2, w * 0.055);
    c.strokeStyle = ctx.eve ? 'rgba(206,214,250,.62)' : 'rgba(74,84,140,.62)';
    c.stroke();
    // rolled lip
    g = c.createLinearGradient(-w * 0.56, 0, w * 0.56, 0);
    g.addColorStop(0, '#8f9ccb');
    g.addColorStop(0.22, '#ffffff');
    g.addColorStop(0.6, '#cfd8f2');
    g.addColorStop(1, '#7f8cbe');
    c.fillStyle = g;
    roundRect(c, -w * 0.57, -w * 0.075, w * 1.14, w * 0.17, w * 0.085);
    c.fill();
    c.strokeStyle = 'rgba(60,66,120,.45)';
    c.lineWidth = 1.2;
    c.stroke();
  }
  function paintCork(c) { // on a square twice as wide as the bottle
    const w = L.w;
    c.translate(w, w);
    const g = c.createLinearGradient(-w * 0.35, 0, w * 0.35, 0);
    g.addColorStop(0, '#a56f3c');
    g.addColorStop(0.3, '#e0ae74');
    g.addColorStop(1, '#a0683a');
    c.beginPath();
    c.moveTo(-w * 0.41, -w * 0.4); c.lineTo(w * 0.41, -w * 0.4); c.lineTo(w * 0.36, w * 0.22); c.lineTo(-w * 0.36, w * 0.22); c.closePath();
    shaded(c, '#a56f3c', { blur: 5, dy: 2, alpha: 0.35 });
    c.fillStyle = g;
    c.fill();
    grain(c, 'felt', { scale: 0.3, alpha: 0.9 });
    c.fillStyle = 'rgba(92,50,22,.5)';
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc((((i * 37) % 60) / 60 - 0.5) * w * 0.66, (((i * 23) % 50) / 50 - 0.7) * w * 0.52, w * 0.018 + (i % 3) * 0.5, 0, 7); c.fill(); }
    c.fillStyle = '#edc592';
    c.beginPath(); c.ellipse(0, -w * 0.4, w * 0.41, w * 0.085, 0, 0, 7); c.fill();
  }

  // layers: [{ c, n }] from the bottom, n in quarter bottles, may be a fraction
  function bottle(c, x, y, tilt, layers, { done = 0, glow = 0, slosh = 0, i = -1 } = {}) {
    const w = L.w;
    const h = L.h;
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    if (glow) { shape(c); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 15; c.strokeStyle = `rgba(255,205,70,${glow * 0.85})`; c.stroke(); }
    put(c, L.glass ||= pane(paintGlass));
    c.save();
    shape(c);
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
    let fill = layers.reduce((t, l) => t + l.n, 0);
    const flat = Math.abs(tilt) < 0.03;
    for (let q = layers.length - 1; q >= 0; q--) {
      const want = fill / DEPTH * full;
      let a = lo;
      let b = hi;
      for (let k = 0; k < 16; k++) { const m = (a + b) / 2; if (area(below(box, m)) > want) a = m; else b = m; }
      const l = layers[q];
      const ink = l.c < 0 ? VEIL : INKS[level.tints[l.c]];
      const top = q === layers.length - 1;
      const g = c.createLinearGradient(0, a, 0, a + h * 0.23 * l.n + 1);
      g.addColorStop(0, lighter(ink, l.c < 0 ? 0.04 : 0.12));
      g.addColorStop(1, darker(ink, 0.12));
      c.fillStyle = g;
      if (flat) {
        // seen a little from above: each layer's edge bows down, the top one shows its surface
        const e = w * 0.1;
        c.beginPath();
        c.moveTo(-w, a);
        c.quadraticCurveTo(0, a + e * 1.4 + slosh * w * 0.12, w, a);
        c.lineTo(w, h + 4);
        c.lineTo(-w, h + 4);
        c.fill();
        if (top) {
          c.fillStyle = darker(ink, 0.06);
          c.fillRect(-w, a, w * 2, e * 0.7);
          c.fillStyle = lighter(ink, 0.34);
          c.beginPath(); c.ellipse(0, a + slosh * 2, w * 0.49, e, slosh * 0.12, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,.35)';
          c.beginPath(); c.ellipse(-w * 0.12, a - e * 0.2 + slosh * 2, w * 0.2, e * 0.34, 0, 0, 7); c.fill();
        }
      } else {
        c.fillRect(-h * 1.3, a, h * 2.6, h * 2.6);
        if (top) { c.fillStyle = lighter(ink, 0.36); c.fillRect(-h * 1.3, a, h * 2.6, Math.max(2.5, w * 0.08)); }
      }
      if (l.c < 0) for (let k = 0; k < l.n; k++) {
        const v = (l.from + k + 0.5) / DEPTH;
        const [mx, my] = spin([0, h * (1 - 0.91 * v) + w * 0.04]);
        c.fillStyle = 'rgba(255,255,255,.72)';
        c.font = `800 ${Math.round(w * 0.5)}px Figtree, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('?', mx, my);
      }
      const lit = shine.get(i);
      if (top && lit > 0) { c.fillStyle = `rgba(255,255,255,${lit * 0.6})`; c.fillRect(-w, a, w * 2, h * 0.23 * l.n); }
      fill -= l.n;
    }
    c.restore();
    put(c, L.front ||= pane(paintFront));
    if (done > 0) {
      const dy = -(1 - done) * w * 0.9;
      c.globalAlpha = clamp(done * 1.6, 0, 1);
      c.drawImage(L.cork ||= still(w * 2, w * 2, paintCork), -w, dy - w * 0.97, w * 2, w * 2);
      c.globalAlpha = 1;
    }
    c.restore();
  }

  const layersOf = (t, secret = 0) => { const out = []; t.forEach((q, k) => { const ink = k < secret ? -1 : q; if (out.length && out[out.length - 1].c === ink) out[out.length - 1].n++; else out.push({ c: ink, n: 1, from: k }); }); return out; };

  function draw(c, dt) {
    tick += dt;
    c.drawImage(L.back ||= still(L.sw, L.sh, paintBack), 0, 0, L.sw, L.sh);
    if (shake.t > 0) shake.t = Math.max(0, shake.t - dt);
    const order = tubes.map((_, i) => i).filter(i => !act || i !== act.i);
    if (act) order.push(act.i);
    for (const i of order) {
      const home = L.at[i];
      let x = home.x + (shake.i === i ? Math.sin(shake.t * 50) * shake.t * 22 : 0);
      let y = home.y - (lift[i] || 0) * L.w * 0.5;
      let tilt = 0;
      let layers = layersOf(tubes[i], dark[i]);
      let slosh = 0;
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
        layers = layersOf(act.before, act.dark);
        const top = layers[layers.length - 1];
        top.n -= act.count * act.flow;
        if (act.flow > 0.02 && act.flow < 0.98) {
          const ink = INKS[level.tints[top.c]];
          const deep = act.under.length + act.count * act.flow;
          const foot = to.y + L.h * (1 - 0.91 * deep / DEPTH);
          c.lineCap = 'round';
          for (const [wide, tone, off] of [[0.16, darker(ink, 0.1), 0], [0.1, ink, 0], [0.035, lighter(ink, 0.5), -0.025]]) {
            c.strokeStyle = tone;
            c.lineWidth = L.w * wide * (1 - 0.4 * act.flow ** 4);
            c.beginPath();
            c.moveTo(to.x + off * L.w - side * L.w * 0.03, to.y - L.w * 0.4);
            c.quadraticCurveTo(to.x + off * L.w + Math.sin(tick * 30) * 0.7, to.y, to.x + off * L.w, foot - 2);
            c.stroke();
          }
          if (Math.random() < 0.5) fx.burst(to.x, foot, { n: 1, kind: 'dot', colors: [lighter(ink, 0.45)], speed: 60, size: 2.6, life: 0.4, gravity: 260, aim: -1.57, spread: 1.6 });
        }
      } else if (act && i === act.j) {
        layers = layersOf(act.under, dark[i]);
        slosh = Math.sin(tick * 16) * Math.sin(act.flow * Math.PI);
        const ink = act.before[act.before.length - 1];
        const n = act.count * act.flow;
        if (n > 0) { if (layers.length && layers[layers.length - 1].c === ink) layers[layers.length - 1].n += n; else layers.push({ c: ink, n }); }
      }
      const glow = hinted && (hinted[0] === i || hinted[1] === i) ? 0.5 + 0.5 * Math.sin(tick * 6 - (hinted[1] === i ? 1.4 : 0)) : 0;
      bottle(c, x, y, tilt, layers, { done: act && (act.i === i || act.j === i) ? 0 : caps.get(i) ?? (finished(tubes[i]) ? 1 : 0), glow, slosh, i });
    }
    const flying = fx.draw(c, dt);
    return shake.t > 0 || !!hinted || flying;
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
    act = { i, j, before, under, dark: dark[i], count: next.count, move: 0, flow: 0, side: L.at[i].x <= L.at[j].x && L.at[j].x > 60 ? 1 : -1 };
    if (L.at[i].x === L.at[j].x) act.side = L.at[j].x > stage.w / 2 ? 1 : -1;
    // a tipped bottle is long: tip it from the side where it stays in view
    const spare = d => (d > 0 ? L.at[j].x : stage.w - L.at[j].x) - L.h * 0.95;
    if (spare(act.side) < 0 && spare(-act.side) > spare(act.side)) act.side = -act.side;
    const me = act;
    picked = -1;
    lift[i] = 0;
    tubes = next.tubes;
    const known = Math.min(dark[i], tubes[i].length - run(tubes[i]));
    const fresh = known < dark[i];
    dark[i] = known;
    ctx.keep({ tubes, extra, dark });
    await stage.tween({ dur: 0.24, fn: ease.inOut, on: t => { me.move = t; } });
    const dur = 0.16 + next.count * 0.13;
    ctx.play('pour', dur);
    await stage.tween({ dur, fn: ease.line, on: t => { me.flow = t; } });
    await stage.tween({ dur: 0.2, fn: ease.inOut, on: t => { me.move = 1 - t; } });
    if (act !== me) return;
    act = null;
    if (fresh) { ctx.play('coin', 2); stage.tween({ dur: 0.5, on: t => shine.set(i, 1 - t), done: () => shine.delete(i) }); }
    if (finished(tubes[j]) && !finished(under)) {
      ctx.play('match');
      ctx.buzz(14);
      caps.set(j, 0);
      stage.tween({ dur: 0.3, fn: ease.out, on: t => caps.set(j, t), done: () => { caps.delete(j); ctx.play('cork'); const q = L.at[j]; const ink = INKS[level.tints[tubes[j][0]]]; fx.ring(q.x, q.y + L.h * 0.4, L.w * 1.2, lighter(ink, 0.4), 0.5); fx.burst(q.x, q.y - L.w * 0.2, { n: 12, colors: [lighter(ink, 0.5), '#fff3bf', '#ffffff'], speed: 150, size: 8, life: 0.8 }); } });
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
    ctx.keep({ tubes, extra, dark });
    ctx.progress(tubes.filter(finished).length / level.colors);
    stage.wake();
  }
  function addBottle() {
    if (act) return;
    if (extra >= 3) return ctx.toast('That is plenty of bottles.');
    extra++;
    tubes.push([]);
    dark.push(0);
    ctx.keep({ tubes, extra, dark });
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
  const undress = whenDressed(() => { L.back = L.cork = null; stage.wake(); });
  if (level.hidden) ctx.twist('pour-hidden', 'Murky bottles', 'Only the top of each bottle shows. The rest clears up as you pour. Undo is free, so go ahead and peek.');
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
  return { destroy: () => { undress(); stage.destroy(); }, test: { step: () => { if (act) return false; const p = plan(tubes); if (!p.next) return false; hintedMove = p; go(...p.next); return true; }, left: () => (solved(tubes) ? 0 : 1), aim: () => { if (act || solved(tubes)) return null; hintedMove = plan(tubes); return hintedMove.next?.map(i => [{ x: L.at[i].x, y: L.at[i].y + L.h / 2 }]); } } };
}
