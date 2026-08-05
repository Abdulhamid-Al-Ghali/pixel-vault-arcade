# Credits

## Author

**Abode** — concept, code, artwork, sound design and copy.
Every file in this repository was written by hand for this project.

---

## What is original here

- All game logic (`js/games/*.js`) and the shared engine (`js/core/*.js`).
- All markup and styling (`*.html`, `css/*.css`).
- All artwork: the card illustrations, the arcade cabinet on the home page, the
  icons and the in-game sprites are drawn with inline SVG or the Canvas API.
- All sound: generated live with the Web Audio API. There are no audio files.

## Third-party assets

**None.** This project has zero dependencies:

- no JavaScript framework or game engine,
- no CSS framework,
- no web fonts (the site uses the system UI and monospace font stacks),
- no images downloaded from anywhere,
- no analytics, no trackers, no external requests at runtime.

---

## Inspiration and trademarks

The games are original implementations inspired by classic arcade and mobile
concepts. They are homages, not ports: no source code, level data, artwork,
audio or trademarks from any other product were used.

| This game | Inspired by the genre popularised by |
|---|---|
| Neon Snake | Snake-style grid games |
| Desert Dash | Offline endless runners |
| Sky Drifter | Casual hot air balloon climbers |
| Maze Muncher | Maze-chase arcade games |
| Brick Breaker | Block-breaking arcade games |
| Flap Quest | One-button flappy games |
| Road Hopper | Road-and-river crossing games |
| Tic-Tac-Toe | The public-domain pen-and-paper game |
| 2048 | Sliding tile merge puzzles |

All trademarks and registered trademarks mentioned anywhere in this repository
are the property of their respective owners and are referenced for description
only. No affiliation or endorsement is implied.

---

## Techniques worth naming

- **Randomised depth-first maze carving with braiding** — used to build a new
  Maze Muncher level each round.
- **Minimax search with alpha-beta pruning** — the unbeatable Tic-Tac-Toe AI.
- **Sub-stepped collision detection** — keeps the Brick Breaker ball from
  tunnelling through bricks at high speed.
- **Device-pixel-ratio aware canvas scaling** — keeps every game sharp on
  retina and high-DPI screens.
