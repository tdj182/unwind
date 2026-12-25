// The little pictures on the home page patches.
import { stitched } from './logic/pictures.js';
import { darker, lighter, mix } from './core/stage.js';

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

/* ---------- the newer games ---------- */
const ballSvg = (x, y, r, c, face) => `<g transform="translate(${x} ${y}) scale(${r / 20})"><circle r="20" fill="${c}"/><g fill="none" stroke="${darker(c, 0.24)}" stroke-width="2.2" stroke-linecap="round"><path d="M-18-8C-6-16 8-15 17-9M-19-1C-6-10 9-9 19-2M-19 6C-6-3 9-2 19 5"/><path d="M-14 14C-4 6 8 8 15 13" /><path d="M-9 18C2 8 4-8-4-19M0 20C10 9 12-8 4-20"/></g><path d="M-13-11A17 17 0 01-3-17" stroke="#fff" stroke-opacity=".6" stroke-width="3.4" fill="none" stroke-linecap="round"/>${face ? '<g><circle cx="-6" cy="2" r="2.6" fill="#2a2038"/><circle cx="6" cy="2" r="2.6" fill="#2a2038"/><path d="M-3 6.500q3 3 6 0" stroke="#2a2038" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>' : ''}</g>`;
export const yarnSvg = (c = '#e2557b') => `<svg viewBox="0 0 44 44" aria-hidden="true">${ballSvg(22, 22, 20, c)}</svg>`;

ART.rugs = () => wrap(150, 104, `<g transform="rotate(-6 75 52)"><rect x="26" y="8" width="98" height="88" rx="3" fill="#a83246"/><rect x="32" y="14" width="86" height="76" fill="#f3dfb8"/><rect x="36" y="18" width="78" height="68" fill="#2f4a7a"/><path d="M75 24l28 28-28 28-28-28z" fill="#e0a34a"/><path d="M75 34l18 18-18 18-18-18z" fill="#a83246"/><circle cx="75" cy="52" r="7" fill="#f3dfb8"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<path d="M${30 + i * 8.2} 8v-7M${30 + i * 8.2} 96v7" stroke="#f3dfb8" stroke-width="2.6"/>`).join('')}<path d="M82 6c20 6 6 26 24 34 16 8 6 30 20 40l0-74z" fill="#6b4a30" opacity=".88"/></g>${[[52, 74, 13], [68, 84, 10], [40, 86, 9], [58, 62, 7], [30, 72, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".95"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.28}" fill="#cfe9f7"/>`).join('')}${img('sponge', 14, 40, 40, -14)}`);
ART.patches = () => {
  const t = (x, y, id, c, rot, o = 1) => `<g transform="rotate(${rot} ${x + 20} ${y + 20})" opacity="${o}"><rect x="${x}" y="${y + 3}" width="40" height="40" rx="9" fill="${darker(c, 0.35)}"/><rect x="${x}" y="${y}" width="40" height="40" rx="9" fill="${c}"/><rect x="${x + 3.5}" y="${y + 3.5}" width="33" height="33" rx="6" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="4 3.2"/>${img(id, x + 6, y + 6, 28)}</g>`;
  return wrap(140, 104, t(14, 10, 'cactus', '#cfe6c4', -4) + t(56, 6, 'peach', '#f7d9bd', 3) + t(94, 14, 'cactus', '#cfe6c4', 6) + t(34, 32, 'strawberry', '#fbd3da', -2) + t(76, 34, 'strawberry', '#fbd3da', 4) + t(54, 58, 'strawberry', '#fbd3da', 0));
};
ART.drop = () => wrap(140, 104, `<path d="M22 20v66a12 12 0 0012 12h72a12 12 0 0012-12V20" fill="#fff" fill-opacity=".4" stroke="#b67f45" stroke-width="6" stroke-linecap="round"/>${ballSvg(50, 70, 24, '#e2557b', 1)}${ballSvg(92, 76, 18, '#57b487', 1)}${ballSvg(76, 42, 13, '#4f9fdc', 1)}${ballSvg(102, 50, 9, '#8a6bd1')}${ballSvg(66, 8, 9, '#8a6bd1')}<path d="M66 20v10" stroke="#2a2444" stroke-opacity=".4" stroke-width="2.5" stroke-dasharray="3 5" stroke-linecap="round"/>`);
ART.tangle = () => {
  const p = [[18, 26], [96, 12], [196, 30], [214, 84], [120, 92], [34, 82]];
  const line = (a, b, c) => { const [x, y] = p[a]; const [u, v] = p[b]; return `<path d="M${x} ${y + 2}L${u} ${v + 2}" stroke="#2a2444" stroke-opacity=".18" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y}L${u} ${v}" stroke="${darker(c, 0.2)}" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M${x} ${y}L${u} ${v}" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="4 4"/>`; };
  return wrap(232, 108, line(0, 3, '#4f9fdc') + line(1, 5, '#e2557b') + line(2, 4, '#f5b83d') + line(0, 1, '#57b487') + line(5, 4, '#8a6bd1') + p.map(([x, y], i) => `<circle cx="${x + 1.5}" cy="${y + 4}" r="10" fill="#2a2444" fill-opacity=".25"/><circle cx="${x}" cy="${y}" r="10" fill="${['#e2557b', '#fff6e0', '#4f9fdc', '#ffd257', '#e2557b', '#4f9fdc'][i]}"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#fff" fill-opacity=".8"/>`).join(''));
};

/* ---------- merit badges ---------- */
const RIM = [null, ['#f1e4c6', '#c9b58c'], ['#dfe6ef', '#8b9ab3'], ['#ffd76a', '#c98a17']];
export function badgeSvg(b, tier) {
  const [lit, deep] = RIM[tier] || ['#cfc8d8', '#a49cb3'];
  const felt = tier ? b.felt : '#b9b2c4';
  const n = 40;
  const threads = Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI; return `<path d="M${(50 + Math.cos(a) * 41).toFixed(1)} ${(50 + Math.sin(a) * 41).toFixed(1)}L${(50 + Math.cos(a + 0.05) * 48.5).toFixed(1)} ${(50 + Math.sin(a + 0.05) * 48.5).toFixed(1)}"/>`; }).join('');
  return `<svg viewBox="0 0 100 103" class="merit${tier ? '' : ' none'}" aria-hidden="true"><circle cx="50" cy="53" r="48" fill="#1c1630" fill-opacity=".28"/><circle cx="50" cy="50" r="48" fill="${deep}"/><g stroke="${lit}" stroke-width="2.7" stroke-linecap="round">${threads}</g><circle cx="50" cy="50" r="40" fill="${felt}"/><circle cx="50" cy="50" r="40" fill="#fff" fill-opacity=".1"/><circle cx="50" cy="50" r="35.5" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.7" stroke-dasharray="4.5 3.6" stroke-linecap="round"/><image href="assets/items/${b.art}.webp" x="25" y="25" width="50" height="50"${tier ? '' : ' opacity=".35"'}/></svg>`;
}

/* ---------- quilt blocks ---------- */
// parts: how many of its three pieces are sewn on
export function blockSvg({ design, a, b, c }, parts = 3) {
  const S = [
    [`<path d="M30 0h30v30H30zM0 30h30v30H0zM60 30h30v30H60zM30 60h30v30H30z" fill="B"/>`, `<path d="M45 34l11 11-11 11-11-11z" fill="C"/><path d="M0 0h30L0 30zM90 0v30L60 0zM0 90V60l30 30zM90 90H60l30-30z" fill="C"/>`],
    [`<path d="M45 0l45 45-45 45L0 45z" fill="B"/>`, `<path d="M45 20l25 25-25 25-25-25z" fill="C"/><path d="M45 34l11 11-11 11-11-11z" fill="A"/>`],
    [`<path d="M30 30L15 0h30zM60 30V0h15zM30 60L0 45V15zM30 60v30H15zM60 60l15 30H45zM60 30l30 15v30z" fill="B"/>`, `<path d="M30 30h30v30H30z" fill="C"/><path d="M45 36l9 9-9 9-9-9z" fill="B"/>`],
    [`<path d="M0 0h45v45zM90 0v45H45zM90 90H45V45zM0 90V45h45z" fill="B"/>`, `<circle cx="45" cy="45" r="14" fill="C"/><circle cx="45" cy="45" r="6" fill="A"/>`],
    [`<path d="M0 0h18v90H0zM72 0h18v90H72zM18 0h54v18H18zM18 72h54v18H18z" fill="B"/>`, `<path d="M36 36h18v18H36z" fill="B"/><path d="M18 18h54v9H18zM18 63h54v9H18zM18 27h9v36h-9zM63 27h9v36h-9z" fill="C"/>`],
    [`<path d="M45 8c14 0 14 18 0 37-14-19-14-37 0-37zM45 82c-14 0-14-18 0-37 14 19 14 37 0 37zM8 45c0-14 18-14 37 0-19 14-37 14-37 0zM82 45c0 14-18 14-37 0 19-14 37-14 37 0z" fill="B"/>`, `<path d="M14 14c10-6 22 6 31 31-25-9-37-21-31-31zM76 14c6 10-6 22-31 31 9-25 21-37 31-31zM76 76c-10 6-22-6-31-31 25 9 37 21 31 31zM14 76c-6-10 6-22 31-31-9 25-21 37-31 31z" fill="C"/><circle cx="45" cy="45" r="7" fill="B"/>`],
    [`<path d="M0 0h45L0 45zM45 45h45L45 90zM45 0h45v0L45 45zM0 45h45L0 90z" fill="B"/>`, `<path d="M22 12l6 10-10 6zM67 57l6 10-10 6z" fill="C"/><circle cx="67" cy="22" r="7" fill="C"/><circle cx="22" cy="67" r="7" fill="C"/>`],
    [`<path d="M45 6l10 26 28-5-18 22 18 22-28-5-10 24-10-24-28 5 18-22L7 27l28 5z" fill="B"/>`, `<circle cx="45" cy="49" r="13" fill="C"/><circle cx="45" cy="49" r="5" fill="B"/>`],
    [`<path d="M45 78C18 58 10 44 13 30 17 14 37 13 45 29 53 13 73 14 77 30 80 44 72 58 45 78z" fill="B"/>`, `<path d="M45 64C29 51 24 43 26 35 28 27 40 26 45 36 50 26 62 27 64 35 66 43 61 51 45 64z" fill="C"/>`],
  ][design];
  const f = t => t.replaceAll('"A"', `"${a}"`).replaceAll('"B"', `"${b}"`).replaceAll('"C"', `"${c}"`);
  if (!parts) return '';
  return `<svg viewBox="0 0 90 90" aria-hidden="true"><rect width="90" height="90" fill="${a}"/><rect width="90" height="90" fill="#fff" fill-opacity=".12"/>${parts > 1 ? f(S[0]) : ''}${parts > 2 ? f(S[1]) : ''}<rect x="4" y="4" width="82" height="82" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.8" stroke-dasharray="5 4"/></svg>`;
}
export { mix };

// three patches tossed in the air
export const luckySvg = () => `<svg viewBox="0 0 200 108">${[[52, 58, -14, '#e2557b'], [104, 42, 9, '#57b487'], [154, 62, 20, '#4f9fdc']].map(([x, y, r, k]) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-24" y="-24" width="48" height="48" rx="9" fill="${k}"/><rect x="-19.500" y="-19.500" width="39" height="39" rx="6" fill="none" stroke="#fff6e0" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/><text y="10.500" text-anchor="middle" font-family="Bagel Fat One" font-size="30" fill="#fff6e0">?</text></g>`).join('')}</svg>`;
