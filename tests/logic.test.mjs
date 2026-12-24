// node --test   : every generated level can be finished.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/core/rng.js';
import * as unravel from '../js/logic/unravel.js';
import * as cubes from '../js/logic/cubes.js';
import * as arrows from '../js/logic/arrows.js';
import * as pour from '../js/logic/pour.js';
import * as shelf from '../js/logic/shelf.js';
import * as buttons from '../js/logic/buttons.js';
import * as blocks from '../js/logic/blocks.js';
import { coloring, rasterize, DRAWINGS } from '../js/logic/pictures.js';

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
      gone.add(i);
    }
    const free = lv.arrows.filter((_, i) => arrows.room(lv, new Set(), i).free === -1).length;
    if (n > 5) assert.ok(free < lv.arrows.length * 0.75, `level ${n} too open: ${free} of ${lv.arrows.length}`);
    if (n % 3 !== 2) assert.ok(seen.size > lv.w * lv.h * 0.8, `level ${n} only ${seen.size} of ${lv.w * lv.h}`);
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
    const path = shelf.solve(lv.shelves);
    assert.ok(path, `level ${n} unsolved`);
    const s = shelf.copy(lv.shelves);
    for (const m of path) assert.ok(shelf.move(s, ...m));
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

test('pictures: every sheet is fully covered', () => {
  for (let n = 1; n <= DRAWINGS.length + 20; n++) {
    const ids = rasterize(coloring(n), 120);
    assert.ok(ids.every(v => v > 0), `picture ${n} has bare spots`);
  }
});
