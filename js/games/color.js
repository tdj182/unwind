// Color by Number: the drawing is cut into outlined regions, each with a number.
import { coloring, coloringName, rasterize } from '../logic/pictures.js';
import { load, save, drop } from '../core/store.js';
import { Stage, clamp, lerp, ease, isLight, lighter } from '../core/stage.js';
import { still, grain, shaded, whenDressed } from '../core/skin.js';
import { Fx } from '../core/fx.js';
import { made } from '../core/wallet.js';
import { el } from '../core/ui.js';

const RES = 1200;
const TINY = 230; // smaller scraps join their neighbor
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const pack = ([r, g, b], a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const PAPER = pack([255, 253, 248]);

// Split an id grid into connected regions. order lists every pixel, region by
// region; from[k] is where region k starts in it.
function split(ids, n) {
  const label = new Int32Array(n * n).fill(-1);
  const order = new Int32Array(n * n);
  const from = [];
  let tail = 0;
  for (let s = 0; s < n * n; s++) {
    if (label[s] !== -1) continue;
    const k = from.length;
    const id = ids[s];
    from.push(tail);
    let head = tail;
    label[s] = k;
    order[tail++] = s;
    while (head < tail) {
      const p = order[head++];
      const x = p % n;
      if (x > 0 && label[p - 1] === -1 && ids[p - 1] === id) { label[p - 1] = k; order[tail++] = p - 1; }
      if (x < n - 1 && label[p + 1] === -1 && ids[p + 1] === id) { label[p + 1] = k; order[tail++] = p + 1; }
      if (p >= n && label[p - n] === -1 && ids[p - n] === id) { label[p - n] = k; order[tail++] = p - n; }
      if (p < n * (n - 1) && label[p + n] === -1 && ids[p + n] === id) { label[p + n] = k; order[tail++] = p + n; }
    }
  }
  from.push(tail);
  return { label, order, from };
}

export function regions(sheet, n = RES, tiny = TINY) {
  const ids = rasterize(sheet, n);
  let cut = split(ids, n);
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let k = 0; k + 1 < cut.from.length; k++) {
      const a = cut.from[k];
      const b = cut.from[k + 1];
      if (b - a >= tiny) continue;
      const votes = new Map();
      for (let i = a; i < b; i++) {
        const p = cut.order[i];
        const x = p % n;
        for (const q of [x > 0 ? p - 1 : -1, x < n - 1 ? p + 1 : -1, p - n, p + n]) {
          if (q < 0 || q >= n * n || cut.label[q] === k) continue;
          votes.set(ids[q], (votes.get(ids[q]) || 0) + 1);
        }
      }
      let best = -1;
      let most = 0;
      for (const [id, v] of votes) if (v > most) { most = v; best = id; }
      if (best < 0) continue;
      for (let i = a; i < b; i++) ids[cut.order[i]] = best;
      changed = true;
    }
    if (!changed) break;
    cut = split(ids, n);
  }
  const { label, order, from } = cut;
  // distance to the nearest edge, to find the roomiest spot for each number
  const far = new Uint16Array(n * n);
  for (let p = 0; p < n * n; p++) {
    const x = p % n;
    const edge = x === 0 || x === n - 1 || p < n || p >= n * (n - 1) || label[p - 1] !== label[p] || label[p + 1] !== label[p] || label[p - n] !== label[p] || label[p + n] !== label[p];
    if (edge) far[p] = 0;
    else far[p] = Math.min(far[p - 1] + 5, far[p - n] + 5, far[p - n - 1] + 7, far[p - n + 1] + 7);
  }
  for (let p = n * n - 1; p >= 0; p--) {
    if (!far[p]) continue;
    far[p] = Math.min(far[p], far[p + 1] + 5, far[p + n] + 5, far[p + n + 1] + 7, far[p + n - 1] + 7);
  }
  const colors = [];
  const list = [];
  for (let k = 0; k + 1 < from.length; k++) {
    let top = -1;
    let at = order[from[k]];
    for (let i = from[k]; i < from[k + 1]; i++) if (far[order[i]] > top) { top = far[order[i]]; at = order[i]; }
    const color = sheet.shapes[ids[order[from[k]]] - 1].color;
    if (!colors.includes(color)) colors.push(color);
    list.push({ c: colors.indexOf(color), x: at % n + 0.5, y: Math.floor(at / n) + 0.5, r: top / 5, size: from[k + 1] - from[k] });
  }
  return { n, label, order, from, list, colors, far };
}

// Paint is never quite even: a little darker where it pools against a line,
// with the stroke of the brush in it. 0 to 31 for every pixel, 20 is the color.
const TONES = 32;
function strokes(far, n) {
  const tone = new Uint8Array(n * n);
  const pool = Array.from({ length: 80 }, (_, d) => -8.5 * Math.exp(-d / 26) - 5 * Math.exp(-d / 7));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = y * n + x;
    const wave = Math.sin((x * 0.86 + y * 0.5) * 0.31 + Math.sin(x * 0.013) * 5) * 0.9 + Math.sin((x * 0.5 - y * 0.86) * 0.045 + Math.sin(y * 0.021) * 2) * 1.5 + Math.sin(x * 0.9 + y * 1.7) * 0.5;
    tone[p] = clamp(Math.round(22.5 + pool[Math.min(79, far[p])] + wave), 0, TONES - 1);
  }
  return tone;
}
const mixes = hex => {
  const c = rgb(hex);
  return Uint32Array.from({ length: TONES }, (_, i) => { const t = (i - 20) / 31; return pack(c.map(v => Math.round(t < 0 ? v * (1 + t * 0.62) : v + (255 - v) * t * 0.5))); });
};

export function start(ctx) {
  let stage = null;
  let pic = null;
  let filled = null;
  let pick = 0;
  let over = false;
  let bar = null;
  let dead = false;
  const V = { x: 0, y: 0, k: 1, min: 1 }; // where the sheet sits on screen
  const paint = document.createElement('canvas');
  const lines = document.createElement('canvas');
  const marks = document.createElement('canvas');
  let px = null;
  let img = null;
  let tone = null;
  let inks = null;
  let trail = []; // spots in the order they were colored
  let brush = false;
  let sheetCv = null;
  let grainCv = null;
  const fx = new Fx();
  let pulse = null;
  let lineAlpha = 1;
  let streak = 0;
  let sized = false;
  let tick = 0;

  const undress = whenDressed(() => { sheetCv = grainCv = null; stage?.wake(); });
  ctx.stageEl.append(el('p', { class: 'wait' }, 'Drawing the lines...'));
  const boot = setTimeout(build, 30);

  function build() {
    pic = regions(coloring(ctx.level));
    const { n, label, list } = pic;
    ctx.stageEl.replaceChildren();
    filled = new Uint8Array(list.length);
    for (const k of ctx.saved?.done || []) if (k < list.length && !filled[k]) { filled[k] = 1; trail.push(k); }
    tone = strokes(pic.far, n);
    pic.far = null;
    inks = pic.colors.map(mixes);
    paint.width = paint.height = lines.width = lines.height = marks.width = marks.height = n;
    const pc = paint.getContext('2d');
    img = pc.createImageData(n, n);
    px = new Uint32Array(img.data.buffer);
    for (let p = 0; p < n * n; p++) px[p] = filled[label[p]] ? inks[list[label[p]].c][tone[p]] : PAPER;
    pc.putImageData(img, 0, 0);
    const lc = lines.getContext('2d');
    const li = lc.createImageData(n, n);
    const lp = new Uint32Array(li.data.buffer);
    const dark = [58, 48, 84];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const p = y * n + x;
      const me = label[p];
      let d = 0;
      if (x + 1 < n && label[p + 1] !== me) d += 2;
      if (x > 0 && label[p - 1] !== me) d += 2;
      if (y + 1 < n && label[p + n] !== me) d += 2;
      if (y > 0 && label[p - n] !== me) d += 2;
      if (!d) {
        if (x + 1 < n && y + 1 < n && label[p + n + 1] !== me) d++;
        if (x > 0 && y + 1 < n && label[p + n - 1] !== me) d++;
        if (x + 1 < n && y > 0 && label[p - n + 1] !== me) d++;
        if (x > 0 && y > 0 && label[p - n - 1] !== me) d++;
      }
      if (d) lp[p] = pack(dark, Math.min(255, d * 70 + 40));
    }
    lc.putImageData(li, 0, 0);

    bar = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Colors' });
    pic.colors.forEach((c, i) => {
      bar.append(el('button', { class: 'sw', style: `--s:${c};--t:${isLight(lighter(c, 0.12)) ? '#2a2444' : '#fff'}`, 'aria-label': `Color ${i + 1}`, onclick: () => { ctx.play('tap'); choose(i); } }, el('span', {}, String(i + 1))));
    });
    ctx.stageEl.after(bar);
    over = filled.every(Boolean);
    if (over) lineAlpha = 0.25;
    stage = new Stage(ctx.stageEl, handlers);
    tally();
    choose(nextColor(0), true);
    ctx.tools([
      { id: 'hint', icon: 'find', label: 'Find next', run: find },
      { id: 'fit', icon: 'fit', label: 'Whole picture', plain: true, run: () => glide(home()) },
      { id: 'pics', icon: 'gallery', label: 'Pictures', plain: true, run: () => ctx.gallery() },
    ]);
    if (ctx.level === 1 && !ctx.saved) ctx.note('Pick a color below, then tap the spots with its number.');
    if (over) ctx.note('Finished. Pick another picture, or start this one over from the menu.');
  }

  const home = () => { const k = Math.min(stage.w - 34, stage.hh - 34) / pic.n; return { k, x: (stage.w - k * pic.n) / 2, y: (stage.hh - k * pic.n) / 2 }; };
  function size() {
    const h = stage ? home() : { k: Math.min(this_w() - 34, this_h() - 34) / pic.n };
    if (!stage) { V.k = V.min = h.k; V.x = (this_w() - h.k * pic.n) / 2; V.y = (this_h() - h.k * pic.n) / 2; return; }
    if (!sized || V.k <= V.min * 1.02) { Object.assign(V, h); sized = true; }
    V.min = h.k;
    keepIn();
  }
  const this_w = () => ctx.stageEl.getBoundingClientRect().width;
  const this_h = () => ctx.stageEl.getBoundingClientRect().height;
  function keepIn() {
    V.k = clamp(V.k, V.min, V.min * 9);
    const s = V.k * pic.n;
    const w = this_w();
    const h = this_h();
    V.x = s <= w ? (w - s) / 2 : clamp(V.x, w - s - 40, 40);
    V.y = s <= h ? (h - s) / 2 : clamp(V.y, h - s - 40, 40);
  }
  function glide(to) {
    const a = { ...V };
    return stage.tween({ dur: 0.4, fn: ease.inOut, on: t => { V.k = Math.exp(lerp(Math.log(a.k), Math.log(to.k), t)); V.x = lerp(a.x, to.x, t); V.y = lerp(a.y, to.y, t); }, done: keepIn });
  }
  function zoomAt(x, y, f) {
    const k = clamp(V.k * f, V.min, V.min * 9);
    V.x = x - (x - V.x) * k / V.k;
    V.y = y - (y - V.y) * k / V.k;
    V.k = k;
    keepIn();
  }

  const left = c => pic.list.reduce((t, r, i) => t + (r.c === c && !filled[i] ? 1 : 0), 0);
  function nextColor(from) {
    for (let d = 0; d < pic.colors.length; d++) { const c = (from + d) % pic.colors.length; if (left(c)) return c; }
    return -1;
  }
  function tally() {
    const total = new Array(pic.colors.length).fill(0);
    const got = total.slice();
    pic.list.forEach((r, i) => { total[r.c]++; got[r.c] += filled[i]; });
    [...bar.children].forEach((b, i) => { b.style.setProperty('--p', got[i] / total[i] * 100); b.classList.toggle('full', got[i] === total[i]); });
    ctx.progress(got.reduce((a, b) => a + b, 0) / pic.list.length);
  }
  function choose(c, quiet) {
    pick = c;
    [...bar.children].forEach((b, i) => b.classList.toggle('on', i === c));
    if (c >= 0) bar.children[c].scrollIntoView({ block: 'nearest', inline: 'center', behavior: quiet ? 'auto' : 'smooth' });
    shade();
    stage.wake();
  }
  // a soft check over every spot that wants the chosen color
  function shade() {
    const { n, order, from, list } = pic;
    const mc = marks.getContext('2d');
    const im = mc.createImageData(n, n);
    const mp = new Uint32Array(im.data.buffer);
    const a = pack([92, 84, 128], 88);
    const b = pack([92, 84, 128], 38);
    list.forEach((r, k) => {
      if (r.c !== pick || filled[k]) return;
      for (let i = from[k]; i < from[k + 1]; i++) { const p = order[i]; mp[p] = ((p % n >> 3) + (Math.floor(p / n) >> 3)) & 1 ? a : b; }
    });
    mc.putImageData(im, 0, 0);
  }

  function fill(k, at) {
    const { n, order, from, list, colors } = pic;
    filled[k] = 1;
    const ink = inks[list[k].c];
    trail.push(k);
    const mid = { x: V.x + at.x * V.k, y: V.y + at.y * V.k };
    fx.ring(mid.x, mid.y, clamp(list[k].r * V.k * 1.6, 14, 60), lighter(colors[list[k].c], 0.35), 0.4);
    fx.burst(mid.x, mid.y, { n: 5, kind: 'dot', colors: [colors[list[k].c], lighter(colors[list[k].c], 0.4)], speed: 90, size: 4, life: 0.5 });
    ctx.play('pop', streak++ % 12);
    ctx.buzz(5);
    // spread out from the finger
    let x0 = n;
    let y0 = n;
    let x1 = 0;
    let y1 = 0;
    let far = 1;
    for (let i = from[k]; i < from[k + 1]; i++) {
      const p = order[i];
      const x = p % n;
      const y = (p - x) / n;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const d = (x - at.x) ** 2 + (y - at.y) ** 2;
      if (d > far) far = d;
    }
    far = Math.sqrt(far) + 1;
    const pc = paint.getContext('2d');
    const mc = marks.getContext('2d');
    const rings = Array.from({ length: 12 }, () => []);
    for (let i = from[k]; i < from[k + 1]; i++) { const p = order[i]; const x = p % n; rings[Math.min(11, Math.floor(Math.hypot(x - at.x, (p - x) / n - at.y) / far * 12))].push(p); }
    let shown = 0;
    stage.tween({ dur: 0.26, fn: ease.line, on: t => {
      const to = Math.ceil(t * 12);
      for (; shown < to; shown++) for (const p of rings[shown]) px[p] = ink[tone[p]];
      pc.putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    }, done: () => { if (!dead) shadeSoon(); } });
    tally();
    ctx.keep({ done: trail, fin: trail.length === list.length });
    if (trail.length === list.length) return finish();
    if (!left(list[k].c)) {
      ctx.play('match');
      const c = nextColor(list[k].c);
      setTimeout(() => { if (!dead && pick === list[k].c) choose(c); }, 260);
    }
    return mc;
  }
  let soon = 0;
  function shadeSoon() { clearTimeout(soon); soon = setTimeout(() => { if (!dead) { shade(); stage.wake(); } }, 40); }

  // plays the whole coloring back, quickly
  async function replay() {
    const { n, order, from, list } = pic;
    const pc = paint.getContext('2d');
    px.fill(PAPER);
    let shown = 0;
    let sung = 0;
    await stage.tween({ dur: clamp(trail.length * 0.03, 1.4, 3.4), fn: ease.line, on: t => {
      const to = Math.ceil(t * trail.length);
      for (; shown < to; shown++) { const k = trail[shown]; const ink = inks[list[k].c]; for (let i = from[k]; i < from[k + 1]; i++) px[order[i]] = ink[tone[order[i]]]; }
      if (t - sung > 0.07) { sung = t; ctx.play('stitch', Math.floor(t * 14)); }
      pc.putImageData(img, 0, 0, 0, 0, n, n);
    } });
  }
  function picture(size, line = 0.25) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(paint, 0, 0, size, size);
    c.globalAlpha = line;
    c.drawImage(lines, 0, 0, size, size);
    return cv;
  }
  // the last dozen are kept small, to hang in the cottage
  function hang() {
    try {
      let url = picture(256, 0.3).toDataURL('image/webp', 0.8);
      if (!url.startsWith('data:image/webp')) url = picture(256, 0.3).toDataURL('image/jpeg', 0.8);
      save('art:' + ctx.level, { url, at: Date.now() });
      const all = Object.keys(localStorage).filter(k => k.startsWith('unwind:art:')).map(k => k.slice(7)).sort((x, y) => load(y).at - load(x).at);
      all.slice(12).forEach(drop);
    } catch { /* no room: the cottage shows its own pictures */ }
  }

  async function finish() {
    over = true;
    pick = -1;
    [...bar.children].forEach(b => b.classList.remove('on'));
    glide(home());
    await stage.tween({ dur: 0.55, fn: ease.line });
    if (dead) return;
    await replay();
    if (dead) return;
    ctx.play('big');
    const b = home();
    for (let i = 0; i < 14; i++) fx.burst(b.x + Math.random() * b.k * pic.n, b.y + Math.random() * b.k * pic.n, { n: 3, colors: ['#ffffff', '#fff3bf', '#ffd257'], speed: 50, size: 10, life: 0.9 });
    await stage.tween({ dur: 0.7, on: t => { lineAlpha = 1 - t * 0.75; } });
    if (dead) return;
    hang();
    const shot = picture(520);
    shot.className = 'shot';
    ctx.win({ title: coloringName(ctx.level), text: made()['sitting/art'] === undefined ? 'It will hang in the cottage, once there are frames.' : 'It hangs in the cottage now.', body: shot, wait: 300 });
  }

  function regionAt(p, reach = 0) {
    const n = pic.n;
    const x = (p.x - V.x) / V.k;
    const y = (p.y - V.y) / V.k;
    const at = (a, b) => (a < 0 || b < 0 || a >= n || b >= n ? -1 : pic.label[Math.floor(b) * n + Math.floor(a)]);
    const me = at(x, y);
    if (me >= 0 && !filled[me] && pic.list[me].c === pick) return { k: me, x, y, good: true };
    for (let r = 3; r <= reach; r += 3) for (let i = 0; i < 12; i++) {
      const a = x + Math.cos(i / 12 * 6.283) * r / V.k;
      const b = y + Math.sin(i / 12 * 6.283) * r / V.k;
      const k = at(a, b);
      if (k >= 0 && !filled[k] && pic.list[k].c === pick) return { k, x: a, y: b, good: true };
    }
    return me >= 0 ? { k: me, x, y, good: false } : null;
  }

  function find() {
    if (over) return;
    if (pick < 0 || !left(pick)) choose(nextColor(0));
    const w = this_w();
    const h = this_h();
    const cx = (w / 2 - V.x) / V.k;
    const cy = (h / 2 - V.y) / V.k;
    let best = -1;
    let near = Infinity;
    pic.list.forEach((r, i) => { if (r.c === pick && !filled[i]) { const d = Math.hypot(r.x - cx, r.y - cy); if (d < near) { near = d; best = i; } } });
    if (best < 0) return;
    const r = pic.list[best];
    const k = clamp(26 / r.r, V.min * 1.6, V.min * 7);
    glide({ k, x: w / 2 - r.x * k, y: h / 2 - r.y * k });
    pulse = { k: best, t: 0 };
    const me = pulse;
    stage.tween({ dur: 2, delay: 0.3, fn: ease.line, on: t => { me.t = t; }, done: () => { if (pulse === me) pulse = null; } });
  }

  const handlers = {
    size,
    draw(c, dt) {
      tick += dt;
      const s = V.k * pic.n;
      // a sheet of heavy paper, taped to the table
      sheetCv ||= still(500, 500, q => {
        q.beginPath(); q.rect(27, 27, 446, 446);
        shaded(q, '#fffdf8', { blur: 18, dy: 7, alpha: 0.42 });
        q.beginPath(); q.rect(27, 27, 446, 446); grain(q, 'paper', { scale: 0.5 });
        for (const [x, y, r, k] of [[40, 40, -0.78, '#f7b7c6'], [460, 40, 0.78, '#b9e0ee'], [40, 460, 0.78, '#cfe6b5'], [460, 460, -0.78, '#fbdf9c']]) {
          q.save(); q.translate(x, y); q.rotate(r); q.beginPath();
          q.moveTo(-34, -10); for (let i = 0; i <= 5; i++) q.lineTo(i % 2 ? 34 : 31, -10 + i * 4); for (let i = 0; i <= 5; i++) q.lineTo(i % 2 ? -34 : -31, 10 - i * 4); q.closePath();
          q.globalAlpha = 0.85; q.fillStyle = k; q.fill(); grain(q, 'linen', { scale: 0.25, alpha: 0.7 }); q.restore();
        }
      }, 2);
      const e = s / 420; // the drawing itself is 420 of the 500 across
      c.drawImage(sheetCv, V.x - 40 * e, V.y - 40 * e, 500 * e, 500 * e);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(paint, V.x, V.y, s, s);
      if (pick >= 0) c.drawImage(marks, V.x, V.y, s, s);
      c.globalAlpha = lineAlpha;
      c.drawImage(lines, V.x, V.y, s, s);
      c.globalAlpha = 1;
      grainCv ||= still(420, 420, q => { q.beginPath(); q.rect(0, 0, 420, 420); grain(q, 'paper', { scale: 0.42 }); grain(q, 'linen', { scale: 0.24, alpha: 0.35 }); }, 2);
      c.drawImage(grainCv, V.x, V.y, s, s);
      if (ctx.eve) { c.fillStyle = `rgba(46,30,66,${0.05 + 0.13 * lineAlpha})`; c.fillRect(V.x, V.y, s, s); }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let font = 0;
      pic.list.forEach((r, i) => {
        if (filled[i]) return;
        const rr = r.r * V.k;
        if (rr < 4) return;
        const x = V.x + r.x * V.k;
        const y = V.y + r.y * V.k;
        if (x < -20 || y < -20 || x > stage.w + 20 || y > stage.hh + 20) return;
        const label = String(r.c + 1);
        const f = Math.round(clamp(rr * (label.length > 1 ? 1.05 : 1.35), 7, 19));
        if (f !== font) { font = f; c.font = `700 ${f}px Figtree, sans-serif`; }
        c.fillStyle = r.c === pick ? '#2a2444' : '#8d87a5';
        c.fillText(label, x, y + 0.5);
      });
      if (pulse) {
        const r = pic.list[pulse.k];
        const x = V.x + r.x * V.k;
        const y = V.y + r.y * V.k;
        const q = (pulse.t * 3) % 1;
        c.strokeStyle = '#e2496b';
        c.lineWidth = 4 * (1 - q) + 1;
        c.globalAlpha = 1 - q;
        c.beginPath();
        c.arc(x, y, 14 + q * 34, 0, 7);
        c.stroke();
        c.globalAlpha = 1;
      }
      return fx.draw(c, dt);
    },
    // a drag that starts on a spot of the chosen color brushes, any other looks around
    down(p) { const g = over ? null : regionAt(p, 8); brush = g?.good ? g : V.k <= V.min * 1.03; },
    tap(p) {
      if (over) return;
      const g = regionAt(p, 13);
      if (!g) return;
      ctx.note('');
      if (g.good) { pulse = null; fill(g.k, g); return; }
      streak = 0;
      if (!filled[g.k]) { ctx.play('tap'); choose(pic.list[g.k].c); }
    },
    move(p, d) {
      if (d.moved < 9) return;
      if (!brush) { V.x += d.dx; V.y += d.dy; keepIn(); return; }
      if (over) return;
      if (brush.good) { if (!filled[brush.k]) fill(brush.k, brush); brush = true; ctx.note(''); }
      const steps = Math.ceil(Math.hypot(d.dx, d.dy) / 6);
      for (let i = 1; i <= steps && !over; i++) { const g = regionAt({ x: p.x - d.dx * (1 - i / steps), y: p.y - d.dy * (1 - i / steps) }); if (g?.good) fill(g.k, g); }
    },
    pinch(g) { V.x += g.dx; V.y += g.dy; zoomAt(g.x, g.y, g.scale); },
    wheel(p, dy) { zoomAt(p.x, p.y, Math.exp(-dy * 0.0016)); },
  };

  return {
    destroy() { dead = true; undress(); clearTimeout(boot); clearTimeout(soon); stage?.destroy(); bar?.remove(); paint.width = lines.width = marks.width = 1; },
    test: {
      ready: () => !!stage,
      step: () => { const k = filled.findIndex(f => !f); if (k < 0) return false; const r = pic.list[k]; pick = r.c; fill(k, r); return true; },
      left: () => filled.reduce((t, f) => t + (f ? 0 : 1), 0),
      pick: () => pick,
      aim: () => { const i = pic.list.findIndex((r, k) => !filled[k] && r.c === pick); if (i < 0) return null; const r = pic.list[i]; return [[{ x: V.x + r.x * V.k, y: V.y + r.y * V.k }]]; },
      info: () => ({ spots: pic.list.length, colors: pic.colors.length, small: pic.list.filter(r => r.r < 6).length }),
    },
  };
}

// Every picture is open from the start: tap any to color it.
export function gallery({ level, best, go, sheet }) {
  const count = Math.max(36, best + 11);
  const jobs = [];
  const grid = el('div', { class: 'pics' });
  for (let n = 1; n <= count; n++) {
    const cv = el('canvas', { width: 150, height: 150 });
    const st = load('state:color:' + n)?.state;
    const begun = st && st.done.length;
    grid.append(el('button', { class: n === level ? 'here' : '', onclick: () => go(n) }, cv, st?.fin ? '✓ ' + coloringName(n) : begun ? coloringName(n) + ' (started)' : coloringName(n)));
    jobs.push([n, cv, st?.fin]);
  }
  sheet({ title: 'Pictures', text: 'All open, and there are always more.', body: grid });
  grid.querySelector('.here')?.scrollIntoView({ block: 'center' });
  const work = () => {
    const until = performance.now() + 14;
    while (jobs.length && performance.now() < until) {
      const [n, cv, fin] = jobs.shift();
      const s = coloring(n);
      const ids = rasterize(s, 150);
      const c = cv.getContext('2d');
      const im = c.createImageData(150, 150);
      const p = new Uint32Array(im.data.buffer);
      const ink = s.shapes.map(q => pack(rgb(q.color).map(v => (fin ? v : Math.round(v * 0.32 + 255 * 0.68)))));
      for (let i = 0; i < p.length; i++) {
        const edge = (i % 150 < 149 && ids[i] !== ids[i + 1]) || (i < 150 * 149 && ids[i] !== ids[i + 150]);
        p[i] = edge ? pack([120, 112, 146], 255) : ink[ids[i] - 1] ?? PAPER;
      }
      c.putImageData(im, 0, 0);
    }
    if (jobs.length && grid.isConnected) setTimeout(work, 10);
  };
  setTimeout(work, 30);
}
