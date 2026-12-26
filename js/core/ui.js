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
  star: svg('<path d="M12 3.5l2.6 5.4 5.900.8-4.3 4.100 1 5.900L12 16.900l-5.2 2.800 1-5.900-4.3-4.100 5.900-.8z" fill="currentColor"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  snip: svg('<circle cx="6.5" cy="6.5" r="2.7"/><circle cx="6.5" cy="17.5" r="2.7"/><path d="M8.8 8L20 18M8.8 16L20 6"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.5 12h2.500M19 12h2.500M5.3 5.300l1.8 1.800M16.9 16.900l1.8 1.800M18.7 5.300l-1.8 1.800M7.1 16.900l-1.8 1.8"/>'),
  moon: svg('<path d="M20 14.500A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.500z"/>'),
  radio: svg('<rect x="3.5" y="9" width="17" height="11" rx="3"/><path d="M8 9l9-5"/><circle cx="8.7" cy="14.5" r="2.2"/><path d="M14 13h3.500M14 16h3.5"/>'),
  games: svg('<rect x="4" y="4" width="7" height="7" rx="2"/><path d="M17 4l3.5 6h-7z"/><circle cx="7.5" cy="17" r="3.5"/><path d="M14 14l6 6M20 14l-6 6"/>'),
  day: svg('<rect x="4" y="5.5" width="16" height="15" rx="3"/><path d="M4 10.500h16M8.5 3.500v4M15.5 3.500v4M9 15.500l2 2 4-4"/>'),
  house: svg('<path d="M4 11.500L12 4.500l8 7"/><path d="M6 10.500V20h12v-9.5"/><path d="M10.5 20v-5h3v5"/>'),
  badge: svg('<circle cx="12" cy="9.5" r="5.5"/><path d="M8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7"/>'),
  paw: svg('<ellipse cx="12" cy="15.5" rx="4.2" ry="3.5"/><circle cx="6" cy="11" r="1.5"/><circle cx="9.5" cy="7" r="1.5"/><circle cx="14.5" cy="7" r="1.5"/><circle cx="18" cy="11" r="1.5"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  mallet: svg('<path d="M4 9l6-6 6 6-6 6zM12.5 12.5L20 20"/>'),
  hose: svg('<path d="M4 8h7l3 3v3h-4l-1.5-2H4z"/><path d="M17 11.500h.01M20 9.500h.01M20 13.500h.01M18.5 16.500h.01" stroke-width="3"/>'),
  soap: svg('<path d="M8 10h8v9a2 2 0 01-2 2h-4a2 2 0 01-2-2z"/><path d="M12 10V6h4M9 6h5"/>'),
  brush: svg('<rect x="4" y="8" width="16" height="5" rx="2.5"/><path d="M6.5 13v5M10 13v5M14 13v5M17.5 13v5"/>'),
  drops: svg('<path d="M12 4c3 4 4.5 6.2 4.5 8.500a4.5 4.5 0 01-9 0C7.5 10.2 9 8 12 4z"/>'),
  blade: svg('<path d="M5 6h14v4H5zM12 10v11"/>'),
  vinegar: svg('<path d="M10 3h4v4l2.500 3.500V19a2 2 0 01-2 2h-5a2 2 0 01-2-2v-8.500L10 7z"/><path d="M7.5 14h9"/>'),
  soda: svg('<path d="M6 7h12v14H6zM6 7l2-4h8l2 4"/><path d="M10 13h.01M14 13h.01M12 16.500h.01" stroke-width="3"/>'),
  ice: svg('<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500"/>'),
  wand: svg('<path d="M5 19L15 9M17 3v4M15 5h4M19.5 11v3M18 12.500h3"/>'),
  aside: svg('<path d="M12 4v11M7.5 10.500L12 15l4.5-4.500M5 20h14"/>'),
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
export function sheet({ title, text, body, top, buttons = [], shut = true, onshut, kind = '' }) {
  closeSheet();
  const before = document.activeElement;
  const box = el('div', { class: 'sheet ' + kind, role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' });
  const veil = el('div', { class: 'veil' }, el('div', { class: 'wrap' }, box));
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
    veil.addEventListener('click', e => { if (e.target === veil || e.target.classList.contains('wrap')) me.shut(); });
  }
  if (top) box.before(el('div', { class: 'above' }, top));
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
// A badge slides in from the top, one after the other.
export function banner(node, wait = 0) {
  const b = el('div', { class: 'banner', role: 'status' }, node);
  setTimeout(() => {
    document.body.append(b);
    setTimeout(() => b.classList.add('off'), 3200);
    setTimeout(() => b.remove(), 3700);
  }, wait);
}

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
