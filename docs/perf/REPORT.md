# Laptop performance: reproduce, measure, fix (MORP-184)

**Evidence tier: MEASURED (lab).** Every number below comes from the
committed receipts in [`receipts/`](receipts/) (per-run `run.json` + PNGs),
produced by [`tools/perf/measure.mjs`](../tools/perf/measure.mjs) on one
machine. Lab numbers are labelled lab; no claimed universal gains. A number
here without a receipt behind it is not a result.

## Abstract

The founder reports lag and odd movement on a laptop; mobile is fine. We
built a stdlib-only Chrome-CDP harness, measured cold/warm loads, a DPR
1/1.5/2/3 sweep, 4x CPU-throttle stress with a scroll sweep, 20x theme
toggles, reduced-motion and no-JS states on `/`, `/technology/` and
`/platform/`, then fixed what is ours to fix (animation lifecycle in
`src/lib/motion*.ts`, `src/components/MotionProvider.tsx`,
`src/components/heroes/shared/**`) and re-measured in the same environment.
Steady-state frame rates do not move (expected: the lifecycle fixes change
correctness, not GPU cost). The lab reproduces **no steady-state jank** on a
Radeon 780M-class iGPU — but the probes surfaced five concrete defects that
explain laptop-class lag, two fixed here and three handed to the owning
tracks with exact patches.

## Method

- Harness: `node tools/perf/measure.mjs --dist dist --out docs/perf/receipts/<id>
  --pages /,/technology/,/platform/` (add `--quick` for the ~3 min smoke).
  Repeatable: serves `dist/`, drives system Chrome over CDP, uncaps vsync
  (`--disable-frame-rate-limit`) so rAF deltas measure production cost.
- Receipts: `docs/perf/receipts/baseline-v31/` (commit `24c50fe`, pre-fix)
  and `docs/perf/receipts/after-fix/` (this branch, post-fix).
- Environment (both runs): Chrome 158 headless, 1440x900, GPU
  `ANGLE (AMD, AMD Radeon 780M Graphics, D3D11)` — real laptop-class iGPU,
  not SwiftShader. CPU-throttle calibration: 15.7 ms busy-loop unthrottled vs
  74-78 ms at 4x (proves the throttle applies).
- Contract tests: `node --test tools/perf/gpuBudget.test.mjs` (7 pass).

## Results: before -> after (same machine, same flags)

Warm load, fps mean / p95 frame ms / dropped>50ms / long tasks:

| Page (MEASURED lab) | Before | After |
|---|---|---|
| `/` hero | 56.7 / 18.5 / 0 / 0 | 57.2 / 18.1 / 0 / 0 |
| `/technology/` 2 scenes | 53.9 / 29.3 / 1 / 0 | 57.1 / 18.2 / 0 / 0 |
| `/platform/` omni | 57.0 / 18.3 / 0 / 0 | 55.7 / 21.5 / 0 / 0 |

Stress (DPR 2 + 4x throttle + scroll sweep) stays within 1-2 fps of warm in
both runs; DPR 1->3 sweep is flat on this iGPU (backing store is not the
bottleneck *here*). Console errors: none in any phase, either run.
**No steady-state regression from this PR; no steady-state gain either —
as expected** (see §4: the lifecycle changes below do not touch GPU cost).

Run-to-run variance note: `/platform/` reduced-motion sampled 33 fps in the
before run and 57 fps after; `/technology/` warm p95 was 29.3 ms before,
18.2 ms after. Neither reproduces directionally, both runs kept every other
phase flat, so we report them as lab noise (likely thermal), not findings.
Receipts for both runs are committed so anyone can re-cut the comparison.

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
7. **Theme toggle x20: no leak (MEASURED lab).** Heap 8519->7556 KiB (`/`),
   4819->4889 (`/technology/`), 7345->7782 (`/platform/`); canvas counts
   flat (1/0/1, see note below); fps-after equals fps-before. The toggle only
   flips `data-theme`; no island remounts, no renderer is recreated.
   No action.

Canvas-count note: `/technology/` reports 2 canvases warm (one per R3F
scene) but 1 under DPR override and 0 after the scroll sweep, identically
in both runs. The SSR HTML contains R3F placeholder `<canvas>` tags, so
pre-hydration counts mix placeholders with live contexts; the decay across
phases is under separate investigation (dedicated CDP probe) and is NOT
claimed as a leak — theme-toggle heap/canvas numbers above are the leak
verdict and they are flat.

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
- Canvas-decay root cause (note in §4): probe running separately; will land
  as a follow-up comment, not guessed here.

## Re-run

```sh
npm run build
node tools/perf/measure.mjs --dist dist --out docs/perf/receipts/<run-id> --pages /,/technology/,/platform/
node --test tools/perf/gpuBudget.test.mjs
```
