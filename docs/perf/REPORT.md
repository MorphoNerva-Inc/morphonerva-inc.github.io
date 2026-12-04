# Laptop performance: reproduce, measure, fix (summary)

**Evidence tier: MEASURED (lab).** Lab numbers from one desktop machine in headless Chromium,
compared before and after on the same machine. They are not laptop display numbers and are not
universal claims. The raw per-run receipts (run JSON, screenshots, DevTools traces) are kept in
the company's private evidence record, not in this public repository.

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

## Results (MEASURED, lab)

| Page | Metric | v3.1 | v3.2 lifecycle fixes |
|---|---|---|---|
| `/` | Warm fps / p95 frame time | 57.4 / 18 ms | 57.4 / 18 ms |
| `/` | DPR 2, 6x CPU throttle: fps / p95 | 57.4 / 18.2 ms | 57.4 / 18.1 ms |
| `/technology/` | Warm fps / p95 frame time | 57.3 / 18.1 ms | 57.3 / 18.1 ms |
| `/platform/` | Warm fps / p95 frame time | 57.3 / 18.1 ms | 57.4 / 18 ms |
| All three | Long tasks at 4x throttle | 0 | 0 |
| All three | WebGL contexts lost after 20 theme toggles and 12 resizes | 0 | 0 |

How to read it:

- **Frame time** stays near 57 fps / 18 ms p95 at every DPR and throttle tier for both builds. The
  lab machine is vsync-bound at this scene cost, so the laptop lag is not reproduced here. Not
  reproducible on one machine does not mean absent on a different GPU.
- **Leaks:** theme toggles and resizes create no new WebGL contexts and lose none; JS heap after
  garbage collection moves by noise only.
- **Platform page:** replacing the v3.1 3D scene with 2D figures cut main-thread busy time in a
  5 s window from about 25 % to about 7 % (static figure) and 13 % (animated figure), median of
  three runs at 4x CPU throttle with software WebGL (Playwright harness in `src/components/platform/perf/`). MEASURED (lab); the "before" value varied between 14 % and 25 %
  across sessions.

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
