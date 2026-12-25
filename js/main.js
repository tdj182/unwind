// Which screen is showing. Addresses: #/ #/today #/place #/badges #/<game>
// #/day/<date>/<0 to 2>
import { GAMES, gameOf } from './games.js';
import { openGame } from './core/shell.js';
import { icons, el, closeSheet } from './core/ui.js';
import { load, save, progress } from './core/store.js';
import { play } from './core/sound.js';
import { dress } from './core/theme.js';
import { bump, count, earn, flush } from './core/wallet.js';
import { home } from './views/home.js';
import { today, sew, left, dayName } from './views/today.js';
import { badges } from './views/badges.js';
import { place } from './views/place.js';
import { keepOffline, renew } from './core/offline.js';
import { puzzles, dayKey, FIRST } from './logic/daily.js';

const app = document.getElementById('app');
// (made here if the page itself is an older saved one)
const nav = document.getElementById('nav') || document.body.appendChild(el('nav', { id: 'nav', 'aria-label': 'Main' }));
let now = null; // the open game or cottage
let want = null; // a thing to open the cottage on

const go = (id, same) => { const h = id ? '#/' + id : '#/'; if (same || location.hash === h) route(); else location.hash = h; };

const TABS = [['', 'Games', 'games'], ['today', 'Today', 'day'], ['place', 'Cottage', 'house'], ['badges', 'Badges', 'badge']];
function tabs(at) {
  nav.hidden = at === null;
  if (at === null) return;
  nav.replaceChildren(...TABS.map(([id, name, icon]) => el('button', { 'aria-current': id === at ? 'page' : null, onclick: () => { play('tap'); go(id); } }, el('span', { html: icons[icon] }), name)));
}

// Levels finished before yarn and badges existed still count.
function catchUp() {
  if (load('caught', 0)) return;
  save('caught', 1);
  let n = 0;
  for (const g of GAMES) { const d = progress(g.id).done; if (d) { n += d; bump('win-' + g.id, d); bump('tried'); } }
  if (n) { bump('wins', n); earn(n * 3); }
  if (load('ads', 0)) bump('skipped', load('ads', 0) - count('skipped'));
  flush();
}

function route() {
  if (renew()) return;
  closeSheet();
  now?.destroy();
  now = null;
  dress();
  scrollTo(0, 0);
  const path = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
  const meta = gameOf(path[0]);
  const goPlace = thing => { want = thing; go('place'); };
  document.title = 'Unwind: the games from the ads, without the ads';
  if (meta) {
    tabs(null);
    document.title = meta.name + ' | Unwind';
    now = openGame(app, meta, { goHome: () => go(''), goPlace });
  } else if (path[0] === 'day' && /^\d{4}-\d\d-\d\d$/.test(path[1]) && path[1] >= FIRST && path[1] <= dayKey(new Date()) && /^[012]$/.test(path[2])) {
    const [, key, n] = path;
    const p = puzzles(key)[+n];
    const g = gameOf(p.game);
    tabs(null);
    document.title = `${g.name}, ${dayName(key)} | Unwind`;
    now = openGame(app, g, {
      goHome: () => go('today' + (key === dayKey(new Date()) ? '' : '/' + key)), goPlace,
      daily: { key: `${key}/${n}`, label: dayName(key), level: p.level, done: () => sew(key, +n), next: () => { const l = left(key)[0]; return l ? () => go(`day/${key}/${l.i}`) : null; } },
    });
  } else if (path[0] === 'today') { tabs('today'); document.title = 'Today | Unwind'; today(app, go, /^\d{4}-\d\d-\d\d$/.test(path[1] || '') ? path[1] : null); } else if (path[0] === 'place') {
    tabs('place');
    document.title = 'The cottage | Unwind';
    now = place(app, go, want);
    want = null;
  } else if (path[0] === 'badges') { tabs('badges'); document.title = 'Badges | Unwind'; badges(app, go); } else { tabs(''); home(app, go); }
}

catchUp();
addEventListener('hashchange', route);
document.addEventListener('gesturestart', e => e.preventDefault()); // Safari page zoom
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.play, .place')) e.preventDefault(); });
// coming back in the evening, or the next day
let left_ = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) left_ = Date.now();
  else if (!now && Date.now() - left_ > 6e5) route();
});
route();

window.__started = true; // see index.html
keepOffline(() => !!now);
