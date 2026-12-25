// Merit badges. Each counts one thing and has three tiers: cotton, silver, gold.
// art: a picture from assets/items. felt: the color it is sewn on.
const per = (id, art, felt, name, what) => ({ id: 'g-' + id, stat: 'win-' + id, tiers: [5, 25, 100], art, felt, name, what });

export const BADGES = [
  { id: 'wins', stat: 'wins', tiers: [10, 100, 500], art: 'trophy', felt: '#e2557b', name: 'One more level', what: 'levels finished' },
  { id: 'taster', stat: 'tried', tiers: [4, 9, 13], art: 'cupcake', felt: '#f5b83d', name: 'A bit of everything', what: 'different games finished' },
  { id: 'days', stat: 'days', tiers: [1, 7, 30], art: 'sunflower', felt: '#57b487', name: 'Day by day', what: 'daily patches sewn', one: 'daily patch sewn' },
  { id: 'month', stat: 'month', tiers: [7, 14, 28], art: 'framed-picture', felt: '#5a76c9', name: 'Month quilt', what: 'patches in one month' },
  { id: 'home', stat: 'things', tiers: [5, 18, 36], art: 'potted-plant', felt: '#4fa9a0', name: 'Homemaker', what: 'things made for the cottage' },
  { id: 'cat', stat: 'pets', tiers: [5, 50, 250], art: 'yarn', felt: '#ee7b5b', name: 'Cat person', what: 'times the cat was petted' },
  { id: 'ads', stat: 'skipped', tiers: [50, 500, 2500], art: 'television', felt: '#8a6bd1', name: 'Ad blocker', what: 'ads that never happened' },
  { id: 'late', stat: 'late', tiers: [1, 10, 50], art: 'crystal-ball', felt: '#34427d', name: 'Night owl', what: 'levels finished after ten at night', one: 'level finished after ten at night' },
  { id: 'early', stat: 'early', tiers: [1, 10, 50], art: 'hot-beverage', felt: '#c98a4e', name: 'Early bird', what: 'levels finished before eight in the morning', one: 'level finished before eight in the morning' },
  per('unravel', 'thread', '#f5b83d', 'Yarn wrangler', 'pictures unraveled'),
  { id: 'stitch', stat: 'stitches', tiers: [2000, 20000, 100000], art: 'scarf', felt: '#c4527f', name: 'Miles of yarn', what: 'stitches pulled' },
  per('cubes', 'puzzle-piece', '#7cc3ea', 'Block party', 'shapes taken apart'),
  per('tidy', 'broom', '#7fd0a5', 'Spotless', 'rooms tidied'),
  { id: 'bunny', stat: 'bunnies', tiers: [5, 40, 150], art: 'wastebasket', felt: '#9a8fb5', name: 'Dust bunny hunter', what: 'dust bunnies caught' },
  per('color', 'artist-palette', '#f392ab', 'Inside the lines', 'pictures colored'),
  per('arrows', 'paintbrush', '#b3a0ee', 'Straight out', 'pages of arrows cleared'),
  per('pour', 'bubble-tea', '#fb9d80', 'Steady hand', 'bottles sorted out'),
  per('shelf', 'teapot', '#e3a3dd', 'Shopkeeper', 'cabinets cleared'),
  per('buttons', 'safety-pin', '#6cc5c1', 'Button collector', 'button boards undone'),
  per('blocks', 'books', '#9db4f0', 'Quilter', 'quilts finished'),
  per('rugs', 'soap', '#6fb1d8', 'Squeaky clean', 'rugs washed'),
  per('patches', 'strawberry', '#e98a78', 'Three of a kind', 'piles of patches matched'),
  per('drop', 'yarn', '#e0a34a', 'On a roll', 'yarn baskets filled'),
  per('tangle', 'scissors', '#a5c466', 'Knot a problem', 'tangles undone'),
];

export const whatOf = (b, n) => (n === 1 ? b.one || b.what.replace('levels', 'level').replace('things', 'thing').replace('times', 'time') : b.what);
export const TIERS = ['', 'Cotton', 'Silver', 'Gold'];
export const tierOf = (b, count) => b.tiers.filter(t => count(b.stat) >= t).length;
