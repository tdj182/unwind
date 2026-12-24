// Icons, bottom sheets, toasts and the thread confetti.
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const icons = {
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  menu: svg('<path d="M5 7h14M5 12h14M5 17h14"/>'),
  undo: svg('<path d="M9 6L4 11l5 5"/><path d="M4 11h9a6 6 0 010 12h-1" transform="translate(0 -3)"/>'),
  hint: svg('<path d="M9 18h6M10 21h4"/><path d="M8.5 15c-1.6-1.2-2.8-3-2.8-5.2A6.3 6.3 0 0112 3.5a6.3 6.3 0 016.3 6.3c0 2.2-1.2 4-2.8 5.2z"/>'),
  shuffle: svg('<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.8 0 3-1.3 4-3M13 10c1-1.7 2.2-3 4-3h3"/><path d="M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  restart: svg('<path d="M20 12a8 8 0 11-2.6-5.9"/><path d="M20.5 3v4.5H16"/>'),
  skip: svg('<path d="M5 5l8 7-8 7zM18 5v14"/>'),
  find: svg('<circle cx="11" cy="11" r="6"/><path d="M16 16l4.5 4.5"/>'),
  gallery: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  fit: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  dice: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01" stroke-width="3"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  snip: svg('<circle cx="6.5" cy="6.5" r="2.7"/><circle cx="6.5" cy="17.5" r="2.7"/><path d="M8.8 8L20 18M8.8 16L20 6"/>'),
  sponge: svg('<rect x="4" y="9" width="16" height="9" rx="3"/><path d="M8 5.5h.01M13 4.5h.01M17 6h.01M9 13h.01M14 14h.01" stroke-width="3"/>'),
};

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return n;
}

let openSheet = null;
export function closeSheet() {
  openSheet?.shut();
}

// body: a node or nothing; buttons: [{label, run, main}]
export function sheet({ title, text, body, buttons = [], shut = true, onshut, kind = '' }) {
  closeSheet();
  const before = document.activeElement;
  const box = el('div', { class: 'sheet ' + kind, role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' });
  const veil = el('div', { class: 'veil' }, box);
  const me = {
    shut() {
      if (openSheet !== me) return;
      openSheet = null;
      removeEventListener('keydown', key);
      veil.classList.add('gone');
      setTimeout(() => veil.remove(), 180);
      before?.focus?.({ preventScroll: true });
      onshut?.();
    },
  };
  const key = e => { if (e.key === 'Escape' && shut) me.shut(); };
  if (shut) {
    box.append(el('button', { class: 'x', 'aria-label': 'Close', html: icons.close, onclick: () => me.shut() }));
    veil.addEventListener('click', e => { if (e.target === veil) me.shut(); });
  }
  box.append(el('h2', {}, title));
  if (text) box.append(el('p', {}, text));
  if (body) box.append(body);
  if (buttons.length) {
    box.append(el('div', { class: 'row' }, ...buttons.map(b =>
      el('button', { class: 'btn' + (b.main ? ' main' : ''), onclick: () => { me.shut(); b.run?.(); } }, b.label))));
  }
  document.body.append(veil);
  openSheet = me;
  addEventListener('keydown', key);
  (box.querySelector('.btn.main') || box).focus({ preventScroll: true });
  return me;
}

let toastTimer = 0;
export function toast(text) {
  let t = document.querySelector('.toast');
  if (!t) {
    t = el('div', { class: 'toast', role: 'status' });
    document.body.append(t);
  }
  t.textContent = text;
  t.classList.remove('on');
  void t.offsetWidth;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Buttons and snips of thread, falling.
export function confetti() {
  if (calm()) return;
  const cv = el('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(cv);
  const d = Math.min(devicePixelRatio || 1, 2);
  const W = innerWidth;
  const H = innerHeight;
  cv.width = W * d;
  cv.height = H * d;
  const c = cv.getContext('2d');
  const colors = ['#e2557b', '#f5b83d', '#3f9fd1', '#57b487', '#8a6bd1', '#ee7b5b', '#fff6e0'];
  const bits = Array.from({ length: 90 }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: H * 0.45,
    vx: (Math.random() - 0.5) * W * 1.1, vy: -H * (0.35 + Math.random() * 0.75),
    r: 5 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 12,
    c: colors[i % colors.length], button: Math.random() < 0.4, bend: Math.random() * 2 - 1,
  }));
  let last = 0;
  let life = 0;
  const step = now => {
    const dt = last ? Math.min(0.04, (now - last) / 1000) : 0.016;
    last = now;
    life += dt;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, W, H);
    for (const b of bits) {
      b.vy += H * 1.5 * dt;
      b.vx *= 1 - dt * 1.2;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.a);
      if (b.button) {
        c.fillStyle = b.c;
        c.beginPath();
        c.arc(0, 0, b.r, 0, 7);
        c.fill();
        c.fillStyle = 'rgba(30,20,50,.45)';
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          c.beginPath();
          c.arc(x * b.r * 0.28, y * b.r * 0.28, b.r * 0.14, 0, 7);
          c.fill();
        }
      } else {
        c.strokeStyle = b.c;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-b.r * 1.4, 0);
        c.quadraticCurveTo(0, b.bend * b.r * 2, b.r * 1.4, 0);
        c.stroke();
      }
      c.restore();
    }
    if (life < 2.6) requestAnimationFrame(step);
    else cv.remove();
  };
  requestAnimationFrame(step);
}
