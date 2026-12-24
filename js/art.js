// The little pictures on the home page patches.
import { stitched } from './logic/pictures.js';
import { darker, lighter } from './core/stage.js';

const wrap = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
const img = (id, x, y, s, rot = 0) => `<image href="assets/items/${id}.webp" x="${x}" y="${y}" width="${s}" height="${s}" transform="rotate(${rot} ${x + s / 2} ${y + s / 2})"/>`;

function cube(x, y, s, c, arrow) {
  const h = s * 0.5;
  const w = s * 0.866;
  const face = (pts, f) => `<path d="M${pts.map(p => p.join(' ')).join('L')}Z" fill="${f}" stroke="${f}" stroke-width="3" stroke-linejoin="round"/>`;
  const top = [[x, y - s], [x + w, y - h], [x, y], [x - w, y - h]];
  const left = [[x - w, y - h], [x, y], [x, y + s], [x - w, y + h]];
  const right = [[x + w, y - h], [x, y], [x, y + s], [x + w, y + h]];
  const a = 'M0-.3L.27.02H.1V.3H-.1V.02H-.27Z';
  const m = {
    top: `matrix(${w} ${h} ${-w} ${h} ${x} ${y - h}) rotate(${arrow[0]})`,
    left: `matrix(${w} ${h} 0 ${s} ${x - w / 2} ${y + h / 2}) rotate(${arrow[1]})`,
    right: `matrix(${w} ${-h} 0 ${s} ${x + w / 2} ${y + h / 2}) rotate(${arrow[2]})`,
  };
  return face(top, lighter(c, 0.28)) + face(left, c) + face(right, darker(c, 0.2)) +
    Object.values(m).map(t => `<path d="${a}" fill="#fff" transform="${t}"/>`).join('');
}

function bottle(x, layers, tilt = 0, cx = 0, cy = 0) {
  const id = 'b' + Math.round(x * 10);
  const shape = 'M0 0h26v62a13 13 0 01-26 0z';
  return `<g transform="rotate(${tilt} ${cx} ${cy}) translate(${x} 20)"><clipPath id="${id}"><path d="${shape}"/></clipPath><path d="${shape}" fill="#fff" fill-opacity=".55"/>` +
    `<g clip-path="url(#${id})">${layers.map((c, i) => `<rect x="-2" y="${58 - i * 17}" width="30" height="18" fill="${c}"/>`).join('')}</g>` +
    `<path d="${shape}" fill="none" stroke="#2a2444" stroke-width="3"/><path d="M-3 0h32" stroke="#2a2444" stroke-width="5" stroke-linecap="round"/></g>`;
}

const button = (x, y, r, c) => `<g transform="translate(${x} ${y})"><circle r="${r}" cy="2" fill="${darker(c, 0.35)}"/><circle r="${r}" fill="${c}"/><circle r="${r * 0.68}" fill="none" stroke="${darker(c, 0.22)}" stroke-width="1.6"/>${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => `<circle cx="${a * r * 0.24}" cy="${b * r * 0.24}" r="${r * 0.13}" fill="${darker(c, 0.6)}"/>`).join('')}</g>`;

export const ART = {
  color() {
    const cols = ['#e2557b', '#ffd257', '#3f9fd1', '#57b487', '#8a6bd1'];
    const petals = Array.from({ length: 10 }, (_, i) => {
      const done = i < 6;
      return `<g transform="rotate(${i * 36} 60 54)"><path d="M60 54C40 34 46 8 60 2c14 6 20 32 0 52z" fill="${done ? cols[i % 5] : '#fffaf0'}" stroke="#2a2444" stroke-width="2"/>${done ? '' : `<text x="60" y="24" transform="rotate(${-i * 36} 60 20)" font-size="11" font-weight="800" text-anchor="middle" fill="#2a2444" font-family="Figtree">${(i % 5) + 1}</text>`}</g>`;
    }).join('');
    const pots = cols.map((c, i) => `<circle cx="${150 + (i % 3) * 34}" cy="${30 + Math.floor(i / 3) * 38}" r="14" fill="${c}" stroke="#fffaf0" stroke-width="3"/><text x="${150 + (i % 3) * 34}" y="${34.5 + Math.floor(i / 3) * 38}" font-size="13" font-weight="800" text-anchor="middle" fill="${i === 1 ? '#2a2444' : '#fff'}" font-family="Figtree">${i + 1}</text>`).join('');
    return wrap(240, 108, `${petals}<circle cx="60" cy="54" r="11" fill="#ffd257" stroke="#2a2444" stroke-width="2"/>${pots}<path d="M212 72l16-26 9 5.5-16 26-10 5z" fill="#2a2444"/>`);
  },
  unravel() {
    const p = stitched(0, 16);
    let out = '';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const c = p.colors[p.cells[y * 16 + x]];
      if (y > 12 && x > 8 + ((x * 7) % 3)) continue;
      const [a, b] = [x * 5.6 + 6, y * 5.6 + 2];
      out += `<path d="M${a + 0.6} ${b + 0.4}l2.2 4.4l2.2-4.4" stroke="${c}" stroke-width="2.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    out += '<path d="M72 74C78 104 96 60 116 84" stroke="#e23e57" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    out += '<g transform="translate(132 76)"><rect x="-19" y="-24" width="38" height="8" rx="4" fill="#c98f4e"/><rect x="-19" y="16" width="38" height="8" rx="4" fill="#a9713f"/><rect x="-14" y="-17" width="28" height="34" rx="6" fill="#e23e57"/><path d="M-13-9l26 5M-13-2l26 5M-13 5l26 5" stroke="#b92a4b" stroke-width="2"/></g>';
    return wrap(160, 104, out);
  },
  cubes: () => wrap(120, 112, cube(60, 74, 26, '#f28a45', [0, 0, 90]) + cube(37.5, 61, 26, '#e2557b', [90, 180, 0]) + cube(82.5, 61, 26, '#8a6bd1', [180, 90, 0]) + cube(60, 36, 26, '#ffcf3f', [270, 0, 0])),
  tidy: () => wrap(150, 104, img('teddy-bear', 8, 28, 62, -14) + img('broom', 76, 0, 86, 8) + img('books', 46, 62, 42, 9) + '<path d="M16 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM66 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/>'),
  arrows: () => wrap(130, 104, [['M16 92V52H46V22', 'M46 4l-13 20h26z', '#2a2444'], ['M72 92V62H100V40', '', '#2a2444'], ['M74 16H104', '', '#2a2444']].map(([d], i) => {
    const c = ['#fff6e0', '#ffd257', '#ff9db5'][i];
    const tip = ['M46 4l-13 20h26z', 'M100 24l-13 20h26z', 'M124 16l-20-13v26z'][i];
    return `<path d="${d}" stroke="${c}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${tip}" fill="${c}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>`;
  }).join('')),
  pour: () => wrap(130, 104, bottle(16, ['#3f9fd1', '#3f9fd1', '#ffd257']) + bottle(52, ['#e2557b', '#57b487', '#e2557b', '#3f9fd1']) + bottle(88, ['#57b487', '#ffd257'])),
  shelf: () => wrap(150, 104, `<rect x="6" y="6" width="138" height="94" rx="8" fill="#a9713f"/><rect x="13" y="13" width="124" height="80" rx="4" fill="#7a4d33"/><rect x="9" y="50" width="132" height="7" fill="#c98f4e"/>${img('teapot', 16, 14, 37)}${img('cupcake', 57, 14, 37)}${img('teapot', 97, 14, 37)}${img('strawberry', 16, 56, 37)}${img('strawberry', 57, 56, 37)}${img('strawberry', 97, 56, 37)}`),
  buttons: () => wrap(140, 104, `<g transform="rotate(-9 70 54)"><rect x="14" y="16" width="88" height="66" rx="14" fill="#57b487"/><rect x="20" y="22" width="76" height="54" rx="9" fill="none" stroke="#fff6e0" stroke-width="2" stroke-dasharray="6 5"/></g><g transform="rotate(16 80 60)"><rect x="42" y="46" width="88" height="32" rx="16" fill="#ffd257"/><rect x="47" y="51" width="78" height="22" rx="11" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 5"/></g>${button(33, 35, 11, '#e2557b')}${button(84, 27, 11, '#3f9fd1')}${button(56, 53, 11, '#8a6bd1')}${button(108, 68, 11, '#e2557b')}`),
  blocks() {
    const cell = (x, y, c, k) => `<g transform="translate(${x} ${y})"><rect width="21" height="21" rx="4" fill="${c}"/>${k ? '<circle cx="10.5" cy="10.5" r="4.5" fill="#fff" fill-opacity=".5"/>' : '<path d="M10.5 4l6.5 6.5-6.5 6.5L4 10.5z" fill="#fff" fill-opacity=".45"/>'}<rect x="2.5" y="2.5" width="16" height="16" rx="2.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-dasharray="3 2.5"/></g>`;
    let s = '';
    for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) if (!(x === 2 && y === 0)) s += cell(12 + x * 23, 54 + y * 23, ['#3f9fd1', '#e2557b', '#57b487', '#f28a45', '#8a6bd1'][(x + y * 2) % 5], (x + y) % 2);
    s += `<g transform="rotate(-7 70 24)">${cell(58, 2, '#ffd257', 1)}${cell(58, 25, '#ffd257', 1)}${cell(35, 2, '#ffd257', 1)}</g>`;
    return wrap(138, 104, s);
  },
};
