// Color by Number: the drawing is cut into outlined regions, each with a number.
import { coloring, coloringName, rasterize } from '../logic/pictures.js';
import { load } from '../core/store.js';
import { Stage, clamp, lerp, ease, isLight } from '../core/stage.js';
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
  return { n, label, order, from, list, colors };
}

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
  let pulse = null;
  let lineAlpha = 1;
  let streak = 0;
  let sized = false;
  let tick = 0;

  ctx.stageEl.append(el('p', { class: 'wait' }, 'Drawing the lines...'));
  const boot = setTimeout(build, 30);

  function build() {
    pic = regions(coloring(ctx.level));
    const { n, label, list } = pic;
    ctx.stageEl.replaceChildren();
    filled = new Uint8Array(list.length);
    for (const k of ctx.saved?.done || []) if (k < list.length) filled[k] = 1;
    paint.width = paint.height = lines.width = lines.height = marks.width = marks.height = n;
    const pc = paint.getContext('2d');
    img = pc.createImageData(n, n);
    px = new Uint32Array(img.data.buffer);
    const ink = pic.colors.map(c => pack(rgb(c)));
    for (let p = 0; p < n * n; p++) px[p] = filled[label[p]] ? ink[list[label[p]].c] : PAPER;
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
      bar.append(el('button', { class: 'sw', style: `--s:${c};--t:${isLight(c) ? '#2a2444' : '#fff'}`, 'aria-label': `Color ${i + 1}`, onclick: () => { ctx.play('tap'); choose(i); } }, el('span', {}, String(i + 1))));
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

  const home = () => { const k = Math.min(stage.w - 20, stage.hh - 12) / pic.n; return { k, x: (stage.w - k * pic.n) / 2, y: (stage.hh - k * pic.n) / 2 }; };
  function size() {
    const h = stage ? home() : { k: Math.min(this_w() - 20, this_h() - 12) / pic.n };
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
    const ink = pack(rgb(colors[list[k].c]));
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
      for (; shown < to; shown++) for (const p of rings[shown]) px[p] = ink;
      pc.putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    }, done: () => { if (!dead) shadeSoon(); } });
    tally();
    const done = [];
    filled.forEach((f, i) => { if (f) done.push(i); });
    ctx.keep({ done, fin: done.length === list.length });
    if (done.length === list.length) return finish();
    if (!left(list[k].c)) {
      ctx.play('match');
      const c = nextColor(list[k].c);
      setTimeout(() => { if (!dead && pick === list[k].c) choose(c); }, 260);
    }
    return mc;
  }
  let soon = 0;
  function shadeSoon() { clearTimeout(soon); soon = setTimeout(() => { if (!dead) { shade(); stage.wake(); } }, 40); }

  async function finish() {
    over = true;
    pick = -1;
    [...bar.children].forEach(b => b.classList.remove('on'));
    glide(home());
    await stage.tween({ dur: 0.9, on: t => { lineAlpha = 1 - t * 0.75; } });
    if (dead) return;
    const shot = document.createElement('canvas');
    shot.width = shot.height = 520;
    shot.className = 'shot';
    const c = shot.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(paint, 0, 0, 520, 520);
    c.globalAlpha = 0.25;
    c.drawImage(lines, 0, 0, 520, 520);
    ctx.win({ title: coloringName(ctx.level), body: shot, wait: 300 });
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
      c.fillStyle = 'rgba(42,36,68,.15)';
      c.fillRect(V.x - 6, V.y - 2, s + 12, s + 12);
      c.fillStyle = '#fff';
      c.fillRect(V.x - 6, V.y - 6, s + 12, s + 12);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(paint, V.x, V.y, s, s);
      if (pick >= 0) c.drawImage(marks, V.x, V.y, s, s);
      c.globalAlpha = lineAlpha;
      c.drawImage(lines, V.x, V.y, s, s);
      c.globalAlpha = 1;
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
      return false;
    },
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
      if (V.k > V.min * 1.03) { V.x += d.dx; V.y += d.dy; keepIn(); } else if (!over) { const g = regionAt(p); if (g?.good) fill(g.k, g); }
    },
    pinch(g) { V.x += g.dx; V.y += g.dy; zoomAt(g.x, g.y, g.scale); },
    wheel(p, dy) { zoomAt(p.x, p.y, Math.exp(-dy * 0.0016)); },
  };

  return {
    destroy() { dead = true; clearTimeout(boot); clearTimeout(soon); stage?.destroy(); bar?.remove(); paint.width = lines.width = marks.width = 1; },
    test: {
      ready: () => !!stage,
      step: () => { const k = filled.findIndex(f => !f); if (k < 0) return false; const r = pic.list[k]; pick = r.c; fill(k, r); return true; },
      left: () => filled.reduce((t, f) => t + (f ? 0 : 1), 0),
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
