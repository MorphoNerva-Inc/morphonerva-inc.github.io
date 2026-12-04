# Laptop performance: reproduce, measure, fix (summary)

**Evidence tier: MEASURED (lab), qualitative.** Lab observations from one desktop machine in
headless Chromium, compared before and after on the same machine. They are not laptop display
results and are not universal claims. This public summary carries no individual runs or
per-configuration measurements; those, and the raw receipts (run JSON, screenshots, DevTools
traces), are kept in the company's private evidence record.

## Abstract

Visitors reported lag and odd movement on laptops; mobile was fine. We built a dependency-free
Chrome DevTools Protocol harness ([`tools/perf/`](../../tools/perf/README.md)) and measured the
v3.1 build against the v3.2 lifecycle changes page by page, with every run bound to the full SHA
of the build it served. On the lab machine neither build shows steady-state jank, so the lifecycle
changes are correctness fixes rather than a measured speed-up. The probes did surface concrete
defects that plausibly explain laptop-class lag on weaker GPUs; those are listed below.

## Method

- Harness: `node tools/perf/measure.mjs --dist <dist> --out .perf-receipts/<run-id> --pages <page>`
  (full mode: 6 s frame windows, device pixel ratio (DPR) 1 / 1.5 / 2 / 3, 4x and 6x CPU throttle).
- Each build is stamped by `node tools/perf/stamp-build.mjs`, which refuses a dirty tree; the
  harness aborts if the served build carries no full commit SHA.
- Environment: headless Chromium on a desktop machine, 1440 × 900 viewport, hardware-accelerated
  WebGL. Only the GPU class is recorded, never a hardware model string.
- Contract tests: `node --test tools/perf/gpuBudget.test.mjs`.

## Results (headline claims)

Each claim below is qualitative. Individual runs, per-configuration measurements and the numbers
behind these claims are kept in the company's private evidence record, together with the command,
build SHA and receipts for each run.

| Claim | Evidence label |
|---|---|
| On the lab machine, neither the v3.1 build nor the v3.2 lifecycle changes showed steady-state jank on Home, Technology or Platform, across the device-pixel-ratio and CPU-throttle sweep. The lifecycle changes are correctness fixes, not a measured speed-up. | MEASURED (lab) |
| Repeated theme toggles and window resizes created no new WebGL contexts and lost none, on either build. | MEASURED (lab) |
| Replacing the v3.1 Platform 3D scene with 2D figures reduced main-thread busy time on that page, in the three archived conditions only (v3.1 3D scene, static Fig. 1, playing Fig. 2; 4x CPU throttle, software WebGL, one session). | MEASURED (lab) |
| The laptop lag visitors reported was not reproduced on the lab machine. That does not show it is absent on other GPUs. | MEASURED (lab) |
| The six defects below plausibly explain laptop-class lag and odd movement on weaker GPUs. | HYPOTHESIS (not measured on a laptop) |

## Defects the lab did reproduce

1. **The home hero mounted full WebGL under `prefers-reduced-motion`.** Gate the scene on the
   reduced-motion state and show the static poster instead.
2. **Technology scenes paid a full mount on the first frame under reduced motion,** because their
   state initialised to "animate" before an effect corrected it. Initialise from `matchMedia`.
3. **The desktop hero tier was gated by DPR, not GPU,** so any wide fine-pointer screen got the
   heaviest post-processing. The shared `gpuBudget()` helper caps DPR and selects a lighter
   composer chain, and stops forcing the discrete GPU on dual-GPU laptops.
4. **Scroll reveals were measured before fonts and images settled,** consistent with "odd
   movement". Fixed: `ScrollTrigger.refresh()` on `load` and `document.fonts.ready`
   (`src/lib/motion.ts`).
5. **Focus tracking trusted stale observer ratios,** which could leave every island paused or the
   wrong one animating. Fixed: measure directly in `pick()` (`src/lib/motionFocus.ts`).
6. **An offscreen 2D loop never paused.** The shared `useVisibilityPause()` hook combines
   intersection, page visibility and reduced motion into one `active` flag for islands to adopt.

## Limitations

- Chromium exposes no per-page GPU memory counter; only the whole GPU-process working set is read.
- Headless frame pacing and hidden-tab throttling differ from a headed laptop window; CPU throttle
  does not slow the GPU or compositor.
- Firefox and WebKit were not run; one machine, one GPU class, no thermal-throttled run.

## Re-run

```sh
npm ci && npm run build && node tools/perf/stamp-build.mjs
node tools/perf/measure.mjs --dist dist --out .perf-receipts/<run-id> --pages /
node --test tools/perf/gpuBudget.test.mjs
```

`.perf-receipts/` is git-ignored. Keep receipts in the private evidence record, not in this repository.
