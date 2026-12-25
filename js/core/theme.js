// Day, evening, or whichever the clock says. In the evening the cloth behind the
// games goes dark, so nothing glares in bed.
import { settings } from './store.js';
import { mix } from './stage.js';

export function isEve(now = new Date()) {
  if (settings.look === 'day') return false;
  if (settings.look === 'eve') return true;
  const h = now.getHours();
  return h >= 20 || h < 6;
}

export function dress() {
  const eve = isEve();
  document.documentElement.classList.toggle('eve', eve);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', eve ? '#1d2138' : '#324674');
  return eve;
}

// The look of one game's screen: cloth color, bar color, and what is legible on it.
export function scheme(meta) {
  const eve = isEve();
  return {
    eve,
    cloth: eve ? mix(mix(meta.back, meta.color, 0.35), '#1c1a33', 0.8) : mix(meta.back, meta.color, 0.12),
    a: eve ? mix(meta.color, '#2a2444', 0.3) : meta.color,
    ad: eve ? mix(meta.dark, '#1a1430', 0.35) : meta.dark,
    ink: eve ? '#f6ecd6' : '#2a2444',
  };
}
