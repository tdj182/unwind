import { ART } from './art.js';
import { openGame } from './core/shell.js';
import { coloringName } from './logic/pictures.js';
import { load, wipe, progress, settings, saveSettings } from './core/store.js';
import { icons, el, sheet, closeSheet, toast } from './core/ui.js';
import { play } from './core/sound.js';

export const GAMES = [
  {
    id: 'unravel', name: 'Unravel', tag: 'Pull the yarn out of the picture', fabric: 'gingham', wide: true,
    color: '#f5b83d', dark: '#c98a17', back: '#fdf1d6', cloth: 'weave',
    how: 'Tap a spool to put it on the rack. It winds in its color from the bottom of the picture and leaves when it is full. If the rack fills up with spools that have nothing to pull, undo or add a peg.',
    load: () => import('./games/unravel.js'),
  },
  {
    id: 'cubes', name: 'Cube Away', tag: 'Tap blocks out along their arrows', fabric: 'dots',
    color: '#7cc3ea', dark: '#3f8dbb', back: '#e3f2fb', cloth: 'dots',
    how: 'Drag to turn the shape. Tap a block and it flies off the way its arrow points, if nothing is in front of it. You can never get stuck.',
    load: () => import('./games/cubes.js'),
  },
  {
    id: 'tidy', name: 'Tidy Up', tag: 'Scrub, toss and put away', fabric: 'stripe',
    color: '#7fd0a5', dark: '#3f9d6d', back: '#e4f6ec', cloth: 'weave',
    how: 'Rub the grime off with your finger, drag trash to the can and laundry to the basket, and put everything else back on its shadow.',
    load: () => import('./games/tidy.js'), nextLabel: 'Next room',
  },
  {
    id: 'color', name: 'Color by Number', short: 'Color', tag: 'Fill in pictures and endless mandalas', fabric: 'twill', wide: true, perLevel: true,
    color: '#f392ab', dark: '#cf557a', back: '#fdeaef', cloth: 'weave', levelName: coloringName,
    how: 'Pick a color, then tap the spots with its number. Pinch or scroll to zoom, drag to look around. Hint takes you to the next spot.',
    load: () => import('./games/color.js'), nextLabel: 'Next picture',
  },
  {
    id: 'arrows', name: 'Arrow Out', tag: 'Untangle a page of arrows', fabric: 'plaid',
    color: '#b3a0ee', dark: '#7259c4', back: '#eeeafc', cloth: 'weave',
    how: 'Tap an arrow and it slides off the page, head first, if its way is clear. Bumping into another arrow costs nothing.',
    load: () => import('./games/arrows.js'),
  },
  {
    id: 'pour', name: 'Pour', tag: 'Sort the colors into bottles', fabric: 'dots',
    color: '#fb9d80', dark: '#d2623f', back: '#feeee8', cloth: 'weave',
    how: 'Tap a bottle, then tap where to pour it. Colors only go on top of the same color, or into an empty bottle. Sort them all to finish.',
    load: () => import('./games/pour.js'),
  },
  {
    id: 'shelf', name: 'Shelf Sort', tag: 'Match three on a shelf', fabric: 'stripe',
    color: '#e3a3dd', dark: '#ad5da6', back: '#fbecf9', cloth: 'dots',
    how: 'Drag things between cubbies. Three alike in one cubby get packed away, and an empty cubby brings its next row forward.',
    load: () => import('./games/shelf.js'),
  },
  {
    id: 'buttons', name: 'Loose Buttons', tag: 'The screw one, with buttons', fabric: 'twill',
    color: '#6cc5c1', dark: '#2f8d8a', back: '#e1f4f3', cloth: 'dots',
    how: 'Tap a button to pop it off, if no felt is covering it. It goes in the tin of its color, or waits on the tray. Felt with no buttons left falls away.',
    load: () => import('./games/buttons.js'),
  },
  {
    id: 'blocks', name: 'Quilt Blocks', tag: 'Fill rows and columns', fabric: 'gingham', wide: true,
    color: '#9db4f0', dark: '#5a76c9', back: '#e9eefc', cloth: 'weave', nextLabel: 'Next quilt',
    how: 'Drag the pieces onto the quilt. A full row or column is stitched off and makes room. Finish enough rows to complete the quilt.',
    load: () => import('./games/blocks.js'),
  },
];

const app = document.getElementById('app');
let game = null;

const go = id => { location.hash = id ? '#/' + id : '#/'; };

// Gold stitches run round a patch as its levels are finished, ten to a lap.
function seam(done) {
  const share = done === 0 ? 0 : ((done - 1) % 10 + 1) * 10;
  const id = 'seam' + (seam.n = (seam.n || 0) + 1);
  const box = 'width="100%" height="100%" rx="10"';
  if (!share) return el('span', { html: `<svg class="seam" aria-hidden="true"><rect ${box}/></svg>` }).firstChild;
  return el('span', { html: `<svg class="seam" aria-hidden="true"><mask id="${id}"><rect ${box} pathLength="100" style="stroke:#fff;stroke-width:8;stroke-dasharray:${share} 100"/></mask><rect ${box}/><rect class="gold" ${box} mask="url(#${id})"/></svg>` }).firstChild;
}

function home() {
  game?.destroy();
  game = null;
  document.title = 'Unwind: the games from the ads, without the ads';
  const patches = GAMES.map(g => {
    const p = progress(g.id);
    return el('button', { class: `patch fab-${g.fabric}${g.wide ? ' wide' : ''}`, style: `--c:${g.color}`, onclick: () => { play('tap'); go(g.id); } },
      el('span', { class: 'pic', html: ART[g.id]() }),
      el('span', { class: 'label' }, el('b', {}, g.name), el('small', {}, p.done ? (g.levelName ? `${p.done} finished` : `Level ${p.level}`) : g.tag)),
      seam(p.done));
  });
  const skipped = load('ads', 0);
  const mins = Math.round(skipped / 2);
  app.replaceChildren(el('main', { class: 'home' },
    el('header', {},
      el('div', {}, el('h1', {}, 'Unwind'), el('p', { class: 'lead' }, 'The games from the ads. No ads, no lives, no timers, nothing to buy.')),
      el('button', { class: 'round', 'aria-label': 'Settings', html: icons.gear, onclick: options })),
    el('div', { class: 'quilt' }, ...patches),
    el('div', { class: 'under' },
      el('button', { class: 'btn main', style: 'color:var(--ink);flex:0 1 220px', onclick: () => { play('tap'); go(GAMES[Math.floor(Math.random() * GAMES.length)].id); } }, 'Surprise me'),
      el('p', {}, skipped ? `${skipped} ${skipped === 1 ? 'hint, undo or new level' : 'hints, undos and new levels'} so far, and not one 30 second ad.${mins > 1 ? ` That is about ${mins} minutes saved.` : ''}` : 'Every hint, undo and extra slot is free, as many as you like.'))));
}

function options() {
  const flip = (name, key) => {
    const b = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(settings[key]), onclick: () => {
      settings[key] = !settings[key];
      saveSettings();
      b.setAttribute('aria-checked', String(settings[key]));
      play('tap');
    } }, name, el('i'));
    return b;
  };
  const apple = /iPhone|iPad/.test(navigator.userAgent);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  sheet({
    title: 'Settings',
    text: installed ? 'Progress is kept on this device.' : apple
      ? 'To play offline and keep your progress safe, tap Share, then Add to Home Screen.'
      : 'Progress is kept in this browser. Add the page to your home screen to play it like an app, even offline.',
    body: el('div', { class: 'switches' }, flip('Sound', 'sound'), navigator.vibrate ? flip('Vibration', 'buzz') : null),
    buttons: [
      { label: 'Erase all progress', run: () => sheet({ title: 'Erase everything?', text: 'Every game goes back to level 1. This cannot be undone.', buttons: [{ label: 'Erase', run: () => { wipe(); home(); toast('All cleared. Fresh start.'); } }, { label: 'Keep it', main: true }] }) },
      { label: 'Done', main: true },
    ],
  });
}

function route() {
  closeSheet();
  const id = location.hash.replace(/^#\/?/, '');
  const meta = GAMES.find(g => g.id === id);
  if (!meta) return home();
  game?.destroy();
  document.title = meta.name + ' | Unwind';
  scrollTo(0, 0);
  game = openGame(app, meta, () => go(''));
}

addEventListener('hashchange', route);
document.addEventListener('gesturestart', e => e.preventDefault()); // Safari page zoom
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.play')) e.preventDefault(); });
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* still works online */ });
