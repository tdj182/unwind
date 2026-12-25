# Unwind: agent brief

A free website of the puzzle games that mobile ads show, without ads, lives,
timers or purchases. Live at https://tdj182.github.io/unwind/ (GitHub Pages,
`main` branch, root folder: a push publishes it). The repo is public.

## Rules

- Nothing is ever locked, limited or sold. Boosters (hint, undo, extra slots)
  are free. Being stuck always offers a way on. Yarn (earned by finishing
  levels) only buys things for the cottage, never anything a game needs, and
  missing a day costs nothing.
- Every generated level must be finishable. Generators build a level from a
  known solution or check it with a solver; `tests/logic.test.mjs` plays them.
- Phone first (touch, portrait, 360 px wide), and fine on a desktop.
- US spelling. No em or en dashes anywhere.
- No build step and no downloads at runtime from other sites: it has to work
  offline.
- Before pushing: `node --test tests/logic.test.mjs`, then
  `node tools/stamp.mjs` (rewrites the offline file list in `sw.js`).

## Layout

- `js/games.js`: the game list (names, colors, scenes, how-to texts,
  `tricky` for games with a second, harder set of levels, `v` to
  raise when a level's content changes so that saved half-played ones restart).
  `js/main.js`: which screen shows. `js/art.js`: patch, badge and quilt block
  pictures.
- `js/views/`: home, today (the daily quilt), place (the cottage's page),
  badges, settings. `js/place/`: the 3D cottage and the cat (three.js).
- `js/core/shell.js`: the frame round every game (top bar, tools, levels,
  saving, the "won" and "stuck" sheets). A game exports `start(ctx)` and returns
  `{ destroy, test }`. `ctx.twist(id, title, text)` explains a new rule the
  first time it appears; `ctx.eve` is true in the evening look; `ctx.count`
  feeds badges. `ctx.tricky` asks for the harder set: `makeLevel(n, true)`.
  Its progress and saves use `trackOf(meta)` as their key; dailies never use it.
  A win without boosters leaves a star on the level (`prog.stars`).
- `js/core/skin.js` (cloth, wood, thread, buttons, yarn: paint with these so
  that games match), `fx.js` (bits and rings), `stage.js` (canvas that redraws
  only while something moves, gestures, tweens), `theme.js` (day and evening
  looks), `sound.js` and `radio.js` (every sound is synthesized), `wallet.js`
  (yarn, counts, badges), `store.js` (localStorage, backup files), `cat.js`.
- `js/logic/`: level generators and rules, no drawing, run in Node.
  `rng.js` has `fitting()`: tries versions of a level and keeps the one nearest
  the wanted difficulty (`mercy`, or `tough` for Tricky). `pictures.js`: 29 drawings read coarsely (Unravel) or
  finely (Color by Number), plus endless mandalas. `rooms.js`: Tidy Up's nine
  rooms as SVG. `daily.js`: three puzzles a day from the date, the same for
  everyone. `place.js`: what the cottage can hold. `badges.js`.
- `assets/items/`: Fluent Emoji (MIT) as 160 px webp. `assets/tex/`: grain made
  by `tools/textures.mjs`. `assets/models/home.bin`: furniture packed by
  `tools/models.mjs` from Quaternius' Ultimate House Interior Pack (CC0).

## Offline and updates

`sw.js` saves every file and answers from that copy only. A new version is
saved whole beside the old one and takes over when no game is open
(`js/core/offline.js`), so files of two versions never mix. The script in
`index.html` repairs a page that cannot start because of mixed files. GitHub
Pages lets browsers reuse files for ten minutes, so an update can take that
long to show. The worker only runs on https, not on a local server.

## Checking in a browser

Every game puts itself on `window.__game`: `test.step()` plays one good move,
`test.left()` says how much is left, `test.ready()` (some games) when it is not
busy, and `test.aim()` gives the next good move as finger strokes
`[[{ x, y }, ...], ...]` in stage coordinates, to play whole levels with real
touches. The cottage is `window.__place`.

Safari: no canvas `filter`, use `roundRect` from stage.js, sound starts only on
a touch's end, `toDataURL('image/webp')` may give a png (fall back to jpeg).

## Adding a game

Generator in `js/logic`, a test for it, the game in `js/games` (with the test
hooks above and an evening look), an entry in `js/games.js`, a picture in `ART`
(art.js), a badge in `js/logic/badges.js`, then stamp.
