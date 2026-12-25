// The badge sash.
import { badgeSvg } from '../art.js';
import { BADGES, TIERS, tierOf, whatOf } from '../logic/badges.js';
import { el, sheet } from '../core/ui.js';
import { count } from '../core/wallet.js';
import { play } from '../core/sound.js';
import { purse } from './home.js';

const say = n => n.toLocaleString('en-US');

export function badges(app, go) {
  const list = BADGES.map(b => ({ b, tier: tierOf(b, count), n: count(b.stat) }));
  const got = list.reduce((t, x) => t + x.tier, 0);
  const card = ({ b, tier, n }) => {
    const goal = b.tiers[Math.min(tier, 2)];
    const from = tier ? b.tiers[tier - 1] : 0;
    return el('button', { class: 'meritcard', onclick: () => {
      play('tap');
      sheet({
        title: b.name, kind: 'won meritsheet', text: `${say(n)} ${whatOf(b, n)} so far.`,
        body: el('div', {}, el('div', { class: 'bigbadge', html: badgeSvg(b, tier) }), el('div', { class: 'tiers' }, ...b.tiers.map((t, i) => el('span', { class: tier > i ? 'got' : '' }, el('b', {}, TIERS[i + 1]), say(t))))),
        buttons: [{ label: 'Nice', main: true }],
      });
    } }, el('span', { html: badgeSvg(b, tier) }), el('b', {}, b.name),
    tier === 3 ? el('small', {}, 'Gold') : el('span', { class: 'meter' }, el('i', { style: `width:${Math.min(100, Math.max(0, (n - from) / (goal - from) * 100))}%` })),
    tier === 3 ? null : el('small', {}, `${say(n)} of ${say(goal)}`));
  };
  app.replaceChildren(el('main', { class: 'home view' },
    el('header', { class: 'top' }, el('h1', {}, 'Badges'), purse(go)),
    el('p', { class: 'lead' }, `${got} of ${BADGES.length * 3} earned. Each one comes in cotton, silver and gold.`),
    el('div', { class: 'merits' }, ...list.map(card))));
}
