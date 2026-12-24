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

export const settings = Object.assign({ sound: true, buzz: true }, load('settings', {}));
export const saveSettings = () => save('settings', settings);

// level: the one being played; best: the furthest reached; done: how many finished
export function progress(game) {
  return Object.assign({ level: 1, best: 1, done: 0 }, load('progress:' + game, {}));
}
export const saveProgress = (game, p) => save('progress:' + game, p);
