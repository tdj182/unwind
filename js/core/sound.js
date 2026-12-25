// Every sound is made here with Web Audio: nothing to download.
import { settings } from './store.js';

let ac = null;
let out = null;
let noiseBuf = null;

// the one audio context, shared with the radio; null until it may start
export function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    const squash = ac.createDynamicsCompressor();
    out = ac.createGain();
    out.gain.value = 0.5;
    out.connect(squash);
    squash.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); // long enough that rain has no beat to it
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') { if (!document.hidden) ac.resume(); return null; }
  return { ac, noise: noiseBuf };
}
const ready = () => settings.sound && !!audio();

// quiet while the page is in the background
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { hushLoops(); ac.suspend(); } else ac.resume(); });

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

// Sounds that last as long as a finger is down: loop('spray', true) ... loop('spray', false)
const loops = new Map();
const LOOPS = {
  spray: { freq: 3200, q: 0.5, vol: 0.13 },
  rinse: { freq: 2300, q: 0.6, vol: 0.12 },
  foam: { freq: 5200, q: 0.9, vol: 0.05 },
  brush: { freq: 1500, q: 1.4, vol: 0.12, beat: 11 },
  squeegee: { freq: 760, q: 5, vol: 0.09, beat: 2.3 },
};
export function loop(name, on) {
  try {
    const now = loops.get(name);
    if (!on) {
      if (!now) return;
      loops.delete(name);
      now.g.gain.cancelScheduledValues(ac.currentTime);
      now.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05);
      now.s.stop(ac.currentTime + 0.4);
      now.o?.stop(ac.currentTime + 0.4);
      return;
    }
    if (now || !ready()) return;
    const k = LOOPS[name];
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = k.freq;
    f.Q.value = k.q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.setTargetAtTime(k.vol, ac.currentTime, 0.04);
    let o = null;
    if (k.beat) { // back and forth
      o = ac.createOscillator();
      o.frequency.value = k.beat;
      const d = ac.createGain();
      d.gain.value = k.freq * 0.35;
      o.connect(d).connect(f.frequency);
      o.start();
    }
    s.connect(f).connect(g).connect(out);
    s.start();
    loops.set(name, { s, g, o });
  } catch { /* silence is fine */ }
}
export function hushLoops() { for (const n of [...loops.keys()]) loop(n, false); }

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
  pour: (dur = 0.5) => { hiss({ dur, freq: 700, to: 1500, q: 3, vol: 0.42 }); for (let i = 0; i < dur * 12; i++) tone(320 + Math.random() * 260 + i * 25, { at: i / 12, dur: 0.06, vol: 0.05, slide: 1.3 }); },
  wipe: () => hiss({ dur: 0.12, freq: 2400 + Math.random() * 900, q: 1.6, vol: 0.1 }),
  screw: () => { for (let i = 0; i < 4; i++) hiss({ at: i * 0.05, dur: 0.035, freq: 3000 + i * 300, q: 5, vol: 0.13 }); },
  clunk: () => { tone(210, { dur: 0.2, type: 'triangle', vol: 0.3, slide: 0.6 }); hiss({ dur: 0.08, freq: 500, vol: 0.12 }); },
  match: () => [0, 2, 4].forEach((s, i) => tone(note(s, 523), { at: i * 0.06, dur: 0.22, vol: 0.2 })),
  big: () => [0, 1, 2, 3, 5].forEach((s, i) => tone(note(s, 523), { at: i * 0.05, dur: 0.3, vol: 0.18 })),
  coin: (n = 0) => { tone(note(5 + (n % 6), 523), { dur: 0.14, vol: 0.16, type: 'triangle' }); tone(note(7 + (n % 6), 523), { at: 0.05, dur: 0.22, vol: 0.12 }); },
  sew: () => { for (let i = 0; i < 6; i++) hiss({ at: i * 0.055, dur: 0.03, freq: 1900, q: 3, vol: 0.12 }); tone(note(4, 523), { at: 0.34, dur: 0.3, vol: 0.18 }); },
  thud: () => { tone(120, { dur: 0.16, vol: 0.4, slide: 0.55 }); hiss({ dur: 0.07, freq: 420, vol: 0.12 }); },
  cork: () => { tone(260, { dur: 0.09, vol: 0.3, slide: 2.4, type: 'triangle' }); hiss({ at: 0.02, dur: 0.05, freq: 1400, vol: 0.1 }); },
  glass: () => { tone(1500, { dur: 0.25, vol: 0.05 }); tone(2380, { dur: 0.18, vol: 0.03 }); },
  squish: () => { hiss({ dur: 0.16, freq: 500, to: 1500, q: 2.4, vol: 0.16 }); tone(210, { dur: 0.13, vol: 0.18, slide: 1.7 }); },
  merge: (n = 0) => { tone(note(n, 294), { dur: 0.28, vol: 0.28, type: 'triangle' }); tone(note(n + 2, 294), { at: 0.05, dur: 0.3, vol: 0.18 }); hiss({ dur: 0.1, freq: 700, vol: 0.08 }); },
  purr: () => { for (let i = 0; i < 22; i++) { hiss({ at: i * 0.045, dur: 0.035, freq: i > 11 ? 330 : 260, q: 1.4, vol: 1.024 }); } },
  mew: () => { tone(620, { dur: 0.34, vol: 0.12, type: 'triangle', slide: 0.72, attack: 0.05 }); tone(1240, { dur: 0.26, vol: 0.035, slide: 0.72, attack: 0.05 }); },
  squeak: () => tone(1100 + Math.random() * 300, { dur: 0.09, vol: 0.1, slide: 1.5 }),
  badge: () => { [0, 2, 4, 5, 7, 9].forEach((s, i) => tone(note(s, 392), { at: i * 0.07, dur: 0.5, vol: 0.14 })); hiss({ at: 0.4, dur: 0.5, freq: 6000, vol: 0.03 }); },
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
