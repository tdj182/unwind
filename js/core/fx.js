// Little things that fly: lint, sparkles, thread ends, bubbles, hearts.
import { calm } from './ui.js';

export class Fx {
  constructor() { this.list = []; }
  // kind: spark, dot, fuzz, ring, heart, bubble, petal, patch
  burst(x, y, { n = 10, kind = 'spark', colors = ['#fff3bf', '#ffd257'], speed = 120, size = 5, life = 0.6, gravity = 0, spread = 6.283, aim = 0, drag = 2.2, from = 0 } = {}) {
    if (calm()) n = Math.min(n, 3);
    if (this.list.length > 260) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) {
      const a = aim + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.75);
      this.list.push({
        kind, x: x + Math.cos(a) * from, y: y + Math.sin(a) * from, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: size * (0.55 + Math.random() * 0.7), a: Math.random() * 6.28, va: (Math.random() - 0.5) * 9,
        c: colors[Math.floor(Math.random() * colors.length)], t: 0, life: life * (0.7 + Math.random() * 0.6), g: gravity, drag, bend: Math.random() * 2 - 1,
      });
    }
  }
  ring(x, y, r, color = '#fff', life = 0.45) { this.list.push({ kind: 'ring', x, y, vx: 0, vy: 0, r, a: 0, va: 0, c: color, t: 0, life, g: 0, drag: 0 }); }
  clear() { this.list.length = 0; }
  // call every frame; true while anything is still in the air
  draw(c, dt) {
    if (!this.list.length) return false;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt / p.life;
      if (p.t >= 1) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); continue; }
      const f = Math.max(0, 1 - p.drag * dt);
      p.vx *= f;
      p.vy = p.vy * f + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      const fade = p.t < 0.6 ? 1 : 1 - (p.t - 0.6) / 0.4;
      c.save();
      c.globalAlpha *= fade;
      c.translate(p.x, p.y);
      if (p.kind !== 'ring') c.rotate(p.a);
      c.fillStyle = c.strokeStyle = p.c;
      const r = p.r;
      c.beginPath();
      if (p.kind === 'spark') {
        const s = r * Math.sin(Math.PI * Math.min(1, p.t + 0.2));
        for (let k = 0; k < 8; k++) { const q = k % 2 ? s * 0.32 : s; c.lineTo(Math.cos(k * 0.7854) * q, Math.sin(k * 0.7854) * q); }
        c.fill();
      } else if (p.kind === 'dot') { c.arc(0, 0, r * (1 - p.t * 0.5), 0, 7); c.fill(); } else if (p.kind === 'fuzz') {
        c.lineWidth = Math.max(1, r * 0.34);
        c.lineCap = 'round';
        c.moveTo(-r, 0);
        c.quadraticCurveTo(0, p.bend * r * 1.6, r, 0);
        c.stroke();
      } else if (p.kind === 'ring') {
        c.lineWidth = 5 * (1 - p.t) + 0.5;
        c.globalAlpha *= 1 - p.t;
        c.arc(0, 0, r * (0.3 + p.t * 0.9), 0, 7);
        c.stroke();
      } else if (p.kind === 'heart') {
        const s = r * 1.1;
        c.rotate(-p.a);
        c.moveTo(0, s * 0.9);
        c.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.8, -s * 1.1, 0, -s * 0.35);
        c.bezierCurveTo(s * 0.8, -s * 1.1, s * 1.5, -s * 0.1, 0, s * 0.9);
        c.fill();
      } else if (p.kind === 'bubble') {
        c.lineWidth = 1.2;
        c.globalAlpha *= 0.8;
        c.arc(0, 0, r, 0, 7);
        c.stroke();
        c.globalAlpha *= 0.4;
        c.fill();
      } else if (p.kind === 'petal') { c.ellipse(0, 0, r, r * 0.5, 0, 0, 7); c.fill(); } else { c.rect(-r / 2, -r / 2, r, r); c.fill(); }
      c.restore();
    }
    return this.list.length > 0;
  }
}
