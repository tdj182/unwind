// Yarn Drop: the cat drops balls of yarn in a basket, two alike roll into one.
import { makeLevel, Sim, dealer, aim, BALLS, BUTTON, W, H, TOP } from '../logic/drop.js';
import { Stage, roundRect, clamp, lerp, ease } from '../core/stage.js';
import { sprite, stamp, paintYarn, paintButton, grain, still, shaded, whenDressed, lighter, darker, seamBox } from '../core/skin.js';
import { Fx } from '../core/fx.js';
import { cat, COATS } from '../core/cat.js';

const RIM = 20; // how thick the wicker is
const TOPROOM = 90; // above the basket: the paw, the goal, what is next
const UNDER = 42; // the stage starts up behind the note, so the arm reaches down from the bar

export function start(ctx) {
  const level = makeLevel(ctx.level);
  const { goal } = level;
  const kept = ctx.saved;
  let sim = new Sim(kept?.balls || level.start);
  let made = kept?.made || 0;
  let dealt = kept?.dealt ?? 0;
  let deal = dealer(level.seed, dealt);
  let hand = kept?.hand ?? deal();
  let next = kept?.next ?? deal();
  if (!kept) dealt = 2;
  let x = W / 2; // where the paw is
  let paw = W / 2;
  let ready = 1; // 0 to 1 as the next ball comes into the paw
  let past = [];
  let aiming = false;
  let snip = false;
  let streak = 0;
  let calmFor = 0;
  let tick = 0;
  let shake = 0;
  let biggest = kept?.big || 0;
  let warned = false;
  let goalPop = 0;
  const faces = new Map(); // ball id -> mood that wears off
  const L = {};
  const fx = new Fx();
  const coat = COATS[cat().coat] || COATS.ginger;
  let stage = null;

  function layout(w, h) {
    L.w = w; L.h = h;
    L.k = Math.min((w - 16) / (W + RIM * 2), (h - UNDER - 6) / (H + RIM + TOPROOM), 1.5);
    L.x = (w - W * L.k) / 2;
    L.y = Math.max(TOPROOM * L.k + UNDER, h - (H + RIM + 8) * L.k);
    L.back = null;
  }

  // the basket: weave behind, wicker walls and rim
  function weave(c, x0, y0, w, h, tone, u) {
    c.save();
    c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    c.fillStyle = darker(tone, 0.45); c.fillRect(x0, y0, w, h);
    for (let j = 0; j * u < h + u; j++) for (let i = -1; i * u * 2 < w + u; i++) {
      const px = x0 + i * u * 2 + (j % 2 ? u : 0);
      const py = y0 + j * u;
      const g = c.createLinearGradient(0, py, 0, py + u);
      g.addColorStop(0, lighter(tone, 0.2)); g.addColorStop(0.55, tone); g.addColorStop(1, darker(tone, 0.24));
      c.fillStyle = g;
      roundRect(c, px + 0.6, py + 0.8, u * 2 - 1.2, u - 1.6, u * 0.44); c.fill();
    }
    c.restore();
  }
  function paintBack(c) {
    c.translate(L.x, L.y); c.scale(L.k, L.k);
    roundRect(c, -RIM, -6, W + RIM * 2, H + RIM + 6, 30);
    shaded(c, '#7a4a28', { blur: 22, dy: 10, alpha: 0.4 });
    c.save();
    roundRect(c, -RIM, -6, W + RIM * 2, H + RIM + 6, 30); c.clip();
    weave(c, -RIM, -8, W + RIM * 2, H + RIM + 10, '#c98f52', 9);
    c.restore();
    // lined with cloth
    c.save();
    c.beginPath(); c.moveTo(0, -8); c.lineTo(0, H - 16); c.quadraticCurveTo(0, H, 16, H); c.lineTo(W - 16, H); c.quadraticCurveTo(W, H, W, H - 16); c.lineTo(W, -8); c.closePath();
    const lining = ctx.eve ? '#5b4a63' : '#f7ead2';
    c.fillStyle = lining; c.fill();
    grain(c, 'linen', { scale: 0.32, alpha: 0.9 });
    c.clip();
    c.fillStyle = ctx.eve ? 'rgba(255,255,255,.04)' : 'rgba(217,96,124,.1)';
    for (let i = 0; i < 9; i++) c.fillRect(i * 36 + 4, -10, 18, H + 20);
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(60,26,30,.3)'); g.addColorStop(0.16, 'rgba(60,26,30,.06)'); g.addColorStop(0.75, 'rgba(60,26,30,.03)'); g.addColorStop(1, 'rgba(60,26,30,.26)');
    c.fillStyle = g; c.fillRect(0, -10, W, H + 20);
    g = c.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(60,26,30,.26)'); g.addColorStop(0.1, 'rgba(60,26,30,0)'); g.addColorStop(0.9, 'rgba(60,26,30,0)'); g.addColorStop(1, 'rgba(60,26,30,.26)');
    c.fillStyle = g; c.fillRect(0, -10, W, H + 20);
    c.restore();
  }
  function paintRim(c) { // the lip in front of the balls' sides
    c.translate(L.x, L.y); c.scale(L.k, L.k);
    for (const s of [-RIM - 5, W - 5]) {
      roundRect(c, s, -14, RIM + 10, 22, 10);
      shaded(c, '#8a562e', { blur: 5, dy: 3, alpha: 0.35 });
      c.save(); roundRect(c, s, -14, RIM + 10, 20, 10); c.clip();
      c.fillStyle = '#d9a062'; c.fillRect(s, -14, 40, 22);
      c.lineWidth = 3.6;
      for (let i = -1; i < 7; i++) { c.strokeStyle = '#8a562e'; c.beginPath(); c.moveTo(s + i * 7 - 1, 10); c.lineTo(s + i * 7 + 9, -16); c.stroke(); c.strokeStyle = '#f2c88d'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(s + i * 7 + 2.4, 8); c.lineTo(s + i * 7 + 11, -14); c.stroke(); c.lineWidth = 3.6; }
      c.restore();
    }
  }

  function face(c, r, mood) {
    const e = r * 0.3;
    c.strokeStyle = c.fillStyle = '#33203f';
    c.lineCap = 'round';
    c.lineWidth = Math.max(1.3, r * 0.075);
    for (const s of [-1, 1]) {
      c.beginPath();
      if (mood === 'wide') { c.arc(s * e, r * 0.02, r * 0.105, 0, 7); c.fill(); } else if (mood === 'happy') { c.arc(s * e, r * 0.09, r * 0.12, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else { c.arc(s * e, -r * 0.03, r * 0.12, Math.PI * 0.12, Math.PI * 0.88); c.stroke(); }
    }
    c.beginPath();
    if (mood === 'wide') { c.ellipse(0, r * 0.22, r * 0.07, r * 0.09, 0, 0, 7); c.fill(); } else { c.arc(0, r * 0.13, r * (mood === 'happy' ? 0.15 : 0.08), 0.25, Math.PI - 0.25); c.stroke(); }
    c.fillStyle = 'rgba(255,130,140,.55)';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * 0.5, r * 0.19, r * 0.11, r * 0.07, 0, 0, 7); c.fill(); }
  }
  function ball(c, k, px, py, r, a = 0, mood = 'nap', shade = 1) {
    const R = BALLS[k].r;
    const size = R * 2.06;
    const cv = sprite('drop' + k, Math.round(size * L.k), q => { const z = Math.round(size * L.k) / size; q.scale(z, z); paintYarn(q, R, BALLS[k].color); });
    if (shade) { c.fillStyle = 'rgba(50,18,40,.2)'; c.beginPath(); c.arc(px + r * 0.05, py + r * 0.12, r, 0, 7); c.fill(); }
    c.save();
    c.translate(px, py); c.rotate(a);
    stamp(c, cv, 0, 0, size * r / R);
    if (r > 9) {
      c.fillStyle = 'rgba(255,250,240,.2)'; c.beginPath(); c.ellipse(0, r * 0.09, r * 0.62, r * 0.36, 0, 0, 7); c.fill();
      face(c, r, mood);
    }
    c.restore();
  }

  function card(c, px, py, w, h, label) {
    roundRect(c, px, py, w, h, 13);
    c.fillStyle = 'rgba(50,20,40,.22)'; c.save(); c.translate(0, 4); roundRect(c, px, py, w, h, 13); c.fill(); c.restore();
    roundRect(c, px, py, w, h, 13); c.fillStyle = ctx.eve ? '#eadbbd' : '#fff6e0'; c.fill(); grain(c, 'linen', { scale: 0.3 });
    seamBox(c, px + 4, py + 4, w - 8, h - 8, 10, { color: '#d9a24a', wide: 1.3, on: 4, off: 3.5 });
    c.fillStyle = '#5a4a66'; c.font = '700 11.5px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText(label, px + w / 2, py + 17);
  }

  function draw(c, dt) {
    tick += dt;
    let busy = false;
    // the yarn
    if (!sim.quiet) {
      busy = true;
      sim.step(dt, say);
      if (sim.rest > 0.5 && calmFor > 0.5) { sim.quiet = true; save(); }
      calmFor += dt;
    }
    if (sim.over > 1.7 && !warned) { warned = true; full(); }
    if (ready < 1) { ready = Math.min(1, ready + dt * 3.2); busy = true; }
    if (Math.abs(paw - x) > 0.3) { paw = lerp(paw, x, 1 - Math.exp(-dt * 26)); busy = true; }
    if (shake > 0) { shake = Math.max(0, shake - dt * 2); busy = true; }
    if (goalPop > 0) { goalPop = Math.max(0, goalPop - dt * 1.6); busy = true; }

    L.back ||= still(L.w, L.h, paintBack);
    L.front ||= still(L.w, L.h, paintRim);
    const jog = Math.sin(shake * 40) * shake * 7;
    c.save();
    c.translate(jog, 0);
    c.drawImage(L.back, 0, 0, L.w, L.h);
    c.save();
    c.translate(L.x, L.y); c.scale(L.k, L.k);
    const R = BALLS[hand].r;
    const at = clamp(paw, R, W - R);
    if (!snip) { // where it will fall
      c.strokeStyle = ctx.eve ? 'rgba(255,240,210,.34)' : 'rgba(90,50,60,.3)'; c.lineWidth = 2.4; c.setLineDash([3, 9]); c.lineCap = 'round';
      let low = H;
      for (const b of sim.balls) { const d = Math.abs(b.x - at); if (d < b.r + R) low = Math.min(low, b.y - Math.sqrt((b.r + R) ** 2 - d * d) + R); }
      c.beginPath(); c.moveTo(at, 4); c.lineTo(at, Math.max(6, low)); c.stroke(); c.setLineDash([]);
    }
    for (const b of sim.balls) {
      if (b.k < 0) {
        c.fillStyle = 'rgba(50,18,40,.22)'; c.beginPath(); c.arc(b.x + 1, b.y + 3, b.r, 0, 7); c.fill();
        const s = b.r * 2.3;
        c.save(); c.translate(b.x, b.y); c.rotate(b.a); stamp(c, sprite('dropbtn', Math.round(s * L.k), q => { const z = Math.round(s * L.k) / s; q.scale(z, z); paintButton(q, BUTTON, '#a9713f', { thread: null, kind: 1 }); }), 0, 0, s); c.restore();
        continue;
      }
      const f = faces.get(b.id);
      if (f && (f.t -= dt) <= 0) faces.delete(b.id);
      const mood = b.vy > 240 ? 'wide' : f ? f.mood : 'nap';
      if (f) busy = true;
      ball(c, b.k, b.x, b.y, b.r * (b.puff ? 1 + Math.sin(b.puff * Math.PI) * 0.12 : 1), b.a, mood);
      if (b.puff) { b.puff = Math.max(0, b.puff - dt * 4); busy = true; }
      if (snip) { busy = true; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.4; c.setLineDash([5, 5]); c.lineDashOffset = -tick * 20; c.beginPath(); c.arc(b.x, b.y, b.r - 3, 0, 7); c.stroke(); c.setLineDash([]); }
    }
    c.restore();
    c.drawImage(L.front, 0, 0, L.w, L.h);
    c.restore();

    // what to make, what comes next
    const s = Math.min(1.12, Math.max(0.82, L.k));
    const many = goal.count > 1;
    const top = L.y - 88 * s;
    c.save(); c.translate(Math.max(8, L.x - RIM * L.k), top); c.scale(s, s);
    card(c, 0, 0, many ? 92 : 70, 72, 'Make');
    const gp = 1 + Math.sin(goalPop * Math.PI) * 0.35;
    c.save(); c.translate(many ? 30 : 35, 43); c.scale(gp, gp); mini(c, goal.k, 20); c.restore();
    if (many) { c.fillStyle = '#2a2444'; c.font = '400 18px "Bagel Fat One"'; c.textAlign = 'center'; c.fillText(`${made}/${goal.count}`, 69, 50); }
    c.restore();
    c.save(); c.translate(Math.min(L.w - 8, L.x + (W + RIM) * L.k) - 60 * s, top); c.scale(s, s);
    card(c, 0, 0, 60, 60, 'Next');
    mini(c, next, 11 + next * 1.5, 30, 38);
    c.restore();

    c.save();
    c.translate(L.x, L.y); c.scale(L.k, L.k);
    if (sim.over > 0.3 || sim.high < 26) { busy ||= sim.over > 0; c.strokeStyle = `rgba(226,70,90,${0.4 + 0.3 * Math.sin(tick * 8)})`; c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(2, 0); c.lineTo(W - 2, 0); c.stroke(); c.setLineDash([]); }
    // the paw, holding the next one out
    const come = ease.out(ready);
    const y = -R - 9;
    if (!snip) {
      const from = -(L.y / L.k) - 30;
      c.strokeStyle = darker(coat.base, 0.25); c.lineCap = 'round'; c.lineWidth = 27;
      const tip = y - R * 0.72 - (1 - come) * 44;
      c.beginPath(); c.moveTo(at + 34, from); c.quadraticCurveTo(at + 8, tip - 50, at, tip); c.stroke();
      c.strokeStyle = coat.base; c.lineWidth = 24; c.stroke();
      if (coat.stripes) { c.strokeStyle = coat.dark; c.lineWidth = 4; for (const t of [26, 39, 52, 65, 78, 91]) { c.beginPath(); c.moveTo(at - 8 + t * 0.2, tip - t); c.lineTo(at + 13 + t * 0.2, tip - t - 3); c.stroke(); } }
      if (ready > 0.12) ball(c, hand, at, y - (1 - come) * 44, R, Math.sin(tick * 1.6) * 0.05, aiming ? 'wide' : 'nap', 0);
      c.fillStyle = darker(coat.light, 0.18); c.beginPath(); c.ellipse(at, tip + 4, 17, 12.5, 0, 0, 7); c.fill();
      c.fillStyle = coat.light; c.beginPath(); c.ellipse(at, tip + 2.5, 16, 11.5, 0, 0, 7); c.fill();
      c.strokeStyle = darker(coat.light, 0.3); c.lineWidth = 1.7; for (const d of [-5, 5]) { c.beginPath(); c.moveTo(at + d, tip + 13); c.lineTo(at + d, tip + 7); c.stroke(); }
    }
    c.restore();

    return fx.draw(c, dt) || busy || !!faces.size;
  }
  function mini(c, k, r, px = 0, py = 0) { const z = r / BALLS[k].r; c.save(); c.translate(px, py); c.scale(z, z); ball(c, k, 0, 0, BALLS[k].r, 0, 'happy', 0); c.restore(); }

  const scr = (px, py) => ({ x: L.x + px * L.k, y: L.y + py * L.k });
  function say(e) {
    if (e.thump) { if (e.hard > 420) ctx.play('thud'); faces.set(e.thump.id, { mood: 'wide', t: 0.35 }); return; }
    const p = scr(e.x, e.y);
    const big = sim.balls[sim.balls.length - 1];
    const color = BALLS[e.from].color;
    if (big && e.from < TOP) { big.puff = 1; faces.set(big.id, { mood: 'happy', t: 1.4 }); }
    fx.burst(p.x, p.y, { n: 8 + e.from * 2, kind: 'fuzz', colors: [color, lighter(color, 0.35), '#fff6e0'], speed: 130 + e.from * 26, size: 6 + e.from, gravity: 260, life: 0.8, from: BALLS[e.from].r * L.k * 0.6 });
    fx.ring(p.x, p.y, BALLS[Math.min(e.merge, TOP)].r * L.k * 1.25, lighter(color, 0.4));
    if (e.from >= TOP) fx.burst(p.x, p.y, { n: 24, kind: 'heart', colors: ['#f0567c', '#ff9ab5'], speed: 260, size: 12, life: 1.3 });
    for (const q of e.loose) { const z = scr(q.x, q.y); fx.burst(z.x, z.y, { n: 8, colors: ['#ffd257', '#fff3bf'], speed: 170, size: 8 }); ctx.play('pop', 6); }
    ctx.play('merge', Math.min(12, e.from + Math.min(streak++, 4)));
    ctx.buzz(8 + e.from * 3);
    ctx.count('merges');
    biggest = Math.max(biggest, e.merge);
    if (e.merge === goal.k) {
      made++;
      goalPop = 1;
      fx.burst(p.x, p.y, { n: 16, colors: ['#fff3bf', '#ffd257', '#ffffff'], speed: 240, size: 11, life: 0.9 });
      if (made >= goal.count) { save(); ctx.win({ wait: 1300, title: goal.count > 1 ? 'A full set.' : 'What a ball.' }); } else ctx.play('big');
    }
    bar();
  }
  function bar() {
    // how much of the yarn needed is already wound together
    const near = Math.max(0, ...sim.balls.filter(b => b.k >= 0 && b.k < goal.k).map(b => b.k));
    ctx.progress((made + (near / goal.k) ** 1.6 * 0.9) / goal.count);
  }

  const flat = () => sim.balls.map(b => ({ k: b.k, r: b.k < 0 ? b.r : undefined, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, a: Math.round(b.a * 100) / 100 }));
  const all = () => ({ balls: flat(), made, dealt, hand, next, big: biggest });
  const save = () => { if (made < goal.count) ctx.keep(all()); };
  const awake = () => { sim.quiet = false; sim.rest = 0; calmFor = 0; stage.wake(); };

  function letGo() {
    if (ready < 1 || made >= goal.count) return false;
    past.push(JSON.stringify(all()));
    if (past.length > 30) past.shift();
    const R = BALLS[hand].r;
    const b = sim.add(hand, clamp(x, R, W - R), -R - 9, { a: 0, vy: 60 });
    faces.set(b.id, { mood: 'wide', t: 0.5 });
    streak = 0;
    hand = next;
    next = deal();
    dealt++;
    ready = 0;
    ctx.play('drop');
    ctx.note('');
    save();
    awake();
    return true;
  }
  function undo() {
    const was = past.pop();
    if (!was) return ctx.toast('Nothing to undo yet.');
    const s = JSON.parse(was);
    // the queue goes back one, so it deals the same again
    deal = dealer(level.seed, s.dealt);
    dealt = s.dealt;
    sim = new Sim(s.balls);
    ({ made, hand, next } = s);
    biggest = s.big;
    ready = 1;
    warned = false;
    ctx.play('whoosh');
    bar(); save(); awake();
  }

  function full() {
    ctx.stuck({ title: 'The basket is full', text: 'One ball too many. Nothing is lost.', buttons: [{ label: 'Take out the little ones', main: true, run: thin }, { label: 'Undo', run: () => { warned = false; undo(); } }] });
  }
  function thin() {
    past.push(JSON.stringify(all()));
    for (const b of sim.balls.filter(q => q.k < 3)) { const p = scr(b.x, b.y); fx.burst(p.x, p.y, { n: 5, kind: 'fuzz', colors: [b.k < 0 ? '#a9713f' : BALLS[b.k].color], speed: 120, size: 6 }); b.dead = true; }
    sim.balls = sim.balls.filter(b => !b.dead);
    sim.over = 0;
    warned = false;
    ctx.play('whoosh');
    save(); awake();
  }

  stage = new Stage(ctx.stageEl, {
    size(w, h) { layout(w, h); L.front = null; },
    draw,
    hover(p) { if (!snip) { x = clamp((p.x - L.x) / L.k, 0, W); stage.wake(); } },
    down(p) { if (snip) return; aiming = true; x = clamp((p.x - L.x) / L.k, 0, W); },
    move(p) { if (aiming) x = clamp((p.x - L.x) / L.k, 0, W); },
    cancel() { aiming = false; },
    tap(p) {
      if (!snip) return;
      const q = { x: (p.x - L.x) / L.k, y: (p.y - L.y) / L.k };
      const b = sim.balls.find(z => Math.hypot(z.x - q.x, z.y - q.y) < z.r + 4);
      snip = false;
      tools();
      if (!b) return;
      past.push(JSON.stringify(all()));
      sim.balls = sim.balls.filter(z => z !== b);
      fx.burst(p.x, p.y, { n: 16, kind: 'fuzz', colors: [b.k < 0 ? '#a9713f' : BALLS[b.k].color, '#fff6e0'], speed: 190, size: 9, gravity: 260, life: 0.9 });
      ctx.play('squish');
      bar(); save(); awake();
    },
    up() { if (aiming) { aiming = false; if (!snip) letGo(); } },
  });

  function tools() {
    ctx.tools([
      { id: 'undo', icon: 'undo', label: 'Undo', run: undo },
      { id: 'swap', icon: 'shuffle', label: 'Swap', run: () => { [hand, next] = [next, hand]; ready = 0.3; ctx.play('pick'); save(); stage.wake(); } },
      { id: 'shake', icon: 'dice', label: 'Shake', run: () => { past.push(JSON.stringify(all())); shake = 1; for (const b of sim.balls) { b.vx += (Math.random() - 0.5) * 760; b.vy -= 240 + Math.random() * 330; b.age = 0; } ctx.play('whoosh'); ctx.buzz(30); awake(); } },
      { id: 'snip', icon: 'snip', label: snip ? 'Tap one' : 'Take one', on: snip, run: () => { snip = !snip && sim.balls.length > 0; tools(); stage.wake(); } },
    ]);
  }
  const undress = whenDressed(() => { L.back = L.front = null; stage.wake(); });
  tools();
  bar();
  if (ctx.level === 1) ctx.note('Slide to aim, let go to drop.');
  if (level.start.some(b => b.k < 0)) ctx.twist('drop-buttons', 'Buttons in the basket', 'Somebody lost wooden buttons in here. They never merge, but rolling two balls together right next to one knocks it out.');

  return {
    destroy: () => { undress(); stage.destroy(); },
    test: {
      step: () => { if (made >= goal.count) return false; x = paw = aim(sim, hand); ready = 1; letGo(); for (let i = 0; i < 60; i++) sim.step(1 / 60, say); ready = 1; return true; },
      left: () => goal.count - made, sim: () => sim, state: () => ({ hand, next, dealt, made }),
      aim: () => (made >= goal.count || ready < 1 ? null : [[scr(W / 2, 40), scr(aim(sim, hand), 40)]]),
    },
  };
}
