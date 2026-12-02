# Handoff: Mudlark

Mudlark is live on `main` at https://barcode162.github.io/iphone/ and Ripple Classic is at https://barcode162.github.io/iphone/classic/.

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
1. **Dug pits:** checked, they now read clearly as dark pits with finds peeking out. A possible polish: pebbles from the original bed still faintly show inside the pit.
2. **Tune feel:** dig rate (`DIG_RATE` / `0.03` in `main.js`), silt amount, and ripple busyness from the hands' pushes (`hands.js` `pushes()`).
3. **Tutorial:** done (tip narrowed so it clears the HUD). Step 4 to 5 happens on a combo.
4. **Game icon:** done (gold coin in a creek pit, made by `tests/browser/make-icon.html`).
5. **Test on a real iPhone:** performance (the render pass has SDF hands, so lower the `dpr` cap in `main.js` `resize()` if needed), and multi-touch.
6. **Shipped:** `mudlark-wip` is merged into `main`.

## Testing locally
- Logic tests: `npm test`.
- Browser: run `python3 -m http.server 8790` from the repo root, then open `http://localhost:8790/app/` (the game) or `http://localhost:8790/tests/browser/scene.html` and `/tests/browser/icons.html`.
- In the console, `window.mudlark` exposes `state`, `scene`, `ctl` and `spot`.
