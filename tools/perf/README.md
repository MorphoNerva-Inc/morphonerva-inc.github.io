# tools/perf — laptop-perf smoke harness

Stdlib-only Chrome CDP harness. No npm dependencies: uses the Node 21+
built-in `WebSocket`/`fetch` and a system Chrome over
`--remote-debugging-port`.

## Repeatable smoke check (under ~3 min)

```sh
npm run build && node tools/perf/stamp-build.mjs   # binds receipts to the full SHA (clean tree required)
node tools/perf/measure.mjs --dist dist --out .perf-receipts/<run-id> --quick
```

Full matrix (DPR 1/1.5/2/3 sweep, all pages): drop `--quick` and pass
`--pages /,/technology/,/platform/,/roadmap/,/research/`.

## What it records per page (all MEASURED lab numbers)

- cold/warm load: fps mean, p50/p95 frame time, dropped frames, long tasks,
  heap, canvas count, console errors
- DPR sweep + 4x CPU-throttle stress: same + GPU fence-sync probe
  (`readPixels` on the page's own context — tracks real GPU cost where rAF
  stays vsync-flat) and a scroll sweep under stress
- theme toggle x20: heap + canvas count before/after (context-leak proxy)
- reduced-motion (emulated pre-load): fps, canvas count, matchMedia state
- no-JS (scripts disabled): canvas/svg counts, h1, body chars, captions
- screenshots: light, dark, reduced-motion, no-JS
- lifecycle probes (`probes`): rAF/draw rates visible/hidden/offscreen, live WebGL
  canvases + contexts created/lost, resize x12, theme x20 with GPU-process
  memory, interaction latency at 1x/4x/6x, 3 s DevTools trace (gz for `--trace-pages`)
- `run.json`: per-run receipt (portable command, served `buildSha`, `harnessSha`,
  Chrome version, GPU class only, viewport). Receipts are written to the git-ignored `.perf-receipts/` and kept in the private evidence record, never committed here

## Reading the numbers

- Same machine, same build flags, before vs after. Nothing here is a
  universal claim; the REPORT labels lab numbers as lab.
- Headless uses the real GPU where available (`gpu` field proves which
  renderer rasterized); vsync is uncapped via `--disable-frame-rate-limit`
  so rAF deltas measure production cost, not idle.
