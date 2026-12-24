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
| Color by Number | Pictures and endless mandalas |
| Arrow Out | A page of tangled arrows |
| Pour | Sorting colored water into bottles |
| Shelf Sort | Matching three things on a shelf |
| Loose Buttons | The one with the screws, with buttons |
| Quilt Blocks | Filling rows and columns with pieces |

Levels are made as you go, so none of the games run out. Levels are generated so
that each one can be finished.

## Running it

It is plain HTML, CSS and JavaScript with no build step. Serve the folder with
anything, for example `npx serve`, and open it.

- `node --test tests/logic.test.mjs` checks that generated levels can be finished.
- `node tools/stamp.mjs` refreshes the offline file list. Run it before pushing.

## Credits

- Household objects: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT)
- 3D: [three.js](https://threejs.org) (MIT)
- Fonts: Bagel Fat One and Figtree (SIL Open Font License)

Everything else (pictures, rooms, sounds, levels) is drawn or made in code here.
Not connected to any of the games that advertise like this.
