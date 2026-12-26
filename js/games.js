// Every game: its name, colors, the surface it is played on, how it works.
// tricky: what is different in its second, harder set of levels, if it has one.
// v: raise it when a level's content changes, so a half played one starts over.
import { coloringName } from './logic/pictures.js';

export const GAMES = [
  {
    id: 'unravel', name: 'Unravel', tag: 'Pull the yarn out of the picture', fabric: 'gingham', wide: true, v: 2,
    color: '#f5b83d', dark: '#c98a17', back: '#fbe9c4', scene: 'linen',
    how: 'Tap a spool to put it on the rack. It winds in its color from the bottom of the picture and leaves when it is full. If the rack fills up with spools that have nothing to pull, undo or add a peg.',
    load: () => import('./games/unravel.js'),
  },
  {
    id: 'cubes', name: 'Cube Away', tag: 'Tap blocks out along their arrows', fabric: 'dots', v: 2,
    color: '#7cc3ea', dark: '#3f8dbb', back: '#d6ebf7', scene: 'linen',
    how: 'Drag to turn the shape. Tap a block and it flies off the way its arrow points, if nothing is in front of it. You can never get stuck.',
    load: () => import('./games/cubes.js'),
  },
  {
    id: 'tidy', name: 'Tidy Up', tag: 'Scrub, toss and put away', fabric: 'stripe', v: 2,
    color: '#7fd0a5', dark: '#3f9d6d', back: '#d8f0e3', scene: 'linen',
    how: 'Rub the grime off with your finger, drag trash to the can and laundry to the basket, and put everything else back on its shadow. Tap dust bunnies before they hop away.',
    load: () => import('./games/tidy.js'), nextLabel: 'Next room',
  },
  {
    id: 'rugs', name: 'Rug Wash', tag: 'Hose, soap, scrub, rinse', fabric: 'gingham', wide: true, isNew: true, v: 3,
    color: '#6fb1d8', dark: '#33779f', back: '#cfe0e6', scene: 'stone', nextLabel: 'Next rug',
    how: 'Every tool works its own way. Tap clumps with the mallet to break them, then hose the mud off. Match each spot with the cleaner that lifts it: spots glow when the right one is in hand, and a button glows when it is time to switch. Drag lines of soap around, and let them spread. Scrub in circles, chase the foam off the edge, then dry it with long pulls. Finish does the rest of a step for you.',
    load: () => import('./games/rugs.js'),
  },
  {
    id: 'color', name: 'Color by Number', short: 'Color', tag: 'Fill in pictures and endless mandalas', fabric: 'twill', wide: true, perLevel: true, pay: 5,
    color: '#f392ab', dark: '#cf557a', back: '#fbdfe6', scene: 'desk', levelName: coloringName,
    how: 'Pick a color, then tap the spots with its number, or start on one and brush across the rest. Pinch or scroll to zoom, and drag from anywhere else to look around. Find next takes you to a spot you missed.',
    load: () => import('./games/color.js'), nextLabel: 'Next picture', gallery: true,
  },
  {
    id: 'patches', name: 'Patch Match', tag: 'Three alike, off the pile', fabric: 'plaid', isNew: true,
    color: '#f0937f', dark: '#c05a45', back: '#f9ddd3', scene: 'desk',
    how: 'Tap a patch that nothing is lying on. It goes on the ribbon, and three alike are sewn together and gone. The ribbon holds seven.',
    tricky: 'The ribbon holds six, not seven.',
    load: () => import('./games/patches.js'),
  },
  {
    id: 'drop', name: 'Yarn Drop', tag: 'Two alike roll into one', fabric: 'dots', isNew: true,
    color: '#eab04a', dark: '#b87a1a', back: '#f8e3b6', scene: 'wall', nextLabel: 'Next basket',
    how: 'Slide to aim and let go to drop a ball of yarn. Two of the same roll into the next size up. Make the size on the card to finish the basket.',
    load: () => import('./games/drop.js'),
  },
  {
    id: 'arrows', name: 'Arrow Out', tag: 'Untangle a page of arrows', fabric: 'plaid', v: 2,
    color: '#b3a0ee', dark: '#7259c4', back: '#e3dcf8', scene: 'felt',
    how: 'Tap an arrow and it slides off the page, head first, if its way is clear. Bumping into another arrow costs nothing. A pinned one comes loose once enough others have left.',
    load: () => import('./games/arrows.js'),
  },
  {
    id: 'pour', name: 'Pour', tag: 'Sort the colors into bottles', fabric: 'dots', v: 2,
    color: '#fb9d80', dark: '#d2623f', back: '#fbdccf', scene: 'wall',
    how: 'Tap a bottle, then tap where to pour it. Colors only go on top of the same color, or into an empty bottle. Sort them all to finish. In some sets only the top shows, and the rest clears up as you pour.',
    tricky: 'One empty bottle, not two.',
    load: () => import('./games/pour.js'),
  },
  {
    id: 'tangle', name: 'Untangle', tag: 'Move pins till no cords cross', fabric: 'twill', wide: true, isNew: true,
    color: '#a5c466', dark: '#6c8a30', back: '#e6eecb', scene: 'cork',
    how: 'Drag the pins around until no two cords cross. A cord turns bright once nothing crosses it. There is always a way, usually many.',
    load: () => import('./games/tangle.js'),
  },
  {
    id: 'shelf', name: 'Shelf Sort', tag: 'Match three on a shelf', fabric: 'stripe', v: 2,
    color: '#e3a3dd', dark: '#ad5da6', back: '#f3daf0', scene: 'wall',
    how: 'Drag things between cubbies. Three alike in one cubby get packed away, and an empty cubby brings its next row forward. A padlock opens after a few matches.',
    tricky: 'Only three free spots, and more kinds.',
    load: () => import('./games/shelf.js'),
  },
  {
    id: 'buttons', name: 'Loose Buttons', tag: 'The screw one, with buttons', fabric: 'twill', v: 2,
    color: '#6cc5c1', dark: '#2f8d8a', back: '#cfebe9', scene: 'desk',
    how: 'Tap a button to pop it off, if no felt is covering it. It goes in the tin of its color, or waits on the tray. Felt with no buttons left falls away. Two on one thread wait until both are uncovered.',
    load: () => import('./games/buttons.js'),
  },
  {
    id: 'blocks', name: 'Quilt Blocks', tag: 'Fill rows and columns', fabric: 'gingham', wide: true, v: 2,
    color: '#9db4f0', dark: '#5a76c9', back: '#dbe3fa', scene: 'linen', nextLabel: 'Next quilt',
    how: 'Drag the pieces onto the quilt. A full row or column is stitched off and makes room. Some quilts want rows, some want flowers gathered.',
    load: () => import('./games/blocks.js'),
  },
];
export const gameOf = id => GAMES.find(g => g.id === id);
