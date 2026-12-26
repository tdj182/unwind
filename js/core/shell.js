// The frame round every game: top bar, free boosters, levels, saving, winning.
import { makeRng } from './rng.js';
import { load, save, drop, progress, saveProgress, isTricky, setTricky, trackOf } from './store.js';
import { play, buzz, loop, hushLoops } from './sound.js';
import { icons, el, sheet, closeSheet, toast, banner, confetti } from './ui.js';
import { scheme } from './theme.js';
import { earn, made, yarnNow, bump, count, freshBadges } from './wallet.js';
import { peek } from './cat.js';
import { nextThing } from '../logic/place.js';
import { TIERS, whatOf } from '../logic/badges.js';
import { badgeSvg, yarnSvg } from '../art.js';
import { switches } from '../views/settings.js';

const CHEERS = ['Lovely.', 'So tidy.', 'Nicely done.', 'Smooth.', 'That was satisfying.', 'Beautiful.', 'Look at you go.', 'All sorted.'];
const NO_AD = [
  'A 30 second ad would go here. It doesn\'t.',
  'Nothing to buy, nothing to watch.',
  'No lives to refill. Keep going as long as you like.',
  'The X button would be tiny and fake. There isn\'t one.',
  'Still free. Still no ads.',
  'You will not be asked to rate this app.',
  'No countdown. No special offer. Just the next one.',
];

export function countAd(n = 1) {
  save('ads', load('ads', 0) + n);
  bump('skipped', n);
}

export function showBadges(wait = 900) {
  freshBadges().forEach(({ badge, tier }, i) => {
    banner(el('div', { class: 'gotbadge' }, el('span', { html: badgeSvg(badge, tier) }), el('p', {}, el('b', {}, badge.name), `${TIERS[tier]} badge: ${badge.tiers[tier - 1].toLocaleString('en-US')} ${whatOf(badge, badge.tiers[tier - 1])}`)), wait + i * 3600);
    setTimeout(() => play('badge'), wait + i * 3600);
  });
}

// daily: { key, label, level, done(), next() } plays one set puzzle outside the
// numbered levels
export function openGame(root, meta, { goHome, goPlace, daily = null }) {
  let tricky = !daily && isTricky(meta); // the daily puzzles are the same for everyone
  let prog = progress(trackOf(meta, tricky));
  let helped = false; // a hint, undo or extra was used on this level
  let running = null;
  let token = 0;
  let mod = null;
  let over = false;
  const look = scheme(meta);

  const title = el('b', {}, meta.short || meta.name);
  const pill = el('button', { class: 'pill', onclick: () => (daily ? menu() : pickLevel()) });
  const bar = el('i');
  const note = el('p', { class: 'note', 'aria-live': 'polite' });
  const stageEl = el('div', { class: 'stage' });
  const toolsEl = el('footer', { class: 'tools' });
  const screen = el('section', { class: `play scene-${meta.scene} game-${meta.id}${look.eve ? ' dusk' : ''}`, style: `--a:${look.a};--ad:${look.ad};--cloth:${look.cloth};--note:${look.ink}` },
    el('header', { class: 'bar' },
      el('button', { class: 'round', 'aria-label': daily ? 'Back to today' : 'Back to all games', html: icons.back, onclick: goHome }),
      el('div', { class: 'who' }, title, pill),
      el('button', { class: 'round', 'aria-label': 'Menu', html: icons.menu, onclick: () => menu() })),
    el('div', { class: 'track', 'aria-hidden': 'true' }, bar),
    note, stageEl, toolsEl);
  root.replaceChildren(screen);

  const stateKey = n => (daily ? 'state:day:' + meta.id : 'state:' + trackOf(meta, tricky) + (meta.perLevel ? ':' + n : ''));
  const stamp = n => (daily ? daily.key + '/' + n : n);

  function stop() {
    token++;
    hushLoops();
    running?.destroy?.();
    running = null;
    stageEl.replaceChildren();
    toolsEl.replaceChildren();
  }

  async function begin(level, { fresh = false } = {}) {
    stop();
    closeSheet();
    over = false;
    const mine = token;
    if (!daily) {
      prog.level = level;
      prog.best = Math.max(prog.best, level);
      saveProgress(trackOf(meta, tricky), prog);
      save('last', meta.id);
    }
    pill.textContent = daily ? daily.label : meta.levelName ? meta.levelName(level) : (tricky ? 'Tricky ' : 'Level ') + level;
    note.textContent = '';
    bar.style.width = '0%';
    if (fresh) drop(stateKey(level));
    if (!mod) {
      stageEl.append(el('p', { class: 'wait' }, 'Getting it ready...'));
      try {
        mod = await meta.load();
      } catch {
        if (mine !== token) return;
        stageEl.replaceChildren(el('p', { class: 'wait' }, 'That did not load. Check the connection and go back to try again.'));
        return;
      }
      if (mine !== token) return;
      stageEl.replaceChildren();
    }
    const kept = load(stateKey(level));
    const live = () => mine === token;
    const fits = kept && kept.level === stamp(level) && (kept.v || 1) === (meta.v || 1);
    helped = !!(fits && kept.helped);
    let state = fits ? kept.state : null;
    const write = () => save(stateKey(level), { level: stamp(level), v: meta.v || 1, state, helped });
    // runs a booster; one that only says it cannot do anything is not held against you
    let refused = false;
    const help = run => {
      if (!live() || over) return run?.();
      const had = helped;
      refused = false;
      helped = true;
      run?.();
      if (refused) helped = had;
      if (live() && !over) write();
    };
    const ctx = {
      stageEl, level, live, eve: look.eve, ink: look.ink, daily: !!daily, tricky,
      rng: makeRng(meta.id + ':' + level),
      saved: fits ? kept.state : null,
      keep: s => { if (live() && !over) { state = s; write(); } },
      note: text => { note.textContent = text; },
      progress: f => { bar.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; },
      toast: text => { refused = true; toast(text); },
      play, buzz, loop, count: bump,
      tools(list) {
        toolsEl.replaceChildren(...list.map(t => el('button', { class: 'tool' + (t.on ? ' on' : '') + (t.kind ? ' ' + t.kind : ''), 'data-tool': t.id, onclick: e => { play('tap'); if (t.plain) { t.run(e.currentTarget); return; } countAd(); const b = e.currentTarget; if (meta.tricky) help(() => t.run(b)); else t.run(b); } },
          el('span', { class: 'disc', html: icons[t.icon] }), t.count ? el('span', { class: 'left', 'aria-label': `${t.count} to do` }, String(t.count)) : null, el('span', {}, t.label))));
        return toolsEl;
      },
      // a new rule, explained the first time it turns up
      twist(id, name, text) {
        const seen = load('twists', []);
        if (seen.includes(id)) return;
        save('twists', [...seen, id]);
        setTimeout(() => { if (live()) sheet({ title: name, text, kind: 'new', buttons: [{ label: 'Got it', main: true }] }); }, 350);
      },
      win: opts => { if (live() && !over) { over = true; hushLoops(); won(level, opts); } },
      stuck: ({ text, buttons, title: t }) => {
        if (!live() || over) return;
        play('bump');
        sheet({ title: t || 'All tangled up', text, top: el('span', { class: 'cat', html: peek({ mood: 'look' }) }), buttons: [...(meta.tricky ? buttons.map(b => ({ ...b, run: () => help(b.run) })) : buttons), { label: 'Start this one over', run: () => begin(level, { fresh: true }) }] });
      },
      restart: () => begin(level, { fresh: true }),
      go: n => begin(n),
      gallery: () => pickLevel(),
      menu,
    };
    running = mod.start(ctx) || {};
    if (tricky && level === 1 && !state) note.textContent = meta.tricky;
    window.__game = running; // for the browser tests
    window.__game.level = level;
  }

  function won(level, { title: t, text, wait = 500, body, again } = {}) {
    if (!meta.perLevel || daily) drop(stateKey(level));
    countAd();
    const clean = !!meta.tricky && !daily && !helped;
    const h = new Date().getHours();
    bump('wins');
    bump('win-' + meta.id);
    if (count('win-' + meta.id) === 1) bump('tried');
    if (h >= 22 || h < 4) bump('late');
    if (h >= 4 && h < 8) bump('early');
    let got = meta.pay || 3;
    let gift = false;
    if (daily) got += daily.done();
    else {
      prog.done++;
      prog.best = Math.max(prog.best, level + 1);
      prog.level = level + 1;
      if (clean && !(prog.stars ||= []).includes(level)) prog.stars.push(level);
      saveProgress(trackOf(meta, tricky), prog);
    }
    if (count('wins') % 5 === 0) { gift = true; got += 5; }
    const had = yarnNow();
    earn(got);
    const mine = token;
    bar.style.width = '100%';
    setTimeout(() => {
      if (mine !== token) return;
      play('win');
      buzz(20);
      confetti();
      const more = daily?.next();
      const can = affordable();
      sheet({
        kind: 'won', shut: false,
        top: el('span', { class: 'cat', html: peek({ mood: 'happy' }) }),
        title: t || CHEERS[Math.floor(Math.random() * CHEERS.length)],
        text: text || NO_AD[Math.floor(Math.random() * NO_AD.length)],
        body: el('div', {}, clean ? el('p', { class: 'clean' }, el('span', { html: icons.star }), 'Clean finish: no hints, undos or extras') : null, body, purse(had, got, gift)),
        buttons: [
          can ? { label: 'Make the ' + can.slot.name.toLowerCase(), run: () => goPlace(can) }
            : daily ? { label: 'Back to today', run: goHome }
              : { label: again || 'All games', run: again ? () => begin(level, { fresh: true }) : goHome },
          !daily ? { label: meta.nextLabel || 'Next level', main: true, run: () => begin(level + 1) }
            : more ? { label: 'Next puzzle', main: true, run: more } : { label: 'See the quilt', main: true, run: goHome },
        ],
      });
      showBadges(1700);
    }, wait);
  }

  function affordable() {
    const next = nextThing(made());
    return next && yarnNow() >= next.slot.cost ? next : null;
  }

  // what was earned, and how close the next thing for the cottage is
  function purse(had, got, gift) {
    const next = nextThing(made());
    const num = el('b', {}, String(had));
    const line = el('i');
    const box = el('div', { class: 'purse' },
      el('span', { class: 'ball', html: yarnSvg('#e2557b') }), num,
      el('div', { class: 'to' },
        el('p', {}, el('strong', {}, `+${got} yarn`), next ? el('span', {}, `Next: ${next.slot.name.toLowerCase()} (${next.slot.cost})`) : null),
        next ? el('div', { class: 'meter' }, line) : null,
        gift ? el('small', {}, 'With 5 extra. Every fifth win has a bonus.') : null));
    const cost = next?.slot.cost || 1;
    line.style.width = Math.min(100, had / cost * 100) + '%';
    const step = Math.min(130, 1100 / got);
    for (let i = 1; i <= got; i++) setTimeout(() => {
      if (!box.isConnected) return;
      num.textContent = String(had + i);
      line.style.width = Math.min(100, (had + i) / cost * 100) + '%';
      box.classList.remove('hop');
      void box.offsetWidth;
      box.classList.add('hop');
      play('coin', i);
    }, 650 + i * step);
    return box;
  }

  // Cozy or Tricky, both open from the start; each keeps its own place
  function modes() {
    if (!meta.tricky || daily) return null;
    const pick = on => {
      if (on === tricky) return;
      play('tap');
      setTricky(meta, on);
      stop();
      tricky = on;
      prog = progress(trackOf(meta, tricky));
      begin(prog.level);
    };
    return el('div', {},
      el('div', { class: 'seg', role: 'group', 'aria-label': 'Difficulty' }, ...[[false, 'Cozy'], [true, 'Tricky']].map(([on, name]) => el('button', { 'aria-pressed': String(tricky === on), onclick: () => pick(on) }, name))),
      el('p', { class: 'modenote' }, 'Tricky: ' + meta.tricky[0].toLowerCase() + meta.tricky.slice(1)));
  }

  function pickLevel() {
    if (mod?.gallery) return mod.gallery({ level: prog.level, best: prog.best, go: n => begin(n), sheet });
    const top = prog.best;
    const from = Math.max(1, top - 59);
    const grid = el('div', { class: 'levels' }, ...Array.from({ length: top - from + 1 }, (_, i) => {
      const n = from + i;
      const star = prog.stars?.includes(n);
      return el('button', { class: n === prog.level ? 'here' : '', 'aria-label': star ? `${n}, clean finish` : null, onclick: () => begin(n) }, String(n), star ? el('span', { class: 'star', html: icons.star }) : null);
    }));
    sheet({
      title: meta.name, text: 'Play any level again, or jump ahead. Skipping is free.' + (meta.tricky ? ' A star marks a level won without hints, undos or extras.' : ''), body: el('div', {}, modes(), grid),
      buttons: [{ label: 'Skip to level ' + (top + 1), run: () => { countAd(); begin(top + 1); } }],
    });
    grid.querySelector('.here')?.scrollIntoView({ block: 'center' });
  }

  function menu() {
    sheet({
      title: meta.name, text: meta.how, body: el('div', {}, modes(), switches()),
      buttons: [
        { label: 'Start over', run: () => begin(daily ? daily.level : prog.level, { fresh: true }) },
        daily ? null : { label: meta.gallery ? 'Pick a picture' : 'Pick a level', run: () => pickLevel() },
        { label: 'Keep playing', main: true },
      ].filter(Boolean),
    });
  }

  begin(daily ? daily.level : prog.level);
  return { destroy() { stop(); closeSheet(); screen.remove(); } };
}
