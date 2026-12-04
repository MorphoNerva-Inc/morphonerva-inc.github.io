# Laptop performance: reproduce, measure, fix (MORP-184)

**Evidence tier: MEASURED (lab).** Every number below comes from the
committed receipts in [`receipts/`](receipts/) (per-run `run.json`, PNGs, one gzipped DevTools trace per build),
produced by [`tools/perf/measure.mjs`](../tools/perf/measure.mjs) on one
machine. Lab numbers are labelled lab; no claimed universal gains. A number
here without a receipt behind it is not a result.

## Abstract

The founder reports lag and odd movement on a laptop; mobile is fine. We
built a stdlib-only Chrome-CDP harness and measured the v3.1 build
(`24c50fe`) against this branch's build on the same Chromium, the same
host and the same session, page by page, with each receipt bound to the
full SHA of the build that was served. On this host **neither build shows
steady-state jank, and the lifecycle changes in this PR do not move any
measured number** (frame time, long tasks, WebGL context count, JS heap,
GPU-process memory, interaction latency). The PR is therefore a
correctness change, not a measured speed-up. The probes did surface
concrete defects that can explain laptop-class lag on weaker hardware
(see "What the lab did reproduce").

## Method

- Harness: `node tools/perf/measure.mjs --dist <dist> --out <dir> --pages <page>`
  (no `--quick`: 6 s fps windows, DPR 1/1.5/2/3, 4x and 6x CPU tiers). The
  build is stamped by `node tools/perf/stamp-build.mjs` (refuses a dirty
  tree) and the harness reads `/build-info.json` **from the served origin**;
  it aborts if the served build has no full 40-char SHA.
- Builds (clean checkouts, `npm ci` + `npm run build`):
  baseline `24c50fef28a6348d19bdb5b46cd52f4d3bbed184` (v3.1, `main`) and
  fixed `3ebf1c408f55e667a3587049cd002c9c1dbb8f2c` (this branch, PR code
  `c7d6145` + harness commits; `src/` is identical to `c7d6145`). Every
  `run.json` records `buildSha` and `harnessSha` (both runs used harness
  `3ebf1c4`).
- Receipts: `docs/perf/receipts/<baseline-v31|after-fix>/<root|technology|platform>/run.json`,
  plus `root-r2` (repeat of `/`, both builds). `command` is portable (no
  absolute paths, no browser path). Note: the first harness build redacted
  the URL value of `--pages` to `<pages>`; the `command` field was corrected
  afterwards and `commandNote` says so. No measurement field was edited.
- Environment (all runs): Chrome 158 headless on Windows, 1440x900,
  hardware-accelerated ANGLE/Direct3D11 (not a software rasterizer; model
  strings are intentionally not recorded). Throttle calibration: ~8 ms
  busy-loop unthrottled vs ~34 ms at 4x vs ~54 ms at 6x (the throttle
  applies; 6x is not a clean 6x because of timer/JIT effects).
- Contract tests: `node --test tools/perf/gpuBudget.test.mjs`.

## Results: before -> after (MEASURED lab, same Chromium, same host)

Full table: [`receipts/SUMMARY-table.md`](receipts/SUMMARY-table.md);
repeat of `/`: [`receipts/SUMMARY-root-repeat.md`](receipts/SUMMARY-root-repeat.md).

| page | metric | baseline v3.1 | fixed |
|---|---|---|---|
| / | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| / | warm fps / p95 ms | 57.4 / 18 | 57.4 / 18 |
| / | DPR2 4x fps / p95 ms | 57.3 / 18.2 | 57.4 / 18.2 |
| / | DPR2 6x fps / p95 ms | 57.4 / 18.2 | 57.4 / 18.1 |
| / | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| / | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.1 / 0 / 61.3 / 61.2 | 61.6 / 0 / 61.6 / 61.3 |
| / | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| / | theme x20 | ctx created 2->2, live 1->1, lost 0, heap KiB 8145->8155, GPU proc MiB 106.9->107.4 | ctx created 2->2, live 1->1, lost 0, heap KiB 8122->8132, GPU proc MiB 107->107.5 |
| / | resize x12 | live 1->1, heap KiB 8347->8147, GPU proc MiB 106.8->107.5 | live 1->1, heap KiB 8323->8123, GPU proc MiB 106.9->107.6 |
| / | interaction p98 ms @1x/4x/6x | 16 / 24 / 32 | 24 / 40 / 48 |
| / | trace 3 s @4x | 1911 tasks, 157.6 ms, max 2.3 ms, 5 GPU tasks, gz trace | 1860 tasks, 318.4 ms, max 41.2 ms, 5 GPU tasks, gz trace |
| /technology/ | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| /technology/ | warm fps / p95 ms | 57.3 / 18.1 | 57.3 / 18.1 |
| /technology/ | DPR2 4x fps / p95 ms | 57.1 / 18.3 | 57.3 / 18.2 |
| /technology/ | DPR2 6x fps / p95 ms | 57.2 / 18.3 | 57.3 / 18.2 |
| /technology/ | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| /technology/ | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.6 / 0 / 61.3 / 61.4 | 61.4 / 0 / 61.4 / 61.5 |
| /technology/ | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| /technology/ | theme x20 | ctx created 1->1, live 0->0, lost 0, heap KiB 4527->4542, GPU proc MiB 94->94.4 | ctx created 1->1, live 0->0, lost 0, heap KiB 4505->4520, GPU proc MiB 94.6->95.1 |
| /technology/ | resize x12 | live 0->0, heap KiB 5059->4528, GPU proc MiB 92.9->94.7 | live 0->0, heap KiB 5023->4506, GPU proc MiB 93.9->95.4 |
| /technology/ | interaction p98 ms @1x/4x/6x | 24 / 24 / 24 | 24 / 24 / 24 |
| /technology/ | trace 3 s @4x | 1680 tasks, 139.4 ms, max 3.5 ms, 5 GPU tasks | 1759 tasks, 153.6 ms, max 3.9 ms, 5 GPU tasks |
| /platform/ | build sha | 24c50fef28a6 | 3ebf1c408f55 |
| /platform/ | warm fps / p95 ms | 57.3 / 18.1 | 57.4 / 18 |
| /platform/ | DPR2 4x fps / p95 ms | 57.3 / 18.2 | 57.3 / 18.1 |
| /platform/ | DPR2 6x fps / p95 ms | 57.4 / 18.2 | 57.2 / 18.2 |
| /platform/ | long tasks 4x (n / ms) | 0 / 0 | 0 / 0 |
| /platform/ | rAF/s visible | hidden(real) | hidden(emul) | offscreen | 61.1 / 0 / 61.5 / 61.6 | 61.6 / 0 / 61.5 / 61.1 |
| /platform/ | draws/s visible | offscreen | 0 / 0 | 0 / 0 |
| /platform/ | theme x20 | ctx created 2->2, live 1->1, lost 0, heap KiB 8137->8147, GPU proc MiB 133.6->134.1 | ctx created 2->2, live 1->1, lost 0, heap KiB 8070->8080, GPU proc MiB 102.6->102.1 |
| /platform/ | resize x12 | live 1->1, heap KiB 8898->8138, GPU proc MiB 134.1->134.6 | live 1->1, heap KiB 8439->8071, GPU proc MiB 102.5->103 |
| /platform/ | interaction p98 ms @1x/4x/6x | 24 / 24 / 24 | 24 / 24 / 24 |
| /platform/ | trace 3 s @4x | 1706 tasks, 127.3 ms, max 3.3 ms, 5 GPU tasks | 1660 tasks, 212.5 ms, max 4.5 ms, 0 GPU tasks |

Reading it:

- **Frame time:** 57 fps / p95 about 18 ms in every tier (warm, DPR 1-3,
  4x, 6x) for both builds. The host is vsync-bound at this scene cost, so a
  hero that is slow on a founder's laptop is not reproduced here. The GPU
  fence probe (`readPixels`) stays 0.3-0.5 ms across DPR 1-3. Not
  reproducible here does not mean absent on a different GPU.
- **Render loops:** WebGL draw calls were 0 per second in steady state in
  both builds (draws happen only during scene intro/transitions); rAF
  callbacks run at about 61 per second from other tickers on every page,
  visible or offscreen, in both builds. A really hidden tab drops rAF to 0
  in both builds (browser behaviour, not our code).
- **WebGL contexts / leaks:** theme toggle x20 and 12 resizes create no new
  contexts, lose none, leave live WebGL canvases flat, and JS heap changes
  by +10 to +20 KiB after GC (noise). GPU-process working set moves by under
  1 MiB in both builds. `/platform/` baseline GPU process sat at ~134 MiB vs
  ~102 MiB fixed in the same run order; the delta is present before any
  interaction in that run (not a theme/resize effect) and was not
  reproduced on `/` or `/technology/`. Treat it as an unexplained
  single-run difference, not a gain.
- **Interaction latency (theme toggle, 20 real clicks per tier):** p98
  16-48 ms; `/` p98 at 1x/4x/6x was 16/24/32 (baseline) vs 24/40/48 (fixed)
  in the first run, but 24/24/40 vs 24/24/40 in the repeat. Event Timing
  has 8 ms granularity; the first-run gap is run-to-run noise, not a
  regression.
- **Trace (3 s, DPR 2, 4x):** one 41 ms main-thread task appeared in the
  first fixed `/` trace and not in its repeat (max 5.6 ms vs 4.4 ms).
  Single-sample; not reproduced, not claimed.
- **Console errors:** none in any phase of any run.

## Browser limitations (what could not be measured)

- **GPU memory:** Chromium exposes no per-page GPU memory counter over CDP.
  We report the whole GPU-process working set read from the OS (includes
  all tabs/compositing) and a derived canvas backing-store size
  (width x height x 4 per live WebGL canvas). Neither is a per-context VRAM
  figure.
- **Hidden tab:** in this headless build, activating another target does
  flip `document.visibilityState` to `hidden`, but compositor throttling
  differs from a headed, occluded laptop window. The `hiddenEmulated` rows
  override visibility in-page and measure only the page's own pause logic.
- **Frame pacing:** headless with uncapped vsync; absolute fps is not a
  laptop display number. 4x/6x throttling is CPU-only; it does not slow the
  GPU or the compositor.
- **Firefox/WebKit:** not run (CDP harness is Chromium-only).
- **Hardware:** one host, one GPU class; no thermal-throttled run.

## What the lab did reproduce (defects, with ownership)

1. **Hero mounts full WebGL under prefers-reduced-motion (FIX: hero track).**
   Reduced-motion probe (`matchMediaReduce: True`): home still mounts
   1 canvas and animates at 57 fps; `_-reduced-motion.png` is pixel-identical
   to the animated frame. Cause: `HeroWavefront.tsx` computes
   `showScene = mounted && gl` and never consults `reduced`
   (unlike `NeuronSpikeScene`/`EventCameraScene`, which correctly render
   `CameraPoster`/static when reduced). Suggested patch: gate `showScene`
   on `!reduced`, i.e. reuse the existing `PosterPlate`.
2. **Reduced-motion still pays the full scene mount on `/technology/`
   (FIX: technology track, same one-line pattern).** rm probe counts
   2 canvases with `matchMediaReduce: True`. The scenes gate correctly on
   *state* but initialise `reduced=false`/`webgl=true`, so the first frame
   mounts Canvas before the effect corrects it. Suggested patch: initialise
   from `matchMedia` lazily (`useState(() => matchMedia(...).matches)`).
3. **Desktop hero tier is DPR-gated, not GPU-gated (FIX: hero track).**
   `WavefrontDieScene` serves DPR up to 1.75 + MSAA4 + DepthOfField to any
   wide fine-pointer viewport — i.e. exactly the founder's laptop.
   This PR ships the shared helper so the fix is a 3-line adoption:
   `gpuBudget({lite, dpr})` caps DPR at 1.5/1.25 and `heavyPost: false`
   selects the lite composer chain; `canvasGlAttribs()` also drops
   `powerPreference: 'high-performance'`, which forces the discrete GPU on
   dual-GPU laptops. Adopters: hero (MORP-183), technology scenes,
   omni (MORP-181).
4. **Reveal triggers measured before fonts/images settle (FIXED HERE).**
   `startMotionSystem` measured `ScrollTrigger` positions at init; late
   webfont/image layout shifts moved content under stale triggers —
   consistent with "odd movement" (reveals firing late/jumping).
   Fix: `ScrollTrigger.refresh()` on `load` + `document.fonts.ready`
   (`src/lib/motion.ts`), removed on cleanup.
5. **Focus tracking trusted stale observer ratios (FIXED HERE).**
   `motionFocus.pick()` skipped islands with `ratio <= 0` from the last
   observer delivery, so a hidden-tab return or fast fling could leave every
   island paused (or the wrong one animating) until the next delivery.
   Fix: measure `getBoundingClientRect` directly in `pick()`
   (`src/lib/motionFocus.ts`); resize/visibility handlers rAF-throttled via
   `pickSoon()`; added `motionFocusStats()` for CI assertions.
6. **Offscreen 2D loop never pauses (FIX: whoever owns the island).**
   New shared `useVisibilityPause()` (`src/components/heroes/shared/`)
   combines IO + `visibilitychange` + reduced-motion into one `active`
   boolean. `LivingSiliconHero` (currently unused) has no offscreen pause at
   all and should adopt it; `HeroWavefront` re-implements the same trio
   inline and can collapse onto it.
7. **Theme toggle x20 / resize x12: no leak (MEASURED lab, both builds).**
   Contexts created 2->2 (`/`, `/platform/`) and 1->1 (`/technology/`),
   none lost, live WebGL canvases flat, heap after GC +10-20 KiB. The toggle
   only flips `data-theme`; no island remounts and no renderer is recreated.
   No action. (Earlier receipts' heap numbers were taken without GC and are
   superseded.)
8. **Fix coverage gap.** `useVisibilityPause` and `gpuBudget` are added
   but not adopted by any island in this PR (`git grep` finds no callers),
   so the measurements above cannot show their effect. Adoption is owned by
   the hero/technology/omni tracks.

Canvas-count note: `/technology/` reports 2 canvases warm but 0 live WebGL
canvases at probe time (1 context created). SSR HTML contains R3F
placeholder `<canvas>` tags, so DOM canvas counts mix placeholders with live
contexts; use the instrumented `liveWebglCanvases` / `created` / `lost`
counters in `probes` instead.

## No-JS / reduced-motion check (MEASURED lab)

- no-JS (`Emulation.setScriptExecutionDisabled`): 0 canvases on `/` and
  `/platform/`; home keeps h1, 3620 body chars, 4 figure captions and the
  SVG poster plate (`_-nojs.png` — the hero still reads as a figure).
  `/technology/` SSR contains 2 placeholder `<canvas>` tags with no poster
  fallback visible above the fold — acceptable (islands hydrate on scroll),
  flagged to the technology track as a polish item, not a blocker.
- reduced-motion: content complete everywhere; motion-specific finding is
  defect 1/2 above (canvas still mounts), tracked as a handoff, not fixed
  here for file-ownership reasons.

## Held back

- Scene-file edits (DPR caps, `showScene` gating, Omni scroll-listener
  throttle, `powerPreference`) — owned by MORP-181/182/183; exact patches
  in §4 items 1-3, 6, plus PR notes. No file outside
  `docs/perf/**`, `tools/perf/**`, `src/lib/motion*.ts`,
  `src/components/heroes/shared/**` is touched by this PR.
- Firefox/WebKit passes: harness is Chromium-only today (CDP); the DPR and
  lifecycle logic is engine-agnostic, but the receipts are not claimed
  cross-browser.

## Re-run

```sh
npm ci && npm run build && node tools/perf/stamp-build.mjs
node tools/perf/measure.mjs --dist dist --out docs/perf/receipts/<run-id> --pages /
node --test tools/perf/gpuBudget.test.mjs
```
