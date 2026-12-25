// Keeps the whole site on the device, and swaps in a new version at a moment
// when nobody is in the middle of something.
let stale = false; // this page is older than the files it would load next
let touched = false;

// true: the page was too old and is loading again
export function renew() {
  if (stale) location.reload();
  return stale;
}

// busy(): a game or the cottage is open
export async function keepOffline(busy) {
  const sw = navigator.serviceWorker;
  if (!sw || location.protocol !== 'https:') return;
  let had = !!sw.controller;
  let next = null;
  addEventListener('pointerdown', () => { touched = true; }, { once: true });
  const swap = () => { if (next && !busy() && (!touched || document.hidden)) { next.postMessage('take over'); next = null; } };
  document.addEventListener('visibilitychange', swap);
  sw.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; } // the first visit: nothing older to replace
    stale = true;
    if (!busy() && (!touched || document.hidden)) renew();
  });
  const ready = w => { if (w?.state === 'installed' && had) { next = w; swap(); } };
  const watch = w => w?.addEventListener('statechange', () => ready(w));
  try {
    const reg = await sw.register('sw.js');
    ready(reg.waiting);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
  } catch { /* still works online */ }
}
