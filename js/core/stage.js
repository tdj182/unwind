// A crisp canvas that only redraws while something moves, with one-finger
// (tap, drag) and two-finger (pan, pinch) input.
export const ease = {
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  line: t => t,
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Tweens that anything with a wake() can own.
export class Tweens {
  constructor(wake) { this.list = []; this.wake = wake; }
  add({ dur = 0.25, delay = 0, fn = ease.out, on, done }) {
    const tw = { t: -delay, dur, fn, on, done };
    this.list.push(tw);
    if (delay === 0) on?.(fn(0));
    this.wake();
    return new Promise(res => { tw.res = res; });
  }
  step(dt) {
    if (!this.list.length) return false;
    for (const tw of this.list.slice()) {
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = tw.dur <= 0 ? 1 : Math.min(1, tw.t / tw.dur);
      tw.on?.(tw.fn(k));
      if (k >= 1) {
        const i = this.list.indexOf(tw);
        if (i >= 0) this.list.splice(i, 1);
        tw.done?.();
        tw.res?.();
      }
    }
    return true;
  }
  clear() { this.list = []; }
}

// One finger taps and drags, two pan and pinch. Works on any element.
export function gestures(c, h, wake = () => {}) {
  const pts = new Map();
  const at = e => {
    const r = c.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  let moved = 0;
  let start = null;
  let gesture = null;
  const two = () => {
    const [a, b] = [...pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };
  c.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    try { c.setPointerCapture(e.pointerId); } catch { /* made-up pointers in tests */ }
    const p = at(e);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      start = p;
      moved = 0;
      gesture = null;
      h.down?.(p);
    } else if (pts.size === 2) {
      gesture = two();
      moved = 99;
      h.cancel?.();
    }
    wake();
  });
  c.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') h.hover?.(at(e)); return; }
    const p = at(e);
    const was = pts.get(e.pointerId);
    pts.set(e.pointerId, p);
    if (pts.size === 1 && !gesture) {
      moved = Math.max(moved, Math.hypot(p.x - start.x, p.y - start.y));
      h.move?.(p, { dx: p.x - was.x, dy: p.y - was.y, moved });
    } else if (pts.size === 2 && gesture) {
      const g = two();
      h.pinch?.({ x: g.x, y: g.y, scale: g.d / gesture.d, dx: g.x - gesture.x, dy: g.y - gesture.y });
      gesture = g;
    }
    wake();
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    const p = at(e);
    pts.delete(e.pointerId);
    if (pts.size === 0) {
      if (!gesture) {
        if (e.type !== 'pointercancel' && moved < 9) h.tap?.(p);
        h.up?.(p, moved);
      }
      gesture = null;
    }
    wake();
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
  c.addEventListener('wheel', e => { if (h.wheel) { e.preventDefault(); h.wheel(at(e), e.deltaY); wake(); } }, { passive: false });
}

export class Stage {
  // handlers: draw(ctx, dt, now) -> true to keep going, size(w, h),
  // tap(p), down(p), move(p, d), up(p), pinch({x, y, scale, dx, dy}), wheel(p, dy)
  constructor(el, handlers) {
    this.h = handlers;
    this.el = el;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'board';
    el.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.w = this.h0 = 0;
    this.dead = false;
    this.asleep = true;
    this.last = 0;
    this.tweens = new Tweens(() => this.wake());
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(el);
    this.bind();
    this.fit();
  }
  fit() {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.w = r.width;
    this.hh = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.h.size?.(this.w, this.hh);
    this.wake();
  }
  tween(o) { return this.tweens.add(o); }
  wake() {
    if (!this.asleep || this.dead) return;
    this.asleep = false;
    this.last = 0;
    requestAnimationFrame(n => this.frame(n));
  }
  frame(now) {
    if (this.dead) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    const busy = this.tweens.step(dt);
    if (this.dead) return;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.hh);
    const more = this.h.draw(c, dt, now / 1000);
    if (busy || more || this.tweens.list.length) requestAnimationFrame(n => this.frame(n));
    else this.asleep = true;
  }
  bind() { this.unbind = gestures(this.canvas, this.h, () => this.wake()); }
  destroy() {
    this.dead = true;
    this.tweens.clear();
    this.ro.disconnect();
    this.canvas.remove();
  }
}

export function roundRect(c, x, y, w, h, r) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

// Mix two #rrggbb colors, or lighten and darken one.
const parse = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = parse(a);
  const B = parse(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const lighter = (c, t) => mix(c, '#ffffff', t);
export const darker = (c, t) => mix(c, '#1a1430', t);
export function isLight(c) {
  const [r, g, b] = parse(c);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}

const images = new Map();
export function itemImage(id, onload) {
  let im = images.get(id);
  if (!im) {
    im = new Image();
    im.src = `assets/items/${id}.webp`;
    images.set(id, im);
  }
  if (!im.complete && onload) im.addEventListener('load', onload, { once: true });
  return im;
}
