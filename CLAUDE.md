# Unwind: agent brief

A free website of the puzzle games that mobile ads show, without ads, lives,
timers or purchases. Live at https://tdj182.github.io/unwind/ (GitHub Pages,
`main` branch, root folder: a push publishes it). The repo is public.

## Rules

- Nothing is ever locked, limited or sold. Boosters (hint, undo, extra slots)
  are free. Being stuck always offers a way on.
- Every generated level must be finishable. Generators build a level from a
  known solution or check it with a solver; `tests/logic.test.mjs` plays them.
- Phone first (touch, portrait, 360 px wide), and fine on a desktop.
- US spelling. No em or en dashes anywhere.
- No build step and no downloads at runtime from other sites: it has to work
  offline.
- Before pushing: `node --test tests/logic.test.mjs`, then
  `node tools/stamp.mjs` (rewrites the offline file list in `sw.js`).

## Layout

- `js/main.js`: the game list (names, colors, how-to texts) and the home quilt.
  `js/art.js`: the patch pictures.
- `js/core/shell.js`: the frame round every game (top bar, tools, levels,
  saving, the "won" and "stuck" sheets). A game exports `start(ctx)` and returns
  `{ destroy, test }`; `test.step()` plays one good move and `test.left()` says
  how much is left, for automated browser checks (`window.__game`).
- `js/core/stage.js`: canvas that redraws only while something moves, gestures,
  tweens. `sound.js`: all sounds are synthesized. `store.js`: localStorage.
- `js/logic/`: level generators and rules, no drawing, run in Node.
  `rng.js` has `fitting()`: tries versions of a level and keeps the one nearest
  the wanted difficulty.
- `js/logic/pictures.js`: 29 drawings made of shapes, read coarsely (Unravel's
  stitches) or finely (Color by Number's regions), plus endless mandalas.
- `js/logic/rooms.js`: Tidy Up's rooms as SVG, with where things belong.
- `js/games/`: one file per game. Cube Away uses three.js (`vendor/three`).
- `assets/items/`: Fluent Emoji (MIT) as 160 px webp.

## Adding a game

Generator in `js/logic`, a test for it, the game in `js/games`, an entry in
`GAMES` (main.js), a picture in `ART` (art.js), then stamp.
