// The radio: slow made-up music, rain, a fire, a summer night. All of it is
// worked out as it plays; nothing repeats exactly and nothing is downloaded.
import { audio } from './sound.js';
import { settings, saveSettings } from './store.js';

export const STATIONS = [
  { id: 'music', name: 'Slow music' },
  { id: 'rain', name: 'Rain on the roof' },
  { id: 'fire', name: 'Fireplace' },
  { id: 'night', name: 'Summer night' },
];

let on = null; // { ac, gains }
let timer = 0;

const LEVEL = { music: 0.5, rain: 0.34, fire: 0.6, night: 0.2 };

export function setStation(id, v) {
  settings.radio = { ...settings.radio, [id]: v };
  saveSettings();
  tune();
}
export const playing = () => Object.values(settings.radio || {}).some(v => v > 0);

export function tune() {
  if (!playing()) { quiet(); return; }
  const a = audio();
  if (!a) return; // the next tap tries again
  if (!on) on = build(a.ac, a.noise, a.ac.destination);
  const t = a.ac.currentTime;
  for (const s of STATIONS) on.gains[s.id].gain.setTargetAtTime((settings.radio[s.id] || 0) ** 1.5 * LEVEL[s.id], t, 0.25);
  if (!timer) timer = setInterval(() => { if (on && !document.hidden && on.ac.state === 'running') on.ahead(on.ac.currentTime + 1.6, settings.radio); }, 400);
}
function quiet() {
  clearInterval(timer);
  timer = 0;
  if (!on) return;
  const o = on;
  on = null;
  for (const g of Object.values(o.gains)) g.gain.setTargetAtTime(0, o.ac.currentTime, 0.1);
  setTimeout(() => { for (const s of o.steady) try { s.stop(); } catch { /* already */ } o.bus.disconnect(); }, 700);
}
if (typeof addEventListener !== 'undefined') for (const k of ['touchend', 'click']) addEventListener(k, () => { if (playing() && !on) setTimeout(tune, 60); }, { passive: true });

// Also used offline by the checks, with a rendering context.
export function build(ac, noise, dest) {
  const bus = ac.createGain();
  const soft = ac.createDynamicsCompressor();
  bus.connect(soft);
  soft.connect(dest);
  const gains = {};
  const steady = [];
  for (const s of STATIONS) { gains[s.id] = ac.createGain(); gains[s.id].gain.value = 0; gains[s.id].connect(bus); }

  const bed = (to, filters, vol) => {
    const s = ac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    let n = s;
    for (const [type, freq, q] of filters) { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; n = n.connect(f); }
    const g = ac.createGain();
    g.gain.value = vol;
    n.connect(g).connect(to);
    s.start(0, Math.random() * 0.9);
    steady.push(s);
    return g;
  };
  // rain: a wide hush with a lower patter
  bed(gains.rain, [['highpass', 900, 0.4], ['lowpass', 7000, 0.3]], 0.34);
  const gust = bed(gains.rain, [['bandpass', 520, 0.6]], 0.3);
  // fire: a low rumble that breathes
  const glow = bed(gains.fire, [['lowpass', 170, 0.5]], 1.1);
  bed(gains.fire, [['bandpass', 900, 0.8]], 0.05);
  // night: a breath of air
  bed(gains.night, [['bandpass', 380, 0.5]], 0.22);

  const tick = (to, t, freq, q, dur, vol) => {
    const s = ac.createBufferSource();
    s.buffer = noise;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(to);
    s.start(t, Math.random() * 0.8, dur + 0.02);
  };

  // music goes through a warm filter and a soft echo
  const warm = ac.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 1700;
  warm.connect(gains.music);
  const echo = ac.createDelay(1);
  echo.delayTime.value = 0.46;
  const back = ac.createGain();
  back.gain.value = 0.34;
  const wet = ac.createGain();
  wet.gain.value = 0.28;
  warm.connect(echo);
  echo.connect(back).connect(echo);
  echo.connect(wet).connect(gains.music);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const key = (t, midi, dur, vol) => { // an electric piano, more or less
    for (const [mul, v, d] of [[1, 1, 1], [2, 0.22, 0.5], [3.01, 0.06, 0.25]]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = hz(midi) * mul * (1 + (Math.random() - 0.5) * 0.002);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.014);
      g.gain.exponentialRampToValueAtTime(vol * v * 0.3, t + dur * d * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * d);
      o.connect(g).connect(warm);
      o.start(t);
      o.stop(t + dur * d + 0.05);
    }
  };
  const SONGS = [
    [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 53, 59]],
    [[45, 52, 55, 60], [41, 48, 52, 57], [48, 55, 59, 64], [43, 50, 55, 59]],
    [[41, 48, 52, 57], [43, 50, 53, 59], [40, 47, 50, 55], [45, 52, 55, 60]],
    [[50, 53, 57, 60], [43, 50, 53, 59], [48, 55, 59, 64], [45, 52, 55, 61]],
  ];
  const HIGH = [72, 74, 76, 79, 81, 84];
  const BEAT = 60 / 68;
  let bar = 0;
  let song = SONGS[Math.floor(Math.random() * SONGS.length)];
  let at = 2;
  const when = { music: 0, rain: 0, fire: 0, night: 0 };

  function ahead(until, radio) {
    const now = ac.currentTime;
    for (const k of Object.keys(when)) if (when[k] < now) when[k] = now + 0.08;
    if (radio.music > 0) while (when.music < until) {
      const t = when.music;
      if (bar % 16 === 0) song = SONGS[Math.floor(Math.random() * SONGS.length)];
      const chord = song[bar % 4];
      key(t, chord[0] - 12, BEAT * 3.6, 0.2);
      chord.forEach((m, i) => key(t + 0.012 * i + 0.01, m + (i ? 0 : 12), BEAT * 3.8, 0.085));
      if (Math.random() < 0.6) chord.slice(1).forEach((m, i) => key(t + BEAT * 2.5 + i * 0.015, m, BEAT * 1.5, 0.045));
      // a tune that wanders by small steps and rests a lot
      if (bar % 4 !== 3 || Math.random() < 0.5) for (const b of [0.5, 1, 1.5, 2, 3, 3.5]) {
        if (Math.random() > 0.42) continue;
        at = Math.max(0, Math.min(HIGH.length - 1, at + Math.floor(Math.random() * 3) - 1));
        key(t + BEAT * (b + (b % 1 ? 0.08 : 0)), HIGH[at], BEAT * 1.8, 0.06 + Math.random() * 0.025);
      }
      bar++;
      when.music += BEAT * 4;
    }
    if (radio.rain > 0) while (when.rain < until) {
      tick(gains.rain, when.rain, 1200 + Math.random() * 3800, 6, 0.03 + Math.random() * 0.03, 0.15 + Math.random() * 0.35);
      gust.gain.setTargetAtTime(0.2 + Math.random() * 0.25, when.rain, 2);
      when.rain += 0.02 + Math.random() ** 2 * 0.22;
    }
    if (radio.fire > 0) while (when.fire < until) {
      const n = Math.random() < 0.3 ? 5 : 1;
      for (let i = 0; i < n; i++) tick(gains.fire, when.fire + i * (0.02 + Math.random() * 0.05), 900 + Math.random() * 3600, 2, 0.012 + Math.random() * 0.03, 0.3 + Math.random() * 0.9);
      glow.gain.setTargetAtTime(0.8 + Math.random() * 0.7, when.fire, 0.6);
      when.fire += 0.08 + Math.random() ** 2 * 1.1;
    }
    if (radio.night > 0) while (when.night < until) {
      const f = Math.random() < 0.6 ? 4300 : 3900;
      const far = 0.03 + Math.random() * 0.09;
      const n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const t = when.night + i * 0.055;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(far, t + 0.012);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.042);
        o.connect(g).connect(gains.night);
        o.start(t);
        o.stop(t + 0.05);
      }
      when.night += 0.32 + Math.random() * 0.55;
    }
  }
  return { ac, bus, gains, steady, ahead };
}
