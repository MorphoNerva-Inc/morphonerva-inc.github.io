# Neuron figure framing checks (`/technology/`)

Checks that the 3D neuron on `/technology/` stays inside the overlay-free area of its stage
(below the membrane meter, above the control row(s), with horizontal padding) on narrow
and wide viewports, in both normal and reduced-motion modes.

All numbers produced by these scripts carry evidence label `MEASURED (lab)`. Following
`tools/perf/README.md`, raw receipts and run logs are written under git-ignored
`.perf-receipts/` and kept in the private evidence record, not committed to this public site repo.

## Prerequisites

- Repo dependencies installed (`npm ci`). No extra npm packages are needed; both scripts
  are standard Node (Node 22+ recommended for the global `WebSocket` client in `measure.mjs`)
  and use the repo's existing `vite` and `three`.
- For browser measurements: a built `dist/` and a local Chrome/Chromium binary (found via
  `CHROME_PATH`, `--chrome`, or standard install locations). Browser runs use headless Chrome
  with SwiftShader WebGL and `deviceScaleFactor: 1` so results are reproducible without a GPU.

## 1. Geometry check (fast, deterministic)

```bash
node tools/neuron-framing/verify-geometry.mjs
```

Loads `src/components/scenes/neuronFraming.ts` and `neuronSim.ts` through Vite SSR, builds an
independent dense vertex model of the scene meshes, simulates 900 membrane/pulse steps, and
projects every mesh vertex across 302 states (300 simulated samples plus two extreme states)
at 14 stage sizes from `200x400` to `1200x440`. It compares the pre-change camera
(`[0.7, 1.5, 5.4]`, `lookAt(0,0,0)`, `fov: 42`) with `neuronFraming(w, h)` and writes
`.perf-receipts/neuron-framing/geometry-<head>.json`. Exits `0` only if every size satisfies
the solver safe-rectangle bounds; otherwise exits `1`.

## 2. Browser measurement (pixels, DOM overlays, controls)

Build and stamp the tree first (stamping records the commit SHA in `dist/build-info.json`
and requires a clean tracked working tree):

```bash
npm run build
node tools/perf/stamp-build.mjs
```

Then run on a built directory (for example, label `after` for the PR head and `base` for a
baseline checkout's `dist`):

```bash
node tools/neuron-framing/measure.mjs --label after --dist dist
node tools/neuron-framing/measure.mjs --label base --dist path/to/base/dist --out .perf-receipts/neuron-framing/browser-base
```

What each run measures (6 viewport sizes x 2 `prefers-reduced-motion` settings = 12 runs):

- Scrolls `.neuron-island .island-stage` into view, waits for hydration and a visible WebGL canvas.
- Saves `<label>-<slug>-<motion>-scene.png` of the island.
- Pauses if running, records `.island-stage`, `.island-meter`, and `.island-controls` rectangles.
- Saves stage screenshots from one fixed page-coordinate clip (with scrollbars hidden via
  `--hide-scrollbars` and `captureBeyondViewport: true`) with overlays hidden (`*-ink.png`) and
  with the canvas also hidden (`*-bg.png`), then computes background-subtracted ink pixels
  (RGB delta `> 24`), left/right/top/bottom margins, and clearances above the meter and below
  the top of the controls.
  - `clipped`: ink empty, left/right margin `< 2px`, meter/control clearance `< 4px`, or ink
    touching the 3px outer left/right edge bands.
  - `safeClearOk`: non-empty ink, left/right margins `>= 8px` and meter/control clearances `>= 8px`.
- Exercises Pause/Play and `Inject input` enable/disable (`funcOk`) and collects uncaught page errors.

Outputs under `--out` (default `.perf-receipts/neuron-framing/browser-<label>`):

- `<label>-results.json` (evidence label, commit/build info, harness blob SHA, portable command,
  Chrome product version, per-run metrics, and summary booleans)
- `<label>-run.log` and PNG screenshots (`-scene.png`, `-ink.png`, `-bg.png`)

Add `--expect-clean` to exit non-zero unless every run is unclipped, `safeClearOk`, functional,
WebGL2-backed, and free of uncaught page errors.
A threshold of `24` RGB delta can miss very dark edge pixels on a dark background, so report
exact-projection crops from `verify-geometry.mjs` alongside pixel margins.
