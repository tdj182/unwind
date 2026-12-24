// The frame round every game: top bar, free boosters, levels, saving, winning.
import { makeRng } from './rng.js';
import { load, save, drop, progress, saveProgress, settings, saveSettings } from './store.js';
import { play, buzz } from './sound.js';
import { icons, el, sheet, closeSheet, toast, confetti } from './ui.js';

const CHEERS = ['Lovely.', 'So tidy.', 'Nicely done.', 'Smooth.', 'That was satisfying.', 'Beautiful.', 'Look at you go.', 'All sorted.'];
const NO_AD = [
  'A 30 second ad would go here. It doesn\'t.',
  'Nothing to buy, nothing to watch.',
  'No lives to refill. Keep going as long as you like.',
  'The X button would be tiny and fake. There isn\'t one.',
  'Still free. Still no ads.',
  'You will not be asked to rate this app.',
];

export function countAd(n = 1) {
  save('ads', load('ads', 0) + n);
}

export function openGame(root, meta, goHome) {
  const prog = progress(meta.id);
  let running = null;
  let token = 0;
  let mod = null;
  let over = false;

  const title = el('b', {}, meta.short || meta.name);
  const pill = el('button', { class: 'pill', onclick: () => pickLevel() });
  const bar = el('i');
  const note = el('p', { class: 'note', 'aria-live': 'polite' });
  const stageEl = el('div', { class: 'stage' });
  const toolsEl = el('footer', { class: 'tools' });
  const screen = el('section', { class: 'play cloth-' + meta.cloth, style: `--a:${meta.color};--ad:${meta.dark};--cloth:${meta.back}` },
    el('header', { class: 'bar' },
      el('button', { class: 'round', 'aria-label': 'Back to all games', html: icons.back, onclick: goHome }),
      el('div', { class: 'who' }, title, pill),
      el('button', { class: 'round', 'aria-label': 'Menu', html: icons.menu, onclick: () => menu() })),
    el('div', { class: 'track', 'aria-hidden': 'true' }, bar),
    note, stageEl, toolsEl);
  root.replaceChildren(screen);

  const stateKey = n => 'state:' + meta.id + (meta.perLevel ? ':' + n : '');

  function stop() {
    token++;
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
    prog.level = level;
    prog.best = Math.max(prog.best, level);
    saveProgress(meta.id, prog);
    pill.textContent = meta.levelName ? meta.levelName(level) : 'Level ' + level;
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
    const ctx = {
      stageEl, level, live,
      rng: makeRng(meta.id + ':' + level),
      saved: kept && kept.level === level ? kept.state : null,
      keep: state => { if (live() && !over) save(stateKey(level), { level, state }); },
      note: text => { note.textContent = text; },
      progress: f => { bar.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; },
      toast, play, buzz,
      tools(list) {
        toolsEl.replaceChildren(...list.map(t => {
          const b = el('button', { class: 'tool' + (t.on ? ' on' : ''), 'data-tool': t.id, onclick: () => { play('tap'); if (!t.plain) countAd(); t.run(b); } },
            el('span', { class: 'disc', html: icons[t.icon] }), el('span', {}, t.label));
          return b;
        }));
      },
      win: opts => { if (live() && !over) { over = true; won(level, opts); } },
      stuck: ({ text, buttons }) => {
        if (!live() || over) return;
        play('bump');
        sheet({ title: 'All tangled up', text, buttons: [...buttons, { label: 'Start this one over', run: () => begin(level, { fresh: true }) }] });
      },
      restart: () => begin(level, { fresh: true }),
      go: n => begin(n),
      gallery: () => pickLevel(),
      menu,
    };
    running = mod.start(ctx) || {};
    window.__game = running; // for the browser tests
    window.__game.level = level;
  }

  function won(level, { title: t, text, wait = 500, body, again } = {}) {
    if (!meta.perLevel) drop(stateKey(level));
    prog.done++;
    prog.best = Math.max(prog.best, level + 1);
    prog.level = level + 1;
    saveProgress(meta.id, prog);
    countAd();
    const mine = token;
    bar.style.width = '100%';
    setTimeout(() => {
      if (mine !== token) return;
      play('win');
      buzz(20);
      confetti();
      sheet({
        kind: 'won', shut: false,
        title: t || CHEERS[Math.floor(Math.random() * CHEERS.length)],
        text: text || NO_AD[Math.floor(Math.random() * NO_AD.length)],
        body,
        buttons: [
          { label: again || 'All games', run: again ? () => begin(level, { fresh: true }) : goHome },
          { label: meta.nextLabel || 'Next level', main: true, run: () => begin(level + 1) },
        ],
      });
    }, wait);
  }

  function pickLevel() {
    if (mod?.gallery) return mod.gallery({ level: prog.level, best: prog.best, go: n => begin(n), sheet });
    const top = prog.best;
    const from = Math.max(1, top - 59);
    const grid = el('div', { class: 'levels' }, ...Array.from({ length: top - from + 1 }, (_, i) => {
      const n = from + i;
      return el('button', { class: n === prog.level ? 'here' : '', onclick: () => begin(n) }, String(n));
    }));
    sheet({
      title: meta.name, text: 'Play any level again, or jump ahead. Skipping is free.', body: grid,
      buttons: [{ label: 'Skip to level ' + (top + 1), run: () => { countAd(); begin(top + 1); } }],
    });
    grid.querySelector('.here')?.scrollIntoView({ block: 'center' });
  }

  function menu() {
    const flip = (name, key) => {
      const b = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(settings[key]), onclick: () => {
        settings[key] = !settings[key];
        saveSettings();
        b.setAttribute('aria-checked', String(settings[key]));
        play('tap');
      } }, name, el('i'));
      return b;
    };
    sheet({
      title: meta.name, text: meta.how,
      body: el('div', { class: 'switches' }, flip('Sound', 'sound'), navigator.vibrate ? flip('Vibration', 'buzz') : null),
      buttons: [
        { label: 'Start over', run: () => begin(prog.level, { fresh: true }) },
        { label: meta.gallery ? 'Pick a picture' : 'Pick a level', run: () => pickLevel() },
        { label: 'Keep playing', main: true },
      ],
    });
  }

  begin(prog.level);
  return { destroy() { stop(); closeSheet(); screen.remove(); } };
}
