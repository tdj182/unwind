// Every sound is made here with Web Audio: nothing to download.
import { settings } from './store.js';

let ac = null;
let out = null;
let noiseBuf = null;

function ready() {
  if (!settings.sound) return false;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    const squash = ac.createDynamicsCompressor();
    out = ac.createGain();
    out.gain.value = 0.5;
    out.connect(squash);
    squash.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') { ac.resume(); return false; }
  return true;
}

// phones only let sound start from a finished tap
for (const kind of ['touchend', 'click']) addEventListener(kind, () => { try { ready(); } catch { /* no sound then */ } }, { passive: true });

function tone(freq, { at = 0, dur = 0.18, type = 'sine', vol = 0.3, slide = 0, attack = 0.004 } = {}) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss({ at = 0, dur = 0.15, freq = 1800, q = 1, vol = 0.15, to = 0 } = {}) {
  const t = ac.currentTime + at;
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

const SCALE = [0, 2, 4, 7, 9];
const note = (step, base = 392) => {
  const s = Math.max(0, step);
  return base * 2 ** ((SCALE[s % 5] + 12 * Math.floor(s / 5)) / 12);
};

const sounds = {
  tap: () => tone(520, { dur: 0.07, type: 'triangle', vol: 0.18 }),
  pick: () => tone(440, { dur: 0.09, type: 'triangle', vol: 0.2, slide: 1.4 }),
  drop: () => { tone(300, { dur: 0.1, type: 'triangle', vol: 0.25, slide: 0.7 }); hiss({ dur: 0.05, freq: 900, vol: 0.08 }); },
  // n climbs a pentatonic scale, so a streak plays a little tune
  pop: (n = 0) => { tone(note(Math.min(n, 14)), { dur: 0.16, vol: 0.28 }); tone(note(Math.min(n, 14)) * 2, { dur: 0.1, vol: 0.08 }); },
  bump: () => { tone(150, { dur: 0.12, type: 'triangle', vol: 0.35, slide: 0.7 }); },
  whoosh: () => hiss({ dur: 0.22, freq: 700, to: 2600, q: 0.8, vol: 0.14 }),
  stitch: (n = 0) => tone(note(n % 10, 587), { dur: 0.045, type: 'triangle', vol: 0.07 }),
  pour: (dur = 0.5) => { hiss({ dur, freq: 700, to: 1500, q: 3, vol: 0.2 }); for (let i = 0; i < dur * 12; i++) tone(320 + Math.random() * 260 + i * 25, { at: i / 12, dur: 0.06, vol: 0.05, slide: 1.3 }); },
  wipe: () => hiss({ dur: 0.12, freq: 2400 + Math.random() * 900, q: 1.6, vol: 0.06 }),
  screw: () => { for (let i = 0; i < 4; i++) hiss({ at: i * 0.05, dur: 0.035, freq: 3000 + i * 300, q: 5, vol: 0.13 }); },
  clunk: () => { tone(210, { dur: 0.2, type: 'triangle', vol: 0.3, slide: 0.6 }); hiss({ dur: 0.08, freq: 500, vol: 0.12 }); },
  match: () => [0, 2, 4].forEach((s, i) => tone(note(s, 523), { at: i * 0.06, dur: 0.22, vol: 0.2 })),
  big: () => [0, 1, 2, 3, 5].forEach((s, i) => tone(note(s, 523), { at: i * 0.05, dur: 0.3, vol: 0.18 })),
  win: () => {
    [0, 2, 3, 5, 7].forEach((s, i) => tone(note(s, 523), { at: i * 0.09, dur: 0.45, vol: 0.2 }));
    [0, 2, 3].forEach(s => tone(note(s, 262), { at: 0.45, dur: 0.9, vol: 0.12, type: 'triangle' }));
  },
};

export function play(name, arg) {
  try { if (ready()) sounds[name]?.(arg); } catch { /* a game never stops for a sound */ }
}

export function buzz(ms = 8) {
  if (settings.buzz && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* not allowed yet */ } }
}
