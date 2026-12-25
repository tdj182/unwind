// The front page: the cottage, today's puzzles, and the quilt of games.
import { ART, blockSvg, luckySvg, yarnSvg } from '../art.js';
import { GAMES } from '../games.js';
import { el, icons } from '../core/ui.js';
import { load, progress, isTricky, trackOf } from '../core/store.js';
import { play } from '../core/sound.js';
import { yarnNow, made } from '../core/wallet.js';
import { cat } from '../core/cat.js';
import { isEve } from '../core/theme.js';
import { nextThing } from '../logic/place.js';
import { dayKey, patchOf, puzzles } from '../logic/daily.js';
import { radio, options } from './settings.js';
import { playing } from '../core/radio.js';

// Stitches run round a patch as its levels are finished, ten to a lap.
function seam(done) {
  const share = done === 0 ? 0 : ((done - 1) % 10 + 1) * 10;
  const id = 'seam' + (seam.n = (seam.n || 0) + 1);
  const box = 'width="100%" height="100%" rx="13"';
  const svg = share
    ? `<svg class="seam" aria-hidden="true"><mask id="${id}"><rect ${box} pathLength="100" style="stroke:#fff;stroke-width:8;stroke-dasharray:${share} 100"/></mask><rect ${box}/><rect class="gold" ${box} mask="url(#${id})"/></svg>`
    : `<svg class="seam" aria-hidden="true"><rect ${box}/></svg>`;
  return el('span', { html: svg }).firstChild;
}

export function patch(g, go) {
  const hard = isTricky(g);
  const p = progress(trackOf(g, hard));
  return el('button', { class: `patch fab-${g.fabric}${g.wide ? ' wide' : ''}`, 'data-game': g.id, style: `--c:${g.color};--d:${g.dark}`, onclick: () => { play('tap'); go(g.id); } },
    el('span', { class: 'pic', html: ART[g.id]() }),
    el('span', { class: 'label' }, el('b', {}, g.name), el('small', {}, hard ? `Tricky, level ${p.level}` : p.done ? (g.levelName ? `${p.done} finished` : `Level ${p.level}`) : g.tag)),
    g.isNew && !p.done && !hard ? el('span', { class: 'new' }, 'New') : null,
    seam(p.done));
}

export const purse = go => el('button', { class: 'yarncount', 'aria-label': yarnNow() + ' yarn, open the cottage', onclick: () => { play('tap'); go('place'); } }, el('span', { html: yarnSvg('#e2557b') }), String(yarnNow()));

export function home(app, go) {
  const eve = isEve();
  const next = nextThing(made());
  const shot = load('placeShot' + (eve ? 'Eve' : ''), null) || `assets/home-${eve ? 'eve' : 'day'}.webp`;
  const key = dayKey(new Date());
  const got = load('days', {})[key] || [];
  const n = got.length;
  const can = next && yarnNow() >= next.slot.cost;
  const last = GAMES.find(g => g.id === load('last', null));
  const skipped = load('ads', 0);
  const mins = Math.round(skipped / 2);

  const on = playing();
  app.replaceChildren(el('main', { class: 'home' },
    el('header', { class: 'top' },
      el('h1', {}, 'Unwind'),
      purse(go),
      el('button', { class: 'round' + (on ? ' lit' : ''), 'aria-label': 'Radio', html: icons.radio, onclick: radio }),
      el('button', { class: 'round', 'aria-label': 'Settings', html: icons.gear, onclick: () => options(() => go('', true)) })),
    el('div', { class: 'hero' },
      el('button', { class: 'cottage', onclick: () => { play('tap'); go('place'); }, 'aria-label': 'Open the cottage' },
        el('img', { src: shot, alt: '', width: 760, height: 620 }),
        el('span', { class: 'sign' }, el('b', {}, `${cat().name}'s cottage`),
          el('small', {}, !next ? 'Everything is made. Change it any time.' : can ? `You can make: ${next.slot.name.toLowerCase()}` : `Next: ${next.slot.name.toLowerCase()}, ${next.slot.cost - yarnNow()} more yarn`))),
      el('button', { class: 'todaycard', onclick: () => { play('tap'); go('today'); } },
        el('span', { class: 'blockwrap', html: n ? blockSvg(patchOf(key), n) : '<span class="bare"></span>' }),
        el('span', { class: 'txt' }, el('b', {}, n === 3 ? 'Patch finished' : 'Today\'s patch'),
          el('small', {}, n === 3 ? 'A new one tomorrow' : `${3 - n} small ${3 - n === 1 ? 'puzzle' : 'puzzles'} to sew it`),
          el('span', { class: 'three' }, ...puzzles(key).map((q, i) => el('i', { class: got.includes(i) ? 'sewn' : '', style: `--c:${GAMES.find(g => g.id === q.game).color}` })))))),
    el('div', { class: 'headline' }, el('h2', {}, 'Games'),
      last ? el('button', { class: 'chip', onclick: () => { play('tap'); go(last.id); } }, `Carry on: ${last.name}`) : null),
    el('div', { class: 'quilt' }, ...GAMES.map(g => patch(g, go)),
      el('button', { class: 'patch wide lucky fab-dots', style: '--c:#fff0cf;--d:#c9a86a', onclick: () => { play('tap'); go(GAMES[Math.floor(Math.random() * GAMES.length)].id); } },
        el('span', { class: 'pic', html: luckySvg() }), el('span', { class: 'label' }, el('b', {}, 'Surprise me'), el('small', {}, 'Any game, whatever comes up')), seam(0))),
    el('p', { class: 'under' }, skipped
      ? `${skipped.toLocaleString('en-US')} ${skipped === 1 ? 'hint, undo or new level' : 'hints, undos and new levels'} so far, and not one 30 second ad.${mins > 1 ? ` That is about ${mins >= 120 ? Math.round(mins / 60) + ' hours' : mins + ' minutes'} saved.` : ''}`
      : 'The games from the ads. No ads, no lives, no timers, nothing to buy. Every hint, undo and extra slot is free.')));
}
