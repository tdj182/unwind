// Today's three puzzles and the month's quilt.
import { ART, blockSvg } from '../art.js';
import { gameOf } from '../games.js';
import { el, icons } from '../core/ui.js';
import { load, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { bump, best, earn } from '../core/wallet.js';
import { dayKey, puzzles, patchOf, monthGrid, FIRST } from '../logic/daily.js';
import { purse } from './home.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parse = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayName = key => { const d = parse(key); return key === dayKey(new Date()) ? 'Today' : `${MONTHS[d.getMonth()]} ${d.getDate()}`; };

// Mark puzzle i of a day done. Returns the extra yarn it is worth.
export function sew(key, i) {
  const days = load('days', {});
  const got = days[key] || [];
  if (got.includes(i)) return 0;
  days[key] = [...got, i];
  save('days', days);
  if (days[key].length < 3) return 2;
  bump('days');
  const month = key.slice(0, 7);
  const n = Object.entries(days).filter(([k, v]) => k.startsWith(month) && v.length === 3).length;
  best('month', n);
  const all = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  if (n === all) earn(30);
  return 6;
}
export const left = key => { const got = load('days', {})[key] || []; return puzzles(key).map((p, i) => ({ ...p, i })).filter(p => !got.includes(p.i)); };

let shown = null; // month being looked at: [year, month]
export function today(app, go, key = null) {
  const now = dayKey(new Date());
  key = key || now;
  const d = parse(key);
  shown = [d.getFullYear(), d.getMonth()];
  const days = load('days', {});
  const quilt = el('div', { class: 'month' });

  const card = k => {
    const got = days[k] || [];
    const list = puzzles(k);
    return el('section', { class: 'daycard' },
      el('div', { class: 'big', html: got.length ? blockSvg(patchOf(k), got.length) : '<span class="bare"></span>' }),
      el('div', { class: 'daytxt' }, el('h2', {}, k === now ? 'Today\'s patch' : dayName(k)),
        el('p', {}, got.length === 3 ? 'All sewn. It is part of the quilt below.' : got.length ? 'Each puzzle sews on another piece.' : 'Finish three small puzzles to sew it into the quilt.')),
      el('div', { class: 'puzzles' }, ...list.map((p, i) => {
        const g = gameOf(p.game);
        const ok = got.includes(i);
        return el('button', { class: `mini fab-${g.fabric}${ok ? ' done' : ''}`, style: `--c:${g.color};--d:${g.dark}`, onclick: () => { play('tap'); go(`day/${k}/${i}`); } },
          el('span', { class: 'pic', html: ART[g.id]() }), el('b', {}, g.name), ok ? el('span', { class: 'tick' }, 'Sewn') : null);
      })));
  };
  const top = el('div', {}, card(key));

  const paint = () => {
    const [y, m] = shown;
    const keys = monthGrid(y, m);
    const real = keys.filter(Boolean);
    const n = real.filter(k => days[k]?.length === 3).length;
    const can = dir => { const q = dayKey(new Date(y, m + dir + (dir < 0 ? 1 : 0), dir < 0 ? 0 : 1)); return dir < 0 ? q >= FIRST : q <= now; };
    quilt.replaceChildren(
      el('div', { class: 'monthbar' },
        el('button', { class: 'round', 'aria-label': 'Month before', html: icons.back, disabled: !can(-1), onclick: () => { shown = m ? [y, m - 1] : [y - 1, 11]; paint(); } }),
        el('div', {}, el('h2', {}, `${MONTHS[m]} quilt`), el('p', {}, n === real.length ? 'Finished, every single patch' : `${n} of ${real.length} patches`)),
        el('button', { class: 'round', 'aria-label': 'Month after', html: icons.next, disabled: !can(1), onclick: () => { shown = m === 11 ? [y + 1, 0] : [y, m + 1]; paint(); } })),
      el('div', { class: 'sheetquilt' + (n === real.length ? ' whole' : '') }, ...keys.map(k => {
        if (!k) return el('span', { class: 'gap' });
        const got = days[k]?.length || 0;
        const open = k <= now && k >= FIRST;
        return el('button', { class: `sq${k === key ? ' here' : ''}${got ? '' : ' empty'}`, disabled: !open, 'aria-label': `${dayName(k)}, ${got} of 3`, html: got ? blockSvg(patchOf(k), got) : `<span>${+k.slice(8)}</span>`, onclick: () => { key = k; play('tap'); top.replaceChildren(card(k)); paint(); top.scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
      })),
      el('p', { class: 'small' }, 'Missed a day? Tap it and play it whenever you like.'));
  };
  paint();
  app.replaceChildren(el('main', { class: 'home view slim' }, el('header', { class: 'top' }, el('h1', {}, 'Today'), purse(go)), top, quilt));
}
