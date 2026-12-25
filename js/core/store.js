// Progress and settings, kept in this browser only.
const KEY = 'unwind:';
const memory = new Map();

export function load(name, fallback = null) {
  try {
    const raw = localStorage.getItem(KEY + name);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return memory.has(name) ? memory.get(name) : fallback;
  }
}

export function save(name, value) {
  memory.set(name, value);
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
  } catch { /* private mode or full: the session still works from memory */ }
}

export function drop(name) {
  memory.delete(name);
  try { localStorage.removeItem(KEY + name); } catch { /* nothing to remove */ }
}

export function wipe() {
  memory.clear();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k);
  } catch { /* nothing to remove */ }
}

export const settings = Object.assign({ sound: true, buzz: true, look: 'auto', radio: { music: 0, rain: 0, fire: 0, night: 0 } }, load('settings', {}));
export const saveSettings = () => save('settings', settings);

// level: the one being played; best: the furthest reached; done: how many finished
export function progress(game) {
  return Object.assign({ level: 1, best: 1, done: 0 }, load('progress:' + game, {}));
}
export const saveProgress = (game, p) => save('progress:' + game, p);

// Tricky is a second set of levels for some games, with progress of its own.
export const isTricky = meta => !!meta.tricky && load('mode:' + meta.id) === 'tricky';
export const setTricky = (meta, on) => save('mode:' + meta.id, on ? 'tricky' : 'cozy');
export const trackOf = (meta, tricky = isTricky(meta)) => meta.id + (tricky ? ':tricky' : '');

// Everything, as one piece of text, to move to another phone or keep safe.
export function pack() {
  const all = {};
  for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) all[k.slice(KEY.length)] = localStorage.getItem(k);
  return JSON.stringify({ unwind: 1, all });
}
export function unpack(text) {
  const d = JSON.parse(text);
  if (d?.unwind !== 1 || !d.all || typeof d.all !== 'object') throw new Error('not a backup');
  const list = Object.entries(d.all);
  for (const [, v] of list) JSON.parse(v); // all of it must be readable before anything is cleared
  wipe();
  for (const [k, v] of list) localStorage.setItem(KEY + k, v);
}
