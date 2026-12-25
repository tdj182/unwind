// Yarn (earned by finishing things, spent on the cottage), counters, badges.
// Never sold, never needed to play: there is a button that simply gives more.
import { load, save } from './store.js';
import { BADGES, tierOf } from '../logic/badges.js';
import { STARTER } from '../logic/place.js';

const listeners = new Set();
export const onYarn = f => { listeners.add(f); return () => listeners.delete(f); };

// what has been made for the cottage: { 'room/slot': look }
export const made = () => load('place', STARTER);

export const yarnNow = () => load('yarn', 0);
export function earn(n) {
  const y = yarnNow() + n;
  save('yarn', y);
  bump('yarn', n);
  for (const f of listeners) f(y, n);
  return y;
}
export function spend(n) {
  const y = yarnNow();
  if (y < n) return false;
  save('yarn', y - n);
  for (const f of listeners) f(y - n, -n);
  return true;
}

let stats = null;
let later = 0;
const book = () => (stats ||= load('stats', {}));
export const count = name => book()[name] || 0;
export function bump(name, n = 1) {
  book()[name] = (book()[name] || 0) + n;
  // stitches come by the hundred: write them down together
  if (!later) later = setTimeout(flush, 800);
}
export function best(name, n) { if (n > count(name)) { book()[name] = n; flush(); } }
export function flush() {
  clearTimeout(later);
  later = 0;
  if (stats) save('stats', stats);
}
export function forget() { stats = null; clearTimeout(later); later = 0; }
if (typeof addEventListener !== 'undefined') {
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

// Badges that reached a new tier since last asked: [{ badge, tier }]
export function freshBadges() {
  const had = load('badges', {});
  const news = [];
  for (const b of BADGES) {
    const t = tierOf(b, count);
    if (t > (had[b.id] || 0)) { news.push({ badge: b, tier: t }); had[b.id] = t; }
  }
  if (news.length) { save('badges', had); flush(); }
  return news;
}
