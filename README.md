# Unwind

The puzzle games from the mobile ads, as they look in the ads: no ads, no lives,
no timers, nothing to buy. Every hint, undo and extra slot is free.

**Play: https://tdj182.github.io/unwind/**

Works on phones, tablets and computers. Add it to your home screen and it runs
like an app, even offline.

| Game | The ad you saw |
| --- | --- |
| Unravel | Spools pulling yarn out of a knitted picture |
| Cube Away | The 3D cube of blocks with arrows |
| Tidy Up | Scrubbing and putting away a messy room |
| Rug Wash | Hosing, scrubbing and drying a filthy rug |
| Color by Number | Pictures and endless mandalas |
| Patch Match | Three alike off a pile of tiles |
| Yarn Drop | Balls that merge into bigger ones |
| Arrow Out | A page of tangled arrows |
| Pour | Sorting colored water into bottles |
| Untangle | Moving pins until no ropes cross |
| Shelf Sort | Matching three things on a shelf |
| Loose Buttons | The one with the screws, with buttons |
| Quilt Blocks | Filling rows and columns with pieces |

Levels are made as you go, so none of the games run out, and each one can be
finished. New rules turn up as the levels climb.

Pour, Shelf Sort and Patch Match also have a Tricky set of levels, open from the
start, for anyone who wants less room to move. Tap the level number to switch.

There is also:

- **A cottage** to furnish with the yarn you earn from finishing levels, and a
  cat who lives in it.
- **A quilt a month**: three small puzzles a day sew that day's patch. Missed
  days can be sewn later.
- **Badges**, in cotton, silver and gold.
- **A radio** with slow music, rain, a fireplace and a summer night, to mix.
- **Day and evening looks**, by the clock or as you like.
- **Backup**: progress stays on your device, and can be saved to a file and
  opened on another one (Settings).

## Running it

It is plain HTML, CSS and JavaScript with no build step. Serve the folder with
anything, for example `npx serve`, and open it.

- `node --test tests/logic.test.mjs` checks that generated levels can be finished.
- `node tools/stamp.mjs` refreshes the offline file list. Run it before pushing.

## Credits

- Household objects: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT)
- Cottage furniture: [Quaternius](https://quaternius.com), Ultimate House Interior Pack (CC0)
- 3D: [three.js](https://threejs.org) (MIT)
- Fonts: Bagel Fat One and Figtree (SIL Open Font License)

Everything else (pictures, rooms, cloth, music, sounds, levels) is drawn or made in code here.
Not connected to any of the games that advertise like this.
