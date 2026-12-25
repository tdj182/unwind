// The cottage: four rooms, and in each the things that can be made for it. Every
// thing comes in three looks; once made, changing the look is free.
const slot = (id, name, cost, looks) => ({ id, name, cost, looks: looks.map(([n, color]) => ({ name: n, color })) });

export const ROOMS = [
  { id: 'sitting', name: 'Sitting room', slots: [
    slot('walls', 'Wallpaper', 3, [['Sage stripe', '#a9c3a4'], ['Rose garden', '#eec3bd'], ['Blue sprigs', '#a9c0dc']]),
    slot('rug', 'Rug', 4, [['Medallion', '#a83246'], ['Kilim', '#2f6f74'], ['Daisies', '#c4668a']]),
    slot('sofa', 'Sofa', 6, [['Teal loveseat', '#3f8f94'], ['Mustard', '#d9a13c'], ['Raspberry', '#c4527f']]),
    slot('table', 'Coffee table', 4, [['Oak', '#b98a55'], ['Walnut', '#7d5237'], ['Painted', '#8fb7c9']]),
    slot('fire', 'Fireplace', 6, [['Cream stone', '#efe3cc'], ['Brick', '#b8604a'], ['Slate', '#5d6780']]),
    slot('lamp', 'Reading lamp', 3, [['Linen shade', '#f7e6c4'], ['Coral shade', '#ef8f74'], ['Green shade', '#7fae7c']]),
    slot('shelf', 'Bookcase', 5, [['White', '#f6f0e4'], ['Oak', '#b98a55'], ['Midnight', '#3c4a78']]),
    slot('curtains', 'Curtains', 3, [['Terracotta', '#cf6f51'], ['Forest', '#4f7f62'], ['Lilac', '#a78fcf']]),
    slot('plants', 'House plants', 3, [['Big leaves', '#6fae5a'], ['Cactus corner', '#4f9a6a'], ['Fern', '#93c35a']]),
    slot('art', 'Pictures', 3, [['Gold frames', '#d9a441'], ['White frames', '#f6f0e4'], ['Dark frames', '#4b3527']]),
  ] },
  { id: 'bedroom', name: 'Bedroom', slots: [
    slot('walls', 'Wallpaper', 3, [['Moon and stars', '#6f7fb8'], ['Lavender', '#c5b7e2'], ['Buttercup', '#f3d68c']]),
    slot('rug', 'Rug', 4, [['Round mandala', '#7a5aa6'], ['Diamonds', '#4a5fa8'], ['Checks', '#6f8f4f']]),
    slot('bed', 'Quilted bed', 6, [['Patchwork', '#e2557b'], ['Starry', '#34427d'], ['Meadow', '#7fae7c']]),
    slot('stand', 'Bedside table', 4, [['Oak', '#b98a55'], ['White', '#f6f0e4'], ['Rose', '#e3a0a6']]),
    slot('drawers', 'Chest of drawers', 5, [['Oak', '#b98a55'], ['Sky', '#9cc3dd'], ['Walnut', '#7d5237']]),
    slot('curtains', 'Curtains', 3, [['Cloud', '#e8eef8'], ['Plum', '#8a5a94'], ['Honey', '#e6b453']]),
    slot('lights', 'Fairy lights', 4, [['Warm', '#ffd98a'], ['Rainbow', '#f392ab'], ['Paper stars', '#fff3d0']]),
    slot('chair', 'Armchair', 5, [['Blush', '#eeb0ad'], ['Denim', '#5b76ad'], ['Moss', '#8a9a5b']]),
    slot('plants', 'Plants', 3, [['Tall leaves', '#6fae5a'], ['Little pots', '#4f9a6a'], ['Palm', '#93c35a']]),
  ] },
  { id: 'kitchen', name: 'Kitchen', slots: [
    slot('walls', 'Tiles and paint', 3, [['Mint', '#b9dccb'], ['Lemon', '#f6e3a3'], ['Peach', '#f6c9ae']]),
    slot('rug', 'Runner', 4, [['Waves', '#4a5fa8'], ['Kilim', '#d08a3c'], ['Flowers', '#6f8f4f']]),
    slot('units', 'Cupboards', 6, [['Seafoam', '#7fb8ac'], ['Butter', '#f0d38a'], ['Navy', '#40548c']]),
    slot('fridge', 'Fridge', 5, [['Mint', '#a8dcc8'], ['Cherry', '#d9574f'], ['Cream', '#f8eed8']]),
    slot('table', 'Table and chairs', 6, [['Oak', '#b98a55'], ['White', '#f6f0e4'], ['Walnut', '#7d5237']]),
    slot('lamp', 'Hanging lamp', 3, [['Brass', '#d9a441'], ['Sky', '#8fc4de'], ['Coral', '#ef8f74']]),
    slot('jars', 'Shelf of jars', 4, [['Preserves', '#c4527f'], ['Spices', '#d08a3c'], ['Teapots', '#5b9a94']]),
    slot('curtains', 'Half curtains', 3, [['Gingham', '#d9574f'], ['Sunny', '#f2bd4a'], ['Sage', '#8fb08a']]),
    slot('plants', 'Herb pots', 3, [['Leafy', '#6fae5a'], ['Prickly', '#4f9a6a'], ['Bushy', '#93c35a']]),
  ] },
  { id: 'sewing', name: 'Sewing room', slots: [
    slot('walls', 'Wallpaper', 3, [['Polka dot', '#f2c1cd'], ['Pinstripe', '#c9d3ea'], ['Meadow', '#cfe0b4']]),
    slot('rug', 'Rug', 4, [['Flowers', '#c4668a'], ['Sunburst', '#d08a3c'], ['Diamonds', '#2f6f74']]),
    slot('desk', 'Sewing table', 6, [['Oak', '#b98a55'], ['White', '#f6f0e4'], ['Pine green', '#5f8f7a']]),
    slot('wool', 'Wall of yarn', 6, [['Rainbow', '#e2557b'], ['Autumn', '#d08a3c'], ['Seaside', '#4f9fdc']]),
    slot('tree', 'Cat tree', 6, [['Sand', '#e3cfa8'], ['Pink', '#eeb0bd'], ['Gray', '#a3a9bd']]),
    slot('chair', 'Knitting chair', 5, [['Teal', '#3f8f94'], ['Marigold', '#e6a23c'], ['Violet', '#8a6bd1']]),
    slot('bunting', 'Bunting', 3, [['Patchwork', '#ee7b5b'], ['Pastels', '#c5b7e2'], ['Pom poms', '#ffd257']]),
    slot('window', 'Window seat', 4, [['Cream', '#f6ead0'], ['Sky', '#a9cfe6'], ['Rose', '#eeb0ad']]),
  ] },
];

// what the cottage comes with
export const STARTER = { 'sitting/rug': 1, 'sitting/sofa': 0, 'sitting/lamp': 0 };
export const TOTAL = ROOMS.reduce((t, r) => t + r.slots.length, 0);
export const slotOf = (room, id) => ROOMS.find(r => r.id === room)?.slots.find(s => s.id === id);

// owned: { 'sitting/sofa': look }. The next thing not made yet, cheapest first
// in the first room that still wants something.
export function nextThing(owned) {
  for (const room of ROOMS) {
    const open = room.slots.filter(s => owned[room.id + '/' + s.id] === undefined);
    if (open.length) return { room, slot: open.reduce((a, b) => (b.cost < a.cost ? b : a)) };
  }
  return null;
}
