# Changelog

All notable changes to Pixel Vault Arcade are recorded here.
This project follows [Semantic Versioning](https://semver.org/).

---

## [1.0.0] — 2026-08-05

### Added

- **Nine complete games**, each on its own page with a HUD, pause state, local
  best score, how-to-play panel and touch controls:
  - Neon Snake — grid snake with input buffering and a rising tick speed.
  - Desert Dash — endless runner with jumping, ducking, birds and fast-fall.
  - Sky Drifter — hot air balloon climb with a fuel economy and wind gusts.
  - Maze Muncher — maze chase with four ghosts and a procedurally generated
    maze for every level.
  - Brick Breaker — paddle-angle physics, multi-hit bricks, endless levels.
  - Flap Quest — one-button pipe run.
  - Road Hopper — traffic lanes plus a log-riding river crossing.
  - Tic-Tac-Toe — easy / medium / hard, with a minimax AI on hard.
  - 2048 — sliding merge puzzle with a one-step undo.
- **Shared engine** (`js/core/engine.js`): render loop with delta-time clamping
  and tab-switch pausing, keyboard / swipe / D-pad input, DPR-aware canvas
  stage, WebAudio sound effects, local storage helpers, HUD and overlay APIs.
- **Site shell** (`js/core/shell.js`): single-file branding from
  `js/site-config.js`, global sound toggle, "surprise me" random game.
- **Home page** with hero, arcade cabinet artwork, nine game cards, feature
  strip and an about/copyright panel.
- **Progressive web app**: manifest, icons and a service worker that pre-caches
  every page and asset for full offline play.
- **Repository furniture**: proprietary `LICENSE`, `CREDITS.md`, `robots.txt`,
  `.nojekyll`, `.gitignore`, a styled `404.html`, a bug report template and a
  GitHub Actions workflow that deploys to GitHub Pages.

### Notes

- Zero dependencies: no framework, no build step, no CDN, no web fonts.
- Pages are classic scripts on purpose, so the arcade also runs when opened
  directly from the file system.

---

## Planned

- A global "arcade score" that totals every game's best score.
- Colour-blind friendly palette switch.
- Optional gamepad support.
