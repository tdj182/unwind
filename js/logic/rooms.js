// The rooms of Tidy Up, drawn as SVG on a 360 by 560 sheet, and what lives in
// each. A home is [x, base y, size, things that may go there].
import { makeRng } from '../core/rng.js';

const R = (x, y, w, h, f, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const P = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const C = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
const E = (x, y, a, b, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${more}/>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

const planks = (a, b) => R(0, 400, 360, 160, a) + many(5, i => R(0, 400 + i * 32, 360, 2, b)) + many(14, i => R((i * 83) % 360, 402 + (i % 5) * 32, 2, 30, b)) + R(0, 400, 360, 12, 'rgba(40,24,40,.12)');
const tiles = (a, b) => R(0, 400, 360, 160, a) + many(36, i => ((i % 9 + Math.floor(i / 9)) % 2 ? R((i % 9) * 40, 400 + Math.floor(i / 9) * 40, 40, 40, b) : '')) + R(0, 400, 360, 10, 'rgba(40,24,40,.1)');
const skirting = R(0, 386, 360, 15, '#fffaf0') + R(0, 398, 360, 3, 'rgba(40,24,40,.15)');
// what is outside: the game sets night before it asks for a room's art
export const sky = { night: false };
const S = (day, night) => (sky.night ? night : day);
const view = (x, y, w, h) => R(x - 9, y - 9, w + 18, h + 18, '#fffaf0', 5) + `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none">${R(0, 0, 100, 100, S('#aadcf5', '#2b3166'))}${C(76, 24, 11, '#fff3c2')}${sky.night ? many(9, i => C((i * 37 + 8) % 100, (i * 23 + 6) % 58, 1.3, '#fff6d8')) : E(28, 26, 17, 6, '#fff') + E(40, 22, 12, 7, '#fff')}${E(22, 98, 60, 32, S('#93cf8b', '#3a4a6e'))}${E(86, 102, 54, 30, S('#6fb873', '#2c3a5c'))}</svg>` + R(x + w / 2 - 3, y, 6, h, '#fffaf0') + R(x, y + h / 2 - 3, w, 6, '#fffaf0') + R(x - 16, y + h + 6, w + 32, 11, '#efe2c8', 3);
const board = (x, y, w) => R(x, y, w, 9, '#c08a55', 3) + R(x, y + 7, w, 3, 'rgba(40,24,40,.2)') + P(`M${x + 14} ${y + 9}h8v14zM${x + w - 22} ${y + 9}h8l-8 14z`, '#9a6a3e');

const WALLS = [['#f6d5d0', '#f9e0dc'], ['#cfe3f1', '#dcebf6'], ['#dcd4f2', '#e7e1f7'], ['#f8e3b4', '#fbecca'], ['#cdeadb', '#daf1e5']];

export const ROOMS = [
  {
    name: 'Bedroom', laundry: true,
    art: w => R(0, 0, 360, 400, w[0]) + many(10, i => R(i * 36 + 9, 0, 18, 400, w[1])) + skirting + planks('#d9a873', '#c4925c') + E(180, 482, 142, 46, '#8fa7e6') + E(180, 482, 124, 38, 'none', 'stroke="#fffaf0" stroke-width="3" stroke-dasharray="8 7"') +
      view(42, 58, 96, 104) + P('M22 36h34c4 50-6 100-26 140H18c4-40 6-90 4-140z', '#ee7f97') + P('M160 36h-34c-4 50 6 100 26 140h12c-4-40-6-90-4-140z', '#ee7f97') + R(12, 32, 156, 8, '#a9713f', 4) +
      board(200, 160, 144) +
      R(200, 238, 156, 130, '#a9713f', 20) + R(212, 250, 132, 60, '#c08a55', 12) + R(180, 316, 176, 60, '#fffaf0', 12) + R(276, 292, 70, 38, '#fff', 15) + P('M174 332c40-10 84 6 128-2l58 4v44H174z', '#6f8fe0') + many(6, i => C(192 + i * 28, 354, 5, '#a9bff2')) + R(182, 376, 10, 20, '#8a5a3b') + R(342, 376, 10, 20, '#8a5a3b') +
      R(18, 306, 92, 10, '#c08a55', 4) + R(24, 316, 80, 78, '#b67f49', 5) + R(31, 324, 66, 28, '#cf9a62', 4) + R(31, 358, 66, 28, '#cf9a62', 4) + C(64, 338, 4, '#ffd257') + C(64, 372, 4, '#ffd257'),
    homes: [[64, 172, 50, ['potted-plant', 'cactus']], [116, 172, 44, ['tulip', 'nesting-dolls']], [230, 160, 50, ['books']], [274, 160, 46, ['crystal-ball', 'camera', 'trophy']], [320, 160, 46, ['radio', 'headphone', 'bell']], [44, 306, 46, ['alarm-clock']], [86, 306, 38, ['candle', 'glass-of-milk']], [308, 306, 60, ['teddy-bear']], [272, 104, 62, ['framed-picture']], [146, 398, 104, ['guitar', 'violin']]],
    grime: [[90, 108, 26, 'smudge'], [270, 210, 22, 'dust'], [64, 348, 24, 'dust'], [230, 352, 24, 'spill'], [180, 480, 30, 'spill'], [326, 26, 30, 'web'], [90, 440, 26, 'dust'], [290, 510, 26, 'spill']],
  },
  {
    name: 'Kitchen', laundry: false,
    art: w => R(0, 0, 360, 400, w[0]) + many(9, i => R(i * 40, 170, 2, 100, '#fffaf0')) + many(4, i => R(0, 170 + i * 30, 360, 2, '#fffaf0')) + tiles('#f4ead8', '#e4b9a0') +
      view(222, 44, 108, 92) + R(206, 26, 140, 22, '#e2696f', 4) + many(7, i => P(`M${206 + i * 20} 46h20c0 12-20 12-20 0z`, i % 2 ? '#e2696f' : '#fffaf0')) + board(16, 86, 166) + board(16, 158, 166) +
      R(0, 262, 360, 15, '#efe2c8', 3) + R(0, 275, 360, 118, '#5fa8a4') + R(0, 390, 360, 11, '#3f7d7a') + many(2, i => R(10 + i * 94, 286, 84, 96, '#74bcb7', 7) + C(82 + i * 28, 334, 5, '#ffd257')) +
      R(206, 258, 112, 135, '#e8e6ef', 6) + R(206, 252, 112, 12, '#4a4460', 4) + many(4, i => C(226 + i * 24, 281, 6, '#4a4460')) + R(220, 300, 84, 66, '#4a4460', 8) + R(228, 308, 68, 40, '#7d7597', 5) + R(224, 372, 76, 6, '#b8b3c9', 3) + R(324, 286, 30, 96, '#74bcb7', 7),
    homes: [[44, 86, 46, ['honey-pot', 'canned-food']], [98, 86, 44, ['glass-of-milk', 'hot-beverage']], [152, 86, 46, ['pancakes', 'cupcake']], [44, 158, 46, ['bowl-with-spoon', 'green-salad']], [98, 158, 44, ['cookie', 'croissant', 'doughnut']], [152, 158, 46, ['bread', 'cheese-wedge']], [40, 263, 56, ['teapot']], [96, 263, 46, ['pineapple', 'grapes']], [150, 263, 46, ['red-apple', 'lemon', 'peach']], [262, 256, 66, ['pot-of-food', 'shallow-pan-of-food', 'cooking']], [246, 146, 44, ['herb', 'seedling']], [306, 146, 46, ['potted-plant', 'tulip']]],
    grime: [[276, 88, 25, 'smudge'], [60, 210, 22, 'spill'], [170, 220, 20, 'spill'], [262, 328, 24, 'dust'], [52, 334, 24, 'spill'], [180, 470, 32, 'spill'], [90, 430, 24, 'spill'], [22, 24, 28, 'web'], [286, 500, 28, 'spill']],
  },
  {
    name: 'Bathroom', laundry: true,
    art: w => R(0, 0, 360, 400, w[0]) + many(10, i => R(i * 40, 190, 2, 210, '#fffaf0')) + many(6, i => R(0, 190 + i * 40, 360, 2, '#fffaf0')) + R(0, 182, 360, 9, '#fffaf0') + tiles('#eaf2f6', '#a9cfe0') +
      C(256, 94, 62, '#c08a55') + C(256, 94, 53, '#d9eef6') + P('M222 118l52-62h16l-58 72z', '#fff', 'opacity=".6"') + board(186, 200, 140) + board(16, 150, 128) +
      R(206, 270, 104, 34, '#fff', 14) + R(200, 264, 116, 13, '#fffaf0', 6) + R(240, 302, 36, 92, '#f1ecf6', 6) + R(252, 236, 10, 30, '#b8b3c9', 4) + R(252, 234, 26, 9, '#b8b3c9', 4) +
      P('M6 296h184c4 60-16 92-40 92H46C22 388 2 356 6 296z', '#fff') + R(0, 288, 196, 14, '#fffaf0', 7) + P('M14 316h168c0 40-14 64-34 64H48c-20 0-34-24-34-64z', '#eef4f8') + C(44, 393, 8, '#ffd257') + C(152, 393, 8, '#ffd257') + R(12, 238, 10, 52, '#b8b3c9', 4) + R(12, 236, 34, 9, '#b8b3c9', 4) + E(180, 488, 100, 34, '#f4a9b8') + E(180, 488, 86, 26, 'none', 'stroke="#fff" stroke-width="3" stroke-dasharray="7 6"'),
    homes: [[208, 200, 44, ['toothbrush']], [246, 200, 44, ['lotion-bottle']], [282, 200, 38, ['lipstick']], [314, 200, 40, ['candle']], [40, 150, 46, ['potted-plant', 'cactus']], [84, 150, 44, ['mirror', 'yarn']], [124, 150, 40, ['roll-of-paper']], [92, 292, 50, ['duck']], [150, 292, 42, ['sponge']], [226, 266, 38, ['soap']], [78, 88, 58, ['framed-picture']], [334, 398, 56, ['bucket']]],
    grime: [[256, 94, 30, 'smudge'], [90, 340, 26, 'dust'], [150, 350, 20, 'spill'], [258, 350, 20, 'dust'], [70, 220, 22, 'dust'], [180, 486, 30, 'spill'], [80, 440, 26, 'spill'], [336, 24, 28, 'web'], [286, 500, 26, 'dust']],
  },
  {
    name: 'Living room', laundry: true,
    art: w => R(0, 0, 360, 400, w[0]) + many(5, i => many(10, j => C(18 + j * 36 + (i % 2) * 18, 24 + i * 74, 5, w[1]))) + skirting + planks('#c99566', '#b27f50') + E(170, 486, 150, 46, '#e98a78') + E(170, 486, 130, 36, 'none', 'stroke="#fff6e0" stroke-width="3" stroke-dasharray="8 7"') +
      board(20, 126, 200) + view(258, 52, 76, 100) + R(38, 262, 196, 88, '#4f9a94', 24) + R(24, 296, 34, 92, '#5fb0a9', 16) + R(214, 296, 34, 92, '#5fb0a9', 16) + R(52, 322, 168, 44, '#74c4bc', 12) + R(134, 322, 3, 44, '#4f9a94') + R(44, 362, 184, 24, '#4f9a94', 6) + R(48, 384, 12, 12, '#7a4d33') + R(212, 384, 12, 12, '#7a4d33') +
      R(258, 310, 100, 10, '#c08a55', 4) + R(262, 320, 92, 74, '#a9713f', 4) + R(268, 326, 80, 62, '#7a4d33', 3),
    homes: [[46, 126, 48, ['mantelpiece-clock']], [92, 126, 48, ['books']], [140, 126, 46, ['trophy', 'crystal-ball']], [190, 126, 48, ['radio', 'camera']], [308, 312, 86, ['television']], [308, 386, 50, ['video-game', 'joystick']], [92, 328, 56, ['teddy-bear', 'violin']], [150, 328, 46, ['yarn', 'open-book', 'headphone']], [274, 162, 42, ['cactus', 'potted-plant']], [320, 162, 42, ['tulip', 'candle']], [128, 226, 62, ['framed-picture']]],
    grime: [[296, 100, 24, 'smudge'], [120, 300, 24, 'dust'], [180, 344, 20, 'spill'], [70, 200, 20, 'dust'], [150, 486, 32, 'spill'], [60, 436, 24, 'dust'], [250, 440, 24, 'spill'], [24, 24, 30, 'web'], [286, 516, 26, 'dust']],
  },
  {
    name: 'Playroom', laundry: true,
    art: w => R(0, 0, 360, 400, w[0]) + many(5, i => R(i * 72 + 18, 0, 36, 400, w[1])) + skirting + planks('#e5c08d', '#d3a872') + E(180, 486, 140, 44, '#8a9fe6') + E(180, 486, 122, 35, 'none', 'stroke="#fffaf0" stroke-width="3" stroke-dasharray="8 7"') +
      P('M-4 14q92 34 184 12t184-8', 'none', 'stroke="#fffaf0" stroke-width="3"') + many(9, i => P(`M${6 + i * 40} ${[20, 27, 31, 31, 28, 24, 20, 17, 16][i]}h24l-12 26z`, ['#ee7f97', '#ffd257', '#74bcb7', '#a88bf0'][i % 4])) +
      view(232, 76, 92, 84) + board(18, 130, 180) + R(14, 290, 210, 104, '#fffaf0', 8) + many(3, i => R(22 + i * 66, 300, 60, 86, ['#f7b7c0', '#b5dcf0', '#c8e6b4'][i], 5) + R(22 + i * 66, 300, 60, 12, 'rgba(40,24,40,.12)', 5)) +
      R(246, 318, 102, 76, '#e9905e', 8) + many(3, i => R(252, 330 + i * 21, 90, 3, '#cf7544')) + R(240, 304, 114, 20, '#f5a878', 8) + R(288, 318, 18, 18, '#ffd257', 4),
    homes: [[48, 130, 48, ['nesting-dolls']], [98, 130, 46, ['duck']], [150, 130, 46, ['alarm-clock', 'crystal-ball']], [46, 290, 54, ['teddy-bear']], [100, 290, 46, ['crayon']], [150, 290, 46, ['books']], [198, 290, 42, ['yarn', 'bell']], [52, 384, 46, ['basketball', 'soccer-ball']], [118, 384, 46, ['joystick', 'video-game']], [184, 384, 46, ['wrapped-gift']], [272, 304, 46, ['trophy', 'crown']], [322, 304, 44, ['camera', 'headphone']], [282, 246, 56, ['balloon']], [92, 236, 58, ['framed-picture']]],
    grime: [[278, 116, 24, 'smudge'], [60, 340, 22, 'dust'], [200, 226, 22, 'spill'], [180, 486, 30, 'spill'], [90, 440, 24, 'dust'], [297, 360, 22, 'dust'], [336, 66, 24, 'web'], [286, 500, 26, 'spill']],
  },
  {
    name: 'Craft room', laundry: false,
    art: w => R(0, 0, 360, 400, w[0]) + many(12, i => R(0, i * 34, 360, 17, w[1])) + skirting + planks('#e0b98a', '#cba172') +
      R(14, 44, 206, 156, '#c08a55', 8) + R(22, 52, 190, 140, '#efcf9f', 4) + many(9, i => many(6, j => C(36 + i * 20.5, 66 + j * 22, 2, '#c79b62'))) + board(240, 96, 108) + board(240, 176, 108) +
      R(0, 288, 360, 15, '#fffaf0', 4) + R(0, 301, 360, 4, 'rgba(40,24,40,.18)') + R(10, 304, 82, 90, '#e98a9c', 5) + many(3, i => R(17, 310 + i * 28, 68, 23, '#f5a9b7', 4) + C(51, 322 + i * 28, 4, '#fffaf0')) + R(334, 304, 13, 92, '#d9c39a') + R(230, 304, 13, 92, '#d9c39a') + E(180, 486, 128, 38, '#9ed0c0') + E(180, 486, 112, 30, 'none', 'stroke="#fff" stroke-width="3" stroke-dasharray="8 7"'),
    homes: [[56, 120, 52, ['scissors']], [112, 116, 50, ['paintbrush']], [174, 124, 58, ['artist-palette']], [66, 186, 48, ['pencil']], [130, 186, 46, ['crayon']], [184, 186, 44, ['safety-pin', 'puzzle-piece']], [268, 96, 48, ['books']], [320, 96, 46, ['globe-showing-americas']], [268, 176, 46, ['yarn']], [320, 176, 44, ['camera', 'nesting-dolls']], [44, 290, 46, ['thread']], [96, 290, 46, ['notebook']], [282, 292, 88, ['laptop']], [164, 290, 46, ['potted-plant', 'hot-beverage']]],
    grime: [[290, 240, 24, 'spill'], [120, 230, 22, 'dust'], [50, 348, 24, 'spill'], [180, 340, 24, 'dust'], [180, 484, 30, 'spill'], [80, 440, 26, 'spill'], [336, 24, 28, 'web'], [286, 510, 26, 'spill']],
  },
  {
    name: 'Bakery', laundry: false,
    art: w => R(0, 0, 360, 400, w[0]) + many(18, i => R(i * 20 + 8, 0, 4, 400, w[1])) + tiles('#fbeedd', '#d99a7c') +
      many(9, i => P(`M${i * 40} 0h40v34c0 17-40 17-40 0z`, i % 2 ? '#fffaf0' : '#e2696f')) + R(0, 30, 360, 4, 'rgba(40,24,40,.12)') + board(18, 122, 190) + board(18, 190, 190) +
      R(238, 78, 102, 122, '#a9713f', 6) + R(246, 86, 86, 106, '#3d4a52', 4) + many(4, i => R(256, 104 + i * 21, [60, 44, 54, 36][i], 4, '#e9f0ea', 2)) + C(320, 172, 6, '#f7b7c0') +
      R(0, 262, 360, 14, '#fffaf0', 3) + R(0, 274, 360, 122, '#c98b5d') + many(6, i => R(i * 72 - 2, 276, 3, 120, '#b3764a')) + R(14, 282, 204, 92, '#8a5a3b', 8) + R(20, 288, 192, 80, '#fbe6c6', 5) + R(20, 325, 192, 5, '#fffaf0') + P('M20 368l50-80h30l-50 80z', '#fff', 'opacity=".3"') + R(236, 290, 108, 92, '#b67a4c', 6) + E(290, 336, 34, 25, '#fffaf0') + P('M278 340c-6-14 8-18 12-10 4-8 18-4 12 10l-12 11z', '#e2696f') + R(0, 388, 360, 12, '#8a5a3b'),
    homes: [[46, 122, 46, ['bread']], [98, 122, 46, ['croissant']], [150, 122, 46, ['pretzel']], [190, 122, 38, ['cookie']], [46, 190, 46, ['honey-pot']], [98, 190, 46, ['glass-of-milk']], [150, 190, 46, ['teapot']], [190, 190, 38, ['candle', 'tulip']], [54, 326, 38, ['cupcake']], [114, 326, 38, ['doughnut']], [174, 326, 38, ['soft-ice-cream']], [54, 367, 36, ['pancakes']], [114, 367, 36, ['cherries', 'strawberry']], [174, 367, 36, ['peach', 'lemon']], [262, 263, 50, ['bell', 'hot-beverage']], [318, 263, 50, ['potted-plant', 'bubble-tea']]],
    grime: [[288, 132, 24, 'smudge'], [110, 230, 22, 'spill'], [250, 232, 22, 'spill'], [290, 336, 24, 'spill'], [116, 344, 24, 'smudge'], [180, 470, 32, 'spill'], [80, 430, 24, 'spill'], [336, 72, 26, 'web'], [280, 505, 28, 'spill']],
  },
  {
    name: 'Garden', laundry: false, outside: true,
    art: () => R(0, 0, 360, 400, S('#a9dcf2', '#3a4480')) + C(300, 60, 26, '#fff0b8') + E(70, 62, 42, 13, '#fff') + E(94, 52, 28, 14, '#fff') + E(230, 118, 34, 10, '#fff') + E(70, 300, 170, 110, '#a5d79a') + E(300, 310, 180, 120, '#8ccb86') +
      many(10, i => P(`M${i * 37 - 4} 398V${224 + (i % 2) * 5}l15-15 15 15V398z`, i % 2 ? '#e9c493' : '#f0d0a4')) + R(0, 262, 360, 12, '#d9ae78') + R(0, 346, 360, 12, '#d9ae78') +
      R(0, 392, 360, 168, '#7cc07a') + many(26, i => P(`M${(i * 61) % 356} ${410 + (i * 37) % 140}l4-10 3 10 5-8 0 8z`, '#5fa862')) + P('M120 400h110c4 60 30 110 60 160H70c30-50 46-100 50-160z', '#eadcc0') + many(5, i => E(176 + (i % 2) * 22 - 10, 424 + i * 32, 32 + i * 5, 11, '#d6c4a2')) +
      R(20, 296, 170, 12, '#b67f49', 3) + R(28, 308, 11, 88, '#9a6a3e') + R(172, 308, 11, 88, '#9a6a3e') + R(28, 354, 154, 9, '#b67f49', 2) + R(248, 60, 14, 336, '#8a5a3b') + P('M255 90c40-10 70-6 100 12v9c-36-14-66-14-100-6z', '#8a5a3b') + E(286, 40, 74, 44, '#5fae62') + E(334, 58, 60, 38, '#74c072') + E(246, 58, 46, 32, '#74c072'),
    homes: [[48, 297, 50, ['potted-plant']], [96, 297, 46, ['seedling']], [146, 297, 46, ['cactus', 'tulip']], [66, 356, 42, ['tomato', 'carrot']], [116, 356, 42, ['mushroom', 'red-apple']], [152, 356, 38, ['jack-o-lantern', 'ear-of-corn']], [318, 104, 50, ['nest-with-eggs']], [330, 396, 86, ['sunflower']], [216, 398, 54, ['bucket']], [76, 214, 44, ['butterfly']], [292, 262, 48, ['hibiscus', 'rose']], [284, 396, 48, ['basketball', 'soccer-ball']]],
    grime: [[60, 246, 22, 'spill'], [190, 246, 22, 'dust'], [106, 330, 22, 'dust'], [180, 440, 28, 'spill'], [188, 510, 30, 'spill'], [320, 240, 24, 'web'], [70, 470, 26, 'dust'], [296, 480, 24, 'spill']],
  },
  {
    name: 'Attic', laundry: true,
    art: () => R(0, 0, 360, 400, '#e3caa8') + many(13, i => R(i * 30, 0, 2, 400, '#cfb088')) + P('M0 0h130L0 150z', '#a9794f') + P('M360 0H230l130 150z', '#a9794f') + many(4, i => P(`M${26 + i * 28} 0h3L0 ${34 + i * 32}v-4z`, '#94683f') + P(`M${334 - i * 28} 0h-3L360 ${34 + i * 32}v-4z`, '#94683f')) + P('M130 0h16L0 168v-18z', '#7d5034') + P('M230 0h-16l146 168v-18z', '#7d5034') +
      C(180, 92, 48, '#fffaf0') + C(180, 92, 39, S('#aadcf5', '#2b3166')) + (sky.night ? C(192, 80, 9, '#fff3c2') + many(5, i => C(154 + i * 12, 70 + (i * 17) % 34, 1.2, '#fff6d8')) : E(168, 84, 14, 5, '#fff')) + P('M144 108a39 39 0 0072 0c-22-12-50-12-72 0z', S('#93cf8b', '#3a4a6e')) + R(178, 53, 4, 78, '#fffaf0') + R(141, 90, 78, 4, '#fffaf0') +
      board(40, 200, 132) + board(200, 200, 124) + skirting + planks('#b98a5c', '#a3764a') + E(180, 486, 132, 40, '#a86a86') + E(180, 486, 115, 32, 'none', 'stroke="#fbe6c6" stroke-width="3" stroke-dasharray="8 7"') +
      R(16, 312, 132, 82, '#8a5a3b', 10) + R(16, 312, 132, 28, '#9f6b47', 10) + R(16, 338, 132, 6, '#d9a84a') + R(30, 312, 7, 82, '#d9a84a') + R(127, 312, 7, 82, '#d9a84a') + R(74, 332, 16, 20, '#ffd257', 3) +
      R(236, 304, 106, 90, '#d9ae78', 3) + R(236, 304, 106, 10, '#c3955f') + R(283, 304, 12, 90, '#ecd0a0') + R(250, 258, 78, 46, '#cf9f68', 3) + R(250, 258, 78, 8, '#b98a55') + R(283, 258, 12, 46, '#ecd0a0'),
    homes: [[66, 200, 46, ['books']], [112, 200, 46, ['globe-showing-americas', 'crystal-ball']], [152, 200, 40, ['candle', 'nesting-dolls']], [226, 200, 46, ['camera', 'radio']], [268, 200, 44, ['mantelpiece-clock']], [306, 200, 40, ['trophy', 'crown']], [50, 312, 54, ['teddy-bear']], [108, 312, 50, ['wrapped-gift', 'yarn']], [288, 258, 54, ['television', 'framed-picture']], [192, 398, 100, ['guitar', 'violin']], [86, 262, 46, ['mirror']], [212, 268, 44, ['butterfly', 'bell']]],
    grime: [[180, 92, 24, 'smudge'], [80, 356, 24, 'dust'], [288, 350, 24, 'dust'], [140, 252, 20, 'dust'], [30, 200, 30, 'web'], [332, 200, 28, 'web'], [180, 486, 30, 'spill'], [90, 440, 26, 'dust'], [290, 506, 26, 'dust']],
  },
];

export const TRASH = ['rolled-up-newspaper', 'banana', 'takeout-box', 'cup-with-straw', 'bone', 'fallen-leaf', 'page-with-curl', 'french-fries', 'popcorn'];
export const CLOTHES = ['t-shirt', 'jeans', 'socks', 'dress', 'scarf', 'gloves', 'coat'];
export const FLOOR = 412;

export function makeLevel(n) {
  const r = makeRng('tidy:' + n);
  const room = ROOMS[(n - 1) % ROOMS.length];
  const homes = Math.min(4 + Math.floor(n * 0.6), room.homes.length - 2, 10);
  const trash = Math.min(2 + Math.floor(n / 4), 5);
  const wash = room.laundry ? Math.min(1 + Math.floor(n / 5), 3) : 0;
  const stains = Math.min(3 + Math.floor(n / 3), room.grime.length);
  const things = [];
  const used = new Set();
  const spots = [];
  // scatter across the floor, away from the bins and one another
  const floorSpot = () => {
    let best = null;
    let far = -1;
    for (let i = 0; i < 70; i++) {
      const p = { x: r.range(24, 336), y: r.range(FLOOR - 28, 536) };
      if (p.y > 456 && (p.x < 100 || (p.x > 256 && room.laundry))) continue;
      const d = spots.length ? Math.min(...spots.map(q => Math.hypot(q.x - p.x, (q.y - p.y) * 1.15))) : 99;
      if (d > far) { far = d; best = p; }
    }
    best = best || { x: 180, y: 470 };
    spots.push(best);
    return best;
  };
  const mixed = r.shuffle(room.homes);
  // places nothing belongs this time: clutter gets left there too
  const stray = mixed.slice(homes).filter(q => q[1] < 390 && q[2] < 60);
  const lay = () => {
    if (!stray.length || !r.chance(0.7)) return floorSpot();
    const [x, y] = stray.pop();
    return { x, y: y - 20 };
  };
  for (const [x, y, s, ids] of mixed.slice(0, homes)) {
    const free = ids.filter(id => !used.has(id));
    if (!free.length) continue;
    const id = r.pick(free);
    used.add(id);
    things.push({ id, kind: 'home', home: { x, y: y - s / 2, s }, s: Math.min(s, 66), ...floorSpot(), rot: r.range(-1.1, 1.1) });
  }
  for (const id of r.sample(TRASH, trash)) things.push({ id, kind: 'trash', s: 44, ...lay(), rot: r.range(-1, 1) });
  for (const id of r.sample(CLOTHES, wash)) things.push({ id, kind: 'wash', s: 50, ...lay(), rot: r.range(-1.2, 1.2) });
  const grime = r.sample(room.grime, stains).map(([x, y, q, kind]) => ({ x, y, r: q, kind, seed: r.int(1, 1e6) }));
  const wall = r.pick(WALLS);
  const pile = r.shuffle(things);
  // dust bunnies move in from level 5
  const bunnies = n >= 5 ? Array.from({ length: Math.min(1 + Math.floor((n - 5) / 6), 3) }, () => ({ x: r.range(40, 320), y: r.range(FLOOR + 14, 520), s: r.range(34, 44) })) : [];
  return { room, wall, things: pile, grime, bunnies };
}
