# Handoff: Mudlark (work in progress)

The branch `mudlark-wip` holds the game. `main` is live and still forwards the main address to Ripple Classic.

## Done (all on this branch)
- **Ripple Classic is preserved** at `app/classic/` and is live at https://barcode162.github.io/iphone/classic/ (already on `main`).
- **Reusable water module:** `app/water/water.js`, documented in `app/water/README.md`. Real-dispersion FFT waves, any flow direction, eddies, pushes in metres, and foam and silt tracers.
- **Game content and rules:**
  - `app/game/items.js`: 100 items (40/25/17/9/4/4/1 event), with colours, made-up brands and uses
  - `loot.js`: odds and luck
  - `economy.js`: gloves, bags, selling
  - `save.js`: versioned localStorage save
- **Tests:** `npm test` runs 17 tests, all passing (catalogue, odds, economy, save, hands).
- **Scene:** `app/game/scene.js` draws the landscape creek bed per spot, dug pits, uncovered finds, signed-distance-field hands and arms, silt, caustics and sparkles.
- **Gameplay modules:**
  - `hands.js`: two-thumb relative control, arm reach, scrape/sweep/fan/reach/twin techniques, rhythm combo
  - `spot.js`: finds, digging, exposure, sparkles
  - `main.js`: the game loop, feel cue, grab by holding still, items with uses, move upstream, tutorial, autosave
- **Interface, icons and sound:** `ui.js` (HUD, reveal card, bag, book, shop, stats/settings), `icons.js` (procedural icons for all 100 items), `audio.js` (synthesized sound).
- **Shell:** `app/index.html` is the game, with manifest name Mudlark, landscape. The deploy workflow stamps imports with the commit ID.

## Verified in headless Chromium (844x390)
The game boots without errors. Steering a hand onto a find gives the feel cue; digging uncovers it; holding still picks it up and shows the reveal card. Silt plumes drift downstream.

## Next steps
1. **Make dug pits read clearly on screen.** I had just darkened the pit layers in `scene.js` `underAt()` and hadn't checked the result yet. Run `tests/browser/scene.html`, or the play test approach in the history.
2. **Tune feel:** dig rate (`DIG_RATE` / `0.03` in `main.js`), silt amount, and ripple busyness from the hands' pushes (`hands.js` `pushes()`).
3. **Tutorial:** the tip box overlaps the top-left HUD pills, so narrow it or move it down. Step 4 → 5 happens on a combo.
4. **Game icon:** a new icon for Mudlark (the current one is the old Ripple icon).
5. **Test on a real iPhone:** performance (the render pass has SDF hands, so lower the `dpr` cap in `main.js` `resize()` if needed), and multi-touch.
6. **Ship:** merge `mudlark-wip` into `main` to make the game live at the main address. Ripple Classic stays at `/classic/`.

## Testing locally
- Logic tests: `npm test`.
- Browser: run `python3 -m http.server 8790` from the repo root, then open `http://localhost:8790/app/` (the game) or `http://localhost:8790/tests/browser/scene.html` and `/tests/browser/icons.html`.
- In the console, `window.mudlark` exposes `state`, `scene`, `ctl` and `spot`.
