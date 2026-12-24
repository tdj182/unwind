// Plays offline. FILES and VERSION are written by tools/stamp.mjs.
const VERSION = 'db4e0d6026';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/art.js',
  'js/core/rng.js',
  'js/core/shell.js',
  'js/core/sound.js',
  'js/core/stage.js',
  'js/core/store.js',
  'js/core/ui.js',
  'js/games/arrows.js',
  'js/games/blocks.js',
  'js/games/buttons.js',
  'js/games/color.js',
  'js/games/cubes.js',
  'js/games/pour.js',
  'js/games/shelf.js',
  'js/games/tidy.js',
  'js/games/unravel.js',
  'js/logic/arrows.js',
  'js/logic/blocks.js',
  'js/logic/buttons.js',
  'js/logic/cubes.js',
  'js/logic/pictures.js',
  'js/logic/pour.js',
  'js/logic/rooms.js',
  'js/logic/shelf.js',
  'js/logic/unravel.js',
  'js/main.js',
  'assets/fonts/bagel.woff2',
  'assets/fonts/figtree.woff2',
  'assets/items/alarm-clock.webp',
  'assets/items/artist-palette.webp',
  'assets/items/avocado.webp',
  'assets/items/backpack.webp',
  'assets/items/balloon.webp',
  'assets/items/banana.webp',
  'assets/items/basket.webp',
  'assets/items/basketball.webp',
  'assets/items/bell.webp',
  'assets/items/bone.webp',
  'assets/items/books.webp',
  'assets/items/bowl-with-spoon.webp',
  'assets/items/bread.webp',
  'assets/items/broom.webp',
  'assets/items/bubble-tea.webp',
  'assets/items/bucket.webp',
  'assets/items/butterfly.webp',
  'assets/items/cactus.webp',
  'assets/items/camera.webp',
  'assets/items/candle.webp',
  'assets/items/canned-food.webp',
  'assets/items/carrot.webp',
  'assets/items/cheese-wedge.webp',
  'assets/items/cherries.webp',
  'assets/items/coat.webp',
  'assets/items/cookie.webp',
  'assets/items/cooking.webp',
  'assets/items/crayon.webp',
  'assets/items/croissant.webp',
  'assets/items/crown.webp',
  'assets/items/crystal-ball.webp',
  'assets/items/cup-with-straw.webp',
  'assets/items/cupcake.webp',
  'assets/items/doughnut.webp',
  'assets/items/dress.webp',
  'assets/items/duck.webp',
  'assets/items/ear-of-corn.webp',
  'assets/items/fallen-leaf.webp',
  'assets/items/framed-picture.webp',
  'assets/items/french-fries.webp',
  'assets/items/glass-of-milk.webp',
  'assets/items/globe-showing-americas.webp',
  'assets/items/gloves.webp',
  'assets/items/grapes.webp',
  'assets/items/green-salad.webp',
  'assets/items/guitar.webp',
  'assets/items/headphone.webp',
  'assets/items/herb.webp',
  'assets/items/hibiscus.webp',
  'assets/items/honey-pot.webp',
  'assets/items/hot-beverage.webp',
  'assets/items/jack-o-lantern.webp',
  'assets/items/jeans.webp',
  'assets/items/joystick.webp',
  'assets/items/laptop.webp',
  'assets/items/lemon.webp',
  'assets/items/lipstick.webp',
  'assets/items/lotion-bottle.webp',
  'assets/items/mantelpiece-clock.webp',
  'assets/items/mirror.webp',
  'assets/items/mushroom.webp',
  'assets/items/nest-with-eggs.webp',
  'assets/items/nesting-dolls.webp',
  'assets/items/notebook.webp',
  'assets/items/open-book.webp',
  'assets/items/page-with-curl.webp',
  'assets/items/paintbrush.webp',
  'assets/items/pancakes.webp',
  'assets/items/peach.webp',
  'assets/items/pencil.webp',
  'assets/items/pineapple.webp',
  'assets/items/popcorn.webp',
  'assets/items/pot-of-food.webp',
  'assets/items/potted-plant.webp',
  'assets/items/pretzel.webp',
  'assets/items/puzzle-piece.webp',
  'assets/items/radio.webp',
  'assets/items/red-apple.webp',
  'assets/items/roll-of-paper.webp',
  'assets/items/rolled-up-newspaper.webp',
  'assets/items/rose.webp',
  'assets/items/safety-pin.webp',
  'assets/items/scarf.webp',
  'assets/items/scissors.webp',
  'assets/items/seedling.webp',
  'assets/items/shallow-pan-of-food.webp',
  'assets/items/soap.webp',
  'assets/items/soccer-ball.webp',
  'assets/items/socks.webp',
  'assets/items/soft-ice-cream.webp',
  'assets/items/sponge.webp',
  'assets/items/strawberry.webp',
  'assets/items/sunflower.webp',
  'assets/items/t-shirt.webp',
  'assets/items/takeout-box.webp',
  'assets/items/teapot.webp',
  'assets/items/teddy-bear.webp',
  'assets/items/television.webp',
  'assets/items/thread.webp',
  'assets/items/tomato.webp',
  'assets/items/toothbrush.webp',
  'assets/items/trophy.webp',
  'assets/items/tulip.webp',
  'assets/items/video-game.webp',
  'assets/items/violin.webp',
  'assets/items/wastebasket.webp',
  'assets/items/watermelon.webp',
  'assets/items/wrapped-gift.webp',
  'assets/items/yarn.webp',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-mask.png',
  'vendor/three/RoundedBoxGeometry.js',
  'vendor/three/three.core.min.js',
  'vendor/three/three.module.min.js',
];

const CACHE = 'unwind-' + VERSION;
const still = /\/(assets|icons|vendor)\//; // files that do not change

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('unwind-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(still.test(url.pathname) ? kept(e.request) : fresh(e.request));
});

async function kept(req) {
  return (await caches.match(req, { ignoreSearch: true })) || fetch(req);
}

// The newest version when the network answers quickly, else the saved one.
async function fresh(req) {
  const saved = await caches.match(req, { ignoreSearch: true });
  const net = fetch(req, { cache: 'no-cache' }).then(async r => {
    if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
    return r;
  });
  if (!saved) return net;
  net.catch(() => {});
  const late = new Promise(res => { setTimeout(() => res(saved), 2500); });
  return Promise.race([net.then(r => (r.ok ? r : saved)), late]).catch(() => saved);
}
