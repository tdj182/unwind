// node --test   : every generated level can be finished.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeRng } from '../js/core/rng.js';
import * as unravel from '../js/logic/unravel.js';
import * as cubes from '../js/logic/cubes.js';
import * as arrows from '../js/logic/arrows.js';
import * as pour from '../js/logic/pour.js';
import * as shelf from '../js/logic/shelf.js';
import * as buttons from '../js/logic/buttons.js';
import * as blocks from '../js/logic/blocks.js';
import * as patches from '../js/logic/patches.js';
import * as drop from '../js/logic/drop.js';
import * as tangle from '../js/logic/tangle.js';
import * as rugs from '../js/logic/rugs.js';
import * as rooms from '../js/logic/rooms.js';
import * as daily from '../js/logic/daily.js';
import * as place from '../js/logic/place.js';
import { BADGES } from '../js/logic/badges.js';
import { GAMES, gameOf } from '../js/games.js';
import { coloring, rasterize, DRAWINGS } from '../js/logic/pictures.js';

const art = id => assert.ok(fs.existsSync(new URL(`../assets/items/${id}.webp`, import.meta.url)), `no picture of ${id}`);
const LEVELS = Array.from({ length: 80 }, (_, i) => i + 1);

test('unravel: the known order empties the picture and never fills the rack', () => {
  for (const n of LEVELS) {
    const lv = unravel.makeLevel(n);
    const y = new unravel.Yarn(lv.pic, lv.spools);
    const taps = [];
    for (const id of lv.solution) {
      assert.ok(!y.full, `level ${n} rack full`);
      assert.ok(unravel.fronts(lv, taps).some(l => l[0] === id), `level ${n} spool ${id} not at the front`);
      y.tap(id);
      taps.push(id);
    }
    assert.equal(y.left, 0, `level ${n} left stitches`);
    assert.equal(y.active.length, 0, `level ${n} left spools`);
  }
});

test('unravel: hints alone, after a wrong start, usually still finish', () => {
  let ok = 0;
  const some = [2, 5, 9, 14, 25];
  for (const n of some) {
    const lv = unravel.makeLevel(n);
    const y = new unravel.Yarn(lv.pic, lv.spools);
    const taps = [];
    const other = unravel.fronts(lv, taps).map(l => l[0]).find(id => id !== lv.solution[0]);
    y.tap(other);
    taps.push(other);
    while (y.left && !y.full) {
      const id = unravel.hint(lv, y, taps, makeRng(taps.length), 60);
      if (id === null) break;
      y.tap(id);
      taps.push(id);
    }
    if (!y.left) ok++;
  }
  assert.ok(ok >= 3, `only ${ok} of ${some.length}`);
});

test('cubes: taking blocks in the known order always has a clear path', () => {
  for (const n of LEVELS) {
    const lv = cubes.makeLevel(n);
    const left = new Set(lv.cells.map(c => cubes.cellKey(...c)));
    assert.equal(left.size, lv.cells.length, `level ${n} doubled cells`);
    for (const i of lv.order) {
      left.delete(cubes.cellKey(...lv.cells[i]));
      assert.equal(cubes.clearPath(left, lv.cells[i], lv.dirs[i], 12), -1, `level ${n} block ${i}`);
    }
    assert.equal(left.size, 0);
  }
});

test('arrows: known order works, cells are not shared, boards are well filled', () => {
  for (const n of LEVELS) {
    const lv = arrows.makeLevel(n);
    const seen = new Set();
    for (const a of lv.arrows) {
      assert.ok(a.cells.length >= 2);
      a.cells.forEach(([x, y], i) => {
        assert.ok(!seen.has(x + ',' + y), `level ${n} shared cell`);
        seen.add(x + ',' + y);
        if (i) assert.equal(Math.abs(x - a.cells[i - 1][0]) + Math.abs(y - a.cells[i - 1][1]), 1, `level ${n} broken arrow`);
      });
    }
    const gone = new Set();
    for (const i of lv.order) {
      assert.equal(arrows.room(lv, gone, i).free, -1, `level ${n} arrow ${i} blocked`);
      assert.equal(arrows.pinned(lv, gone, i), 0, `level ${n} arrow ${i} still pinned`);
      gone.add(i);
    }
    const free = lv.arrows.filter((_, i) => arrows.room(lv, new Set(), i).free === -1).length;
    if (n > 5) assert.ok(free < lv.arrows.length * 0.75, `level ${n} too open: ${free} of ${lv.arrows.length}`);
    let room = 0;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (!lv.mask || arrows.MASKS[lv.mask].in((x + 0.5) / lv.w, (y + 0.5) / lv.h)) room++;
    assert.ok(seen.size > room * 0.8, `level ${n} (${lv.mask}) only ${seen.size} of ${room}`);
  }
});

test('pour: every level has a solution that really sorts it', () => {
  for (const n of LEVELS) {
    const lv = pour.makeLevel(n);
    let ts = lv.tubes;
    for (const [i, j] of pour.solve(ts)) {
      assert.ok(pour.canPour(ts[i], ts[j]));
      ts = pour.pour(ts, i, j).tubes;
    }
    assert.ok(pour.solved(ts), `level ${n}`);
  }
});

test('shelf: every level can be cleared, goods come in threes', () => {
  for (const n of LEVELS) {
    const lv = shelf.makeLevel(n);
    const count = new Map();
    lv.shelves.flat(2).forEach(v => { if (v) count.set(v, (count.get(v) || 0) + 1); });
    for (const [v, c] of count) assert.equal(c % 3, 0, `level ${n} ${v}`);
    const path = shelf.solve(lv.shelves, { level: lv });
    assert.ok(path, `level ${n} unsolved`);
    const s = shelf.copy(lv.shelves);
    for (const m of path) {
      assert.ok(!shelf.locked(lv, s, m[0]) && !shelf.locked(lv, s, m[2]), `level ${n} through a locked door`);
      assert.ok(shelf.move(s, ...m));
    }
    assert.ok(shelf.done(s), `level ${n}`);
  }
});

test('buttons: the known order finishes every tin with room on the tray', () => {
  for (const n of LEVELS) {
    const lv = buttons.makeLevel(n);
    assert.equal(lv.buttons.length % 3, 0);
    assert.equal(lv.tins.length * 3, lv.buttons.length, `level ${n} tins`);
    const gone = new Set();
    const taps = [];
    for (const id of lv.order) {
      assert.ok(buttons.open(lv, gone, id), `level ${n} button ${id} covered`);
      gone.add(id);
      taps.push(id);
      assert.ok(buttons.replay(lv, taps), `level ${n} tray full`);
    }
    const end = buttons.replay(lv, taps);
    assert.equal(end.tray.length, 0, `level ${n}`);
    assert.ok(end.tins.every(t => !t) && !end.queue.length, `level ${n}`);
  }
});

test('blocks: the dealer always gives three that fit; careful play reaches the goal', () => {
  for (const n of [1, 5, 12, 20]) {
    const lv = blocks.makeLevel(n);
    const r = makeRng(n);
    let board = lv.board;
    let lines = 0;
    for (let turn = 0; turn < 80 && lines < lv.goal; turn++) {
      const left = blocks.dealThree(board, r);
      while (left.length) {
        const tries = left.map((p, i) => ({ i, p, at: blocks.bestPlace(board, blocks.cellsOf(p.id)) })).filter(t => t.at);
        assert.ok(tries.length, `level ${n} stuck`);
        const t = tries.sort((a, b) => b.at.score - a.at.score)[0];
        const out = blocks.put(board, blocks.cellsOf(t.p.id), t.at.x, t.at.y, 1);
        lines += out.rows.length + out.cols.length;
        board = out.board;
        left.splice(t.i, 1);
      }
    }
    assert.ok(lines >= lv.goal, `level ${n}: ${lines} of ${lv.goal}`);
  }
});

test('blocks: flower quilts can be gathered', () => {
  for (const n of [3, 9, 18, 30]) {
    const lv = blocks.makeLevel(n);
    assert.ok(lv.gather, `level ${n}`);
    const r = makeRng(n);
    const got = new Map(lv.gather.map(g => [g.kind, 0]));
    const want = () => lv.gather.filter(g => got.get(g.kind) < g.n).map(g => g.kind);
    let board = lv.board;
    let turns = 0;
    for (; turns < 120 && want().length; turns++) {
      const left = blocks.dealThree(board, r, want());
      while (left.length) {
        const t = left.map((p, i) => ({ i, p, at: blocks.bestPlace(board, blocks.cellsOf(p.id)) })).filter(q => q.at).sort((a, b) => b.at.score - a.at.score)[0];
        assert.ok(t, `level ${n} stuck`);
        const out = blocks.put(board, blocks.cellsOf(t.p.id), t.at.x, t.at.y, t.p.tint, t.p.f);
        out.before.forEach((v, i) => { if (v >= 0 && out.board[i] < 0) { const k = blocks.flowerOf(v); if (k) got.set(k, got.get(k) + 1); } });
        board = out.board;
        left.splice(t.i, 1);
      }
    }
    assert.ok(!want().length, `level ${n} not gathered in ${turns} deals`);
  }
});

test('patches: every pile can be matched without filling the ribbon', () => {
  for (const n of LEVELS) {
    const { tiles, above } = patches.makeLevel(n);
    const gone = tiles.map(() => 0);
    const path = patches.solve(tiles, above, { gone, tray: [] }, { budget: 3000 });
    assert.ok(path, `level ${n} unsolved`);
    const tray = new Map();
    let held = 0;
    for (const i of path) {
      assert.ok(!gone[i] && above[i].every(j => gone[j]), `level ${n} patch ${i} covered`);
      gone[i] = 1;
      held++;
      assert.ok(held <= patches.SLOTS, `level ${n} ribbon full`);
      const k = tiles[i].k;
      tray.set(k, (tray.get(k) || 0) + 1);
      if (tray.get(k) === 3) { tray.set(k, 0); held -= 3; }
    }
    assert.equal(held, 0, `level ${n}`);
    assert.ok(gone.every(Boolean), `level ${n}`);
  }
  patches.FACES.forEach(art);
});

test('drop: a sensible player fills every basket, and piles stay inside', () => {
  for (const n of [1, 3, 6, 10, 15, 24]) {
    const lv = drop.makeLevel(n);
    let won = 0;
    for (let t = 0; t < 3; t++) {
      const sim = new drop.Sim(lv.start);
      const deal = drop.dealer(lv.seed + t);
      let made = 0;
      let full = false;
      for (let d = 0; d < 300 && made < lv.goal.count && !full; d++) {
        const k = deal();
        sim.add(k, drop.aim(sim, k), -drop.BALLS[k].r);
        for (let i = 0; i < 48; i++) { sim.step(1 / 60, e => { if (e.merge >= lv.goal.k) made++; }); if (sim.over > 1.6) full = true; }
        for (const b of sim.balls) assert.ok(b.x > -2 && b.x < drop.W + 2 && b.y < drop.H + 2, `level ${n} ball outside`);
      }
      if (made >= lv.goal.count) won++;
    }
    assert.ok(won >= 1, `level ${n} never filled`);
  }
});

test('tangle: there is a layout with no crossings, and hints lead to one', () => {
  for (const n of LEVELS) {
    const lv = tangle.makeLevel(n);
    assert.equal(tangle.total(lv.home, lv.cords), 0, `level ${n} home`);
    assert.ok(tangle.total(lv.pins, lv.cords) > 0, `level ${n} starts done`);
    const pins = lv.pins.map(p => ({ ...p }));
    let h;
    let moves = 0;
    while (moves++ < 120 && (h = tangle.hint(lv, pins))) { assert.ok(!lv.nailed.includes(h.i), `level ${n} moves a nail`); pins[h.i] = { ...h.to }; }
    assert.equal(tangle.total(pins, lv.cords), 0, `level ${n}`);
  }
});

test('tidy: everything has a picture, a home on the page, and grime in reach', () => {
  for (const n of LEVELS) {
    const lv = rooms.makeLevel(n);
    for (const t of lv.things) art(t.id);
    for (const g of lv.grime) assert.ok(g.x > 0 && g.x < 360 && g.y > 0 && g.y < 560, `level ${n}`);
    for (const b of lv.bunnies) assert.ok(b.x > 0 && b.x < 360 && b.y > rooms.FLOOR && b.y < 560, `level ${n}`);
  }
  for (const r of rooms.ROOMS) for (const [x, y, size, ids] of r.homes) { ids.forEach(art); assert.ok(x - size / 2 >= -14 && x + size / 2 <= 374 && y > 40 && y < 560, `${r.name} ${ids}`); }
  [...rooms.TRASH, ...rooms.CLOTHES, ...shelf.GOODS, ...cubes.PRIZES].forEach(art);
});

test('rugs: levels are complete', () => {
  for (const n of LEVELS) assert.ok(rugs.STYLES.includes(rugs.makeLevel(n).style ?? rugs.makeLevel(n).rug?.style), `level ${n}`);
});

test('rugs: spots and clumps are on the rug, apart, and every spot has a cure', () => {
  for (const n of LEVELS) {
    const lv = rugs.makeLevel(n);
    const { spots, clods } = rugs.jobs(lv);
    assert.deepEqual(rugs.jobs(lv), { spots, clods });
    const h = rugs.WIDE * lv.shape[1];
    for (const q of [...spots, ...clods]) assert.ok(lv.round ? Math.hypot(q.x - rugs.WIDE / 2, q.y - h / 2) < rugs.WIDE / 2 - 25 : q.x > 25 && q.x < rugs.WIDE - 25 && q.y > 25 && q.y < h - 25, `rug ${n}`);
    for (const list of [spots, clods]) list.forEach((a, i) => list.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 50, `rug ${n} crowded`)));
    for (const s of spots) { assert.ok(s.kinds.every(k => rugs.CURES[k])); assert.equal(new Set(s.kinds).size, s.kinds.length); }
  }
});

test('daily: three different games a day, the same for everyone', () => {
  const games = new Set();
  for (let d = 0; d < 400; d++) {
    const key = daily.dayKey(new Date(2026, 11, 1 + d));
    const three = daily.puzzles(key);
    assert.deepEqual(three, daily.puzzles(key));
    assert.equal(new Set(three.map(p => p.game)).size, 3, key);
    for (const p of three) { assert.ok(gameOf(p.game), p.game); assert.ok(p.level >= 1); games.add(p.game); }
    const quilt = daily.patchOf(key);
    assert.ok(quilt.design >= 0 && quilt.design < daily.BLOCKS && quilt.a !== quilt.b, key);
  }
  assert.equal(games.size, GAMES.length - 1); // coloring takes too long for a daily
  assert.equal(daily.monthGrid(2026, 11).filter(Boolean).length, 31);
});

test('cottage and badges: everything can be made, every badge has a picture', () => {
  const owned = { ...place.STARTER };
  let things = Object.keys(owned).length;
  for (let next; (next = place.nextThing(owned)); things++) { owned[next.room.id + '/' + next.slot.id] = 0; assert.equal(next.slot.looks.length, 3); }
  assert.equal(things, place.TOTAL);
  for (const b of BADGES) { art(b.art); assert.equal(b.tiers.length, 3); }
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length);
  for (const g of GAMES) assert.ok(BADGES.some(b => b.stat === 'win-' + g.id), `no badge for ${g.id}`);
  const home = BADGES.find(b => b.stat === 'things');
  assert.ok(home.tiers[2] <= place.TOTAL, 'more things asked for than there are');
});

test('pictures: every sheet is fully covered', () => {
  for (let n = 1; n <= DRAWINGS.length + 20; n++) {
    const ids = rasterize(coloring(n), 120);
    assert.ok(ids.every(v => v > 0), `picture ${n} has bare spots`);
  }
});

test('tricky: every level can be won with its tighter rules', () => {
  for (const n of LEVELS) {
    const p = pour.makeLevel(n, true);
    assert.equal(p.tubes.filter(t => !t.length).length, 1, `pour ${n} empties`);
    let ts = p.tubes;
    for (const [i, j] of pour.solve(ts)) { assert.ok(pour.canPour(ts[i], ts[j])); ts = pour.pour(ts, i, j).tubes; }
    assert.ok(pour.solved(ts), `pour ${n}`);

    const s = shelf.makeLevel(n, true);
    const shelves = shelf.copy(s.shelves);
    assert.equal(shelves.reduce((t, c) => t + c[0].filter(v => v === null).length, 0), 3, `shelf ${n} free spots`);
    for (const m of shelf.solve(s.shelves, { tries: 200, seed: 7, level: s })) { assert.equal(shelf.locked(s, shelves, m[0]) + shelf.locked(s, shelves, m[2]), 0, `shelf ${n} lock`); assert.ok(shelf.move(shelves, ...m)); }
    assert.ok(shelf.done(shelves), `shelf ${n}`);

    const q = patches.makeLevel(n, true);
    const gone = q.tiles.map(() => 0);
    const have = {};
    let held = 0;
    for (const i of patches.solve(q.tiles, q.above, { gone: gone.slice(), tray: [] }, { cap: q.slots, budget: Infinity })) {
      assert.ok(held < patches.TIGHT, `patches ${n} ribbon full`);
      assert.ok(q.above[i].every(j => gone[j]), `patches ${n} covered`);
      gone[i] = 1;
      const k = q.tiles[i].k;
      have[k] = (have[k] || 0) + 1;
      held++;
      if (have[k] === 3) { have[k] = 0; held -= 3; }
    }
    assert.ok(gone.every(Boolean), `patches ${n}`);
  }
});

test('tricky: the same level number always makes the same puzzle', () => {
  for (const m of [pour, shelf, patches]) for (const n of [1, 9, 30]) { assert.deepEqual(m.makeLevel(n, true), m.makeLevel(n, true)); assert.notDeepEqual(m.makeLevel(n, true), m.makeLevel(n)); }
});
