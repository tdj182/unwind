// The cat that lives in the cottage and looks in when something is finished.
import { load, save } from './store.js';

export const COATS = {
  ginger: { name: 'Ginger', base: '#f0a050', light: '#ffe6c4', dark: '#cf7a2e', eye: '#5a8a3c', stripes: true },
  tuxedo: { name: 'Tuxedo', base: '#3b3850', light: '#fff8ec', dark: '#2a2739', eye: '#e8c14a', bib: true },
  calico: { name: 'Calico', base: '#fdf3e4', light: '#ffffff', dark: '#e2a15a', eye: '#4f9a94', patch: ['#e8984c', '#4a4358'] },
  smoke: { name: 'Smoke', base: '#8f94ab', light: '#e3e6f0', dark: '#6d7290', eye: '#e0a53a', stripes: true },
  cream: { name: 'Cream', base: '#f6e3c5', light: '#fff9ee', dark: '#8a6750', eye: '#4d8fd1', points: true },
  midnight: { name: 'Midnight', base: '#2f2c44', light: '#4a4666', dark: '#211f32', eye: '#a6d14a' },
};

export const cat = () => Object.assign({ name: 'Bobbin', coat: 'ginger' }, load('cat', {}));
export const saveCat = c => save('cat', { ...cat(), ...c });

// Head and paws over an edge. mood: 'open', 'happy' (eyes shut), 'look'
export function peek({ coat = cat().coat, mood = 'happy' } = {}) {
  const k = COATS[coat] || COATS.ginger;
  const ink = '#2a2038';
  const ear = (x, s) => `<path d="M${x} 44C${x - 4 * s} 26 ${x - 2 * s} 12 ${x + 3 * s} 7C${x + 15 * s} 12 ${x + 26 * s} 22 ${x + 31 * s} 30Z" fill="${k.points ? k.dark : k.patch && s < 0 ? k.patch[1] : k.base}"/><path d="M${x + 5 * s} 34C${x + 3 * s} 25 ${x + 4 * s} 18 ${x + 6 * s} 14C${x + 13 * s} 18 ${x + 18 * s} 23 ${x + 21 * s} 28Z" fill="#f2a7a4"/>`;
  const eye = x => (mood === 'happy'
    ? `<path d="M${x - 8} 57q8-9 16 0" fill="none" stroke="${ink}" stroke-width="3.4" stroke-linecap="round"/>`
    : `<g class="blink"><ellipse cx="${x}" cy="55" rx="8" ry="9" fill="${k.eye}"/><ellipse cx="${x + (mood === 'look' ? 2 : 0)}" cy="55" rx="4.6" ry="7.6" fill="${ink}"/><circle cx="${x + 2.6}" cy="51.4" r="2.3" fill="#fff"/></g>`);
  const paw = x => `<g><rect x="${x - 13}" y="84" width="26" height="24" rx="12" fill="${k.bib || k.stripes ? k.light : k.points ? k.dark : k.base}"/><path d="M${x - 4} 98v7M${x + 4} 98v7" stroke="${ink}" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/></g>`;
  const whisk = [[-1, 0], [1, 0]].map(([s]) => `<path d="M${80 + s * 26} 68l${s * 24} -4M${80 + s * 26} 73l${s * 24} 3" stroke="#fff" stroke-opacity=".9" stroke-width="1.6" stroke-linecap="round"/>`).join('');
  return `<svg viewBox="0 0 160 108" class="peek" aria-hidden="true">${ear(39, 1)}${ear(121, -1)}` +
    `<path d="M32 66C32 38 52 24 80 24s48 14 48 42c0 22-20 36-48 36S32 88 32 66z" fill="${k.base}"/>` +
    (k.patch ? `<path d="M34 56c2-18 16-29 34-31-2 14-8 28-34 31z" fill="${k.patch[0]}"/><path d="M127 58c-3-18-14-29-30-33 0 14 8 30 30 33z" fill="${k.patch[1]}"/>` : '') +
    (k.stripes ? `<path d="M80 25v13M70 27l2 11M90 27l-2 11M34 62l11 2M35 72l10 0M126 62l-11 2M125 72l-10 0" stroke="${k.dark}" stroke-width="4.4" stroke-linecap="round"/>` : '') +
    (k.points ? `<ellipse cx="80" cy="66" rx="29" ry="24" fill="${k.dark}" opacity=".5"/>` : '') +
    `<path d="M80 62c12-5 27 3 25 17-1 12-13 19-25 19s-24-7-25-19c-2-14 13-22 25-17z" fill="${k.points ? k.dark : k.light}" ${k.points ? 'opacity=".55"' : ''}/>` +
    eye(60) + eye(100) + whisk +
    `<path d="M74.5 67.500h11c1 4-3 6.5-5.5 6.500s-6.5-2.5-5.5-6.500z" fill="#e87f86"/><path d="M80 74v4M80 78c-2 5-9 5-11 1M80 78c2 5 9 5 11 1" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>` +
    paw(44) + paw(116) + '</svg>';
}
