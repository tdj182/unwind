// Settings, the radio, and moving progress between devices.
import { el, sheet, toast } from '../core/ui.js';
import { settings, saveSettings, wipe, pack, unpack } from '../core/store.js';
import { play } from '../core/sound.js';
import { STATIONS, setStation } from '../core/radio.js';
import { flush, forget } from '../core/wallet.js';

function flip(name, on, run) {
  const b = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!on()), onclick: () => { run(); b.setAttribute('aria-checked', String(!!on())); play('tap'); } }, name, el('i'));
  return b;
}

// the ones shown inside a game's menu too
export function switches() {
  return el('div', { class: 'switches' },
    flip('Sound', () => settings.sound, () => { settings.sound = !settings.sound; saveSettings(); }),
    navigator.vibrate ? flip('Vibration', () => settings.buzz, () => { settings.buzz = !settings.buzz; saveSettings(); }) : null,
    el('button', { class: 'switch link', onclick: () => radio() }, 'Music, rain and fire'));
}

export function radio() {
  const rows = STATIONS.map(s => {
    const r = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round((settings.radio[s.id] || 0) * 100)), 'aria-label': s.name });
    const paint = () => r.style.setProperty('--v', r.value + '%');
    r.addEventListener('input', () => { setStation(s.id, r.value / 100); paint(); });
    paint();
    return el('label', { class: 'dial' }, el('span', {}, s.name), r);
  });
  sheet({
    title: 'Radio', text: 'Mix your own. It keeps playing while you do puzzles.',
    body: el('div', { class: 'dials' }, ...rows),
    buttons: [{ label: 'All off', run: () => STATIONS.forEach(s => setStation(s.id, 0)) }, { label: 'Done', main: true }],
  });
}

export function options(again) {
  const looks = [['auto', 'By the clock'], ['day', 'Day'], ['eve', 'Evening']];
  const seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Look' }, ...looks.map(([k, name]) => el('button', { 'aria-pressed': String(settings.look === k), onclick: e => {
    settings.look = k;
    saveSettings();
    play('tap');
    [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
    again();
  } }, name)));
  const apple = /iPhone|iPad/.test(navigator.userAgent);
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  sheet({
    title: 'Settings',
    text: installed ? 'Progress is kept on this device.' : apple
      ? 'To play offline and keep your progress safe, tap Share, then Add to Home Screen.'
      : 'Progress is kept in this browser. Add the page to your home screen to play it like an app, even offline.',
    body: el('div', {}, seg, switches(), el('div', { class: 'switches' },
      el('button', { class: 'switch link', onclick: backup }, 'Save a backup'),
      el('button', { class: 'switch link', onclick: restore }, 'Bring back a backup'),
      el('button', { class: 'switch link', onclick: () => sheet({ title: 'Erase everything?', text: 'Every game goes back to level 1, and the cottage, quilt and badges are cleared. This cannot be undone.', buttons: [{ label: 'Erase', run: () => { forget(); wipe(); location.reload(); } }, { label: 'Keep it', main: true }] }) }, 'Erase all progress'))),
    buttons: [{ label: 'Done', main: true }],
  });
}

async function backup() {
  flush();
  const file = new File([pack()], 'unwind-backup.json', { type: 'application/json' });
  try {
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Backup saved. Open it on the other device from Settings.');
}

function restore() {
  // kept on the page while choosing: Safari can forget a loose one
  const input = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  document.body.append(input);
  input.addEventListener('change', async () => {
    const f = input.files[0];
    input.remove();
    if (!f) return;
    const text = await f.text();
    sheet({
      title: 'Use this backup?', text: 'It replaces the progress on this device.',
      buttons: [{ label: 'Replace', run: () => { try { forget(); unpack(text); location.reload(); } catch { toast('That file is not an Unwind backup. Nothing was changed.'); } } }, { label: 'Cancel', main: true }],
    });
  });
  input.click();
}
