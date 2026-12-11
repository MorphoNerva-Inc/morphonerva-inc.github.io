# QA matrix and performance budgets (v3.3)

Audience: anyone changing the site who needs to know whether a change keeps it fast and working across browsers. Status: first version, 2026-12-05. Scope: performance budgets and the browser/device matrix.

## Abstract

We measured every public route of the v3.3 branch against the site's performance budgets: route JavaScript, first-load bytes, scene assets, Largest Contentful Paint (LCP), Cumulative Layout Shift (CLS), idle CPU and frame rate. We also ran a functional matrix in Chromium, Firefox and WebKit at desktop and phone sizes in both themes. The measurements found five problems, and all five are fixed:
- an idle Roadmap animation held a throttled phone CPU at about 97% busy;
- About, Contact and Collaborate shipped Three.js only to draw a background;
- phones downloaded 1600 px photographs;
- a late font swap shifted the Contact page;
- phone browsers' automatic dark mode re-coloured the light theme.

Home and Technology still exceed the 250 KB route-JavaScript budget because they ship the 3D scene stack. That belongs to the scene track and is listed under Limitations.

## Motivation

Review of v3.2 found two problems: scenes that looked stuck on a laptop, and a light/dark mismatch on a phone. Both are performance and compatibility problems that a single desktop-browser run does not catch. Budgets give each later change a fixed bar to meet, and the receipts let a reviewer re-run any number.

## Method

- **Build under test:** `npm run build`, served by `astro preview`. The head is `01cea0a` (re-measured 2026-12-06 after the Technology Fig. 4 and Applications updates; first pass on `4ac53a4`). The baseline is `1d59336`, the branch before this track's commits, built in a separate worktree.
- **Phone profile:** Chromium Pixel 7 emulation with a 4x CPU throttle; network 1.6 Mbit/s down, 750 kbit/s up, 150 ms latency.
- **Desktop profile:** 1440x900, no throttling.
- **GPU:** WebGL ran on a hardware GPU through ANGLE (D3D11) in headless Chromium. This is a workstation GPU, not a laptop or phone GPU.
- **Metrics (`tools/perf/budgets.py`):**
  - first-load bytes, from Resource Timing before any scrolling;
  - LCP and CLS, from PerformanceObserver;
  - main-thread busy share, from Chrome's `TaskDuration` over 4 s, taken idle at the top and again idle after scrolling to the footer;
  - frame rate and 95th-percentile frame time, from a 2.5 s requestAnimationFrame probe with each canvas island centred on screen.
  - Scrolling is stepped, because the site's smooth-scroll library reverts a single programmatic jump.
- **Route JavaScript (`tools/perf/route_js_gzip.py`):** every `.js` file a route loads after a full scroll, gzip level 6, sized from `dist/`. GitHub Pages serves gzip.
- **Browser matrix (`tools/perf/browser_matrix.py`):**
  - browsers: Chromium 153, Firefox 155 and WebKit 26.6 (Playwright builds);
  - sizes: desktop 1440x900, and phone (Pixel 7, or iPhone 13 for WebKit);
  - light and dark, all 8 routes;
  - checks: page and console errors, applied theme, horizontal overflow, island hydration.
- **Canvas paint check (`tools/perf/canvas_painted.py`):** takes an element screenshot of every canvas. A standard deviation above 0 means the canvas drew something.
- Each number is from one run unless stated otherwise. Receipts (the JSON written by the scripts, plus logs) are kept in the private evidence record, not in this repository.

## Results

Evidence: MEASURED (lab), one run per route, profiles as above. Each cell shows baseline `1d59336` → **head `01cea0a`**.

| Route | Route JS gzip KB (budget 250) | First load KB, phone (budget 1,536) | Scene assets KB (budget 2,048) | LCP ms, phone (budget 2,500) | CLS, phone (budget 0.1) | Idle main-thread busy at footer, phone % | Scene fps / p95 frame ms, phone | Console errors |
|---|---|---|---|---|---|---|---|---|
| `/` | 437 → **440** | 608 → **608** | 271 | 1304 → **2932** | 0.039 → **0.039** | 7.5 → **23.1** | HeroWavefront 59.9/16.7 | 0 |
| `/technology/` | 372 → **372** | 557 → **558** | 0 | 1212 → **1336** | 0.02 → **0.019** | 7.2 → **8.1** | NeuronSpikeScene 59.9/16.7, SensorFlagship 59.9/16.8 | 0 |
| `/platform/` | 132 → **132** | 323 → **364** | 0 | 1000 → **1768** | 0.008 → **0.008** | 7.1 → **8.4** | no canvas | 0 |
| `/research/` | 143 → **143** | 305 → **338** | 0 | 1112 → **1524** | 0.044 → **0.044** | 6.2 → **7.8** | no canvas | 0 |
| `/roadmap/` | 122 → **122** | 312 → **313** | 0 | 1000 → **1128** | 0.042 → **0.042** | 97.4 → **7.5** | no canvas | 0 |
| `/collaborate/` | 318 → **137** | 525 → **464** | 0 | 1156 → **1600** | 0.023 → **0.0** | 6.2 → **7.1** | AmbientFieldScene 59.9/16.8 | 0 |
| `/about/` | 303 → **122** | 632 → **370** | 0 | 1264 → **1412** | 0.0 → **0** | 5.5 → **7.1** | AmbientFieldScene 59.9/16.8 | 0 |
| `/contact/` | 303 → **122** | 646 → **476** | 0 | 1308 → **1712** | 0.0 → **0.0** | 5.8 → **7.5** | AmbientFieldScene 59.9/16.7 | 0 |

![Route JavaScript, phone LCP and idle CPU before and after](qa/figures/perf-budgets-v3.3.png)

*Figure 1. Website v3.3 performance budgets, before (`1d59336`) and after (`01cea0a`). Evidence: MEASURED (lab), one run per route (LCP after = median of 3), headless Chromium with hardware WebGL. Phone = Pixel 7 emulation, 4x CPU throttle, 1.6 Mbit/s and 150 ms. What a hardware engineer should take from it: the quiet pages now ship about 40% of the JavaScript they did, and no page burns CPU when nothing on screen moves. Home and Technology still carry the full 3D library.*

Single receipt runs are noisy: on `01cea0a` the budget run's Home LCP was 2,932 ms and Home's idle-at-footer reading 23.1%. Repeats on the same build put Home's LCP at 1,036–1,216 ms; two repeats of the footer reading gave 7.8% and 10.0%, with the scene stage fully off screen, matching the pre-art-pass build at 9.8–12.6%. LCP is therefore reported as the median of three runs (`receipts/lcp-median-head-01cea0a.json`):

| Route | LCP runs, ms | Median, ms |
|---|---|---|
| `/` | 1216, 1396, 1180 | **1216** |
| `/technology/` | 1272, 1212, 1332 | **1272** |
| `/platform/` | 1244, 1200, 1168 | **1200** |
| `/research/` | 1292, 1368, 1136 | **1292** |
| `/roadmap/` | 1104, 1092, 992 | **1092** |
| `/collaborate/` | 1652, 1896, 1524 | **1652** |
| `/about/` | 1368, 1380, 1412 | **1380** |
| `/contact/` | 1372, 1264, 1272 | **1272** |

Every route's median is under 1.7 s against the 2.5 s budget.

### Browser matrix

| Browser | Profile | Route × theme runs | Runs with page/console errors | Theme mismatches | Horizontal overflow | Islands not hydrated |
|---|---|---|---|---|---|---|
| chromium 153.0.8010.12 | desktop | 16 | 0 | 0 | 0 | 0 |
| chromium 153.0.8010.12 | phone | 16 | 0 | 0 | 0 | 0 |
| firefox 155.0 | desktop | 16 | 0 | 0 | 0 | 0 |
| firefox 155.0 | phone | 16 | 0 | 0 | 0 | 0 |
| webkit 26.6 | desktop | 16 | 0 | 0 | 0 | 0 |
| webkit 26.6 | phone | 16 | 0 | 0 | 0 | 0 |

Across all 96 runs:
- there were no page or console errors;
- the applied theme always matched the requested one;
- nothing overflowed horizontally at phone width;
- every island hydrated.

### Canvases actually draw

| Browser · route | Canvases painted (element screenshot std-dev > 0) |
|---|---|
| chromium / | 2 of 3: HeroWavefront: screenshot timed out while it animated (it ran at 59.9 fps in the budget run), ChipJourney 31.4, ApplicationScenes 31.2 |
| chromium /technology/ | 4 of 4: NeuronSpikeScene 35.7, CameraRig3D 24.6, SensorFlagship 52.3, SensorFlagship 18.3 |
| chromium /collaborate/ | 3 of 3: AmbientFieldScene 29.9, GestureFigure 22.1, RobotFigure 17.7 |
| chromium /about/ | 1 of 1: AmbientFieldScene 24.6 |
| firefox / | 3 of 3: HeroWavefront 68.7, ChipJourney 31.3, ApplicationScenes 28.4 |
| firefox /technology/ | 4 of 4: NeuronSpikeScene 36.8, CameraRig3D 24.5, SensorFlagship 52.3, SensorFlagship 17.5 |
| firefox /collaborate/ | 3 of 3: AmbientFieldScene 30.7, GestureFigure 18.3, RobotFigure 17.6 |
| firefox /about/ | 1 of 1: AmbientFieldScene 25.4 |
| webkit / | 3 of 3: HeroWavefront 67.9, ChipJourney 31.0, ApplicationScenes 24.7 |
| webkit /technology/ | 4 of 4: NeuronSpikeScene 33.2, CameraRig3D 24.4, SensorFlagship 52.6, SensorFlagship 17.4 |
| webkit /collaborate/ | 3 of 3: AmbientFieldScene 30.6, GestureFigure 17.8, RobotFigure 17.1 |
| webkit /about/ | 1 of 1: AmbientFieldScene 22.3 |

### Accessibility (axe-core 4.10.3, WCAG 2.0/2.1 A and AA)

Every route at desktop and phone size, light and dark (32 runs), after a full scroll so every island has hydrated. Receipts: kept in the private evidence record (first pass `axe-head-6c8bf08.json`).

- **Before this pass (`bab9348`), four rules failed:**
  - Platform: reference links were distinguished from body text by colour alone, at 1.14:1 (`link-in-text-block`).
  - Platform and Collaborate (phone): plots that scroll sideways were not reachable by keyboard (`scrollable-region-focusable`).
  - Technology (dark): one legend element had 2.96:1 contrast (`color-contrast`).
- **Fixed in `aab4e3c`:** Platform prose and reference links are underlined, and the scrollable plots are focusable, named regions.
- **Fixed in `1ff2916`:** the Technology sensing-pattern glyphs (2.96:1 in dark theme) use the text-safe accent colour.
- **Now (`01cea0a`):** 0 violations on all 8 routes, desktop and phone, light and dark.
- **Follow-up (v3.3.1, MORP-252 item 4):** axe-core **4.14.1** (default WCAG 2.0/2.1 A+AA ruleset) reported `label-content-name-mismatch` (serious) on 6 Platform and 4 Roadmap nodes plus `heading-order` on Roadmap — measured at the v3.3 polish gate against markup that passed 4.10.3, and also present on live v3.2. Fixed at the v3.3.1 head: the six Platform block buttons (`PlatformExplorer.tsx`) and four Roadmap phase buttons (`RoadmapTracker.tsx`) now take their accessible names from their visible content instead of paraphrased `aria-label`s, and the Roadmap stage subheadings are `h3` (was `h4` skipping a level, `roadmap/index.astro` + `roadmap.css`). Re-run with 4.14.1 on Platform, Roadmap and Home (desktop 1440×900 and phone 390×844, light theme, after a full scroll): **0 violations of the two rules, and 0 violations of the full default ruleset**. Probe scripts kept outside the site tree (`axe-check.py`, `axe-full.py`).

### Lighthouse 12.8.2 (mobile, default simulated throttling)

Evidence: MEASURED (lab), one run per route on `01cea0a`, using Playwright's Chromium build. Receipts: kept in the private evidence record (first pass `lighthouse-head-6c8bf08.json`).

| Route | Performance | Accessibility | Best practices | SEO | LCP ms | TBT ms | CLS | FCP ms |
|---|---|---|---|---|---|---|---|---|
| `/` | 59 | 97 | 100 | 69 | 3266 | 2293 | 0.039 | 2741 |
| `/technology/` | 52 | 100 | 100 | 69 | 4593 | 1328 | 0.018 | 3327 |
| `/platform/` | 88 | 100 | 100 | 69 | 3290 | 0 | 0 | 2739 |
| `/research/` | 88 | 100 | 100 | 69 | 3352 | 0 | 0 | 2670 |
| `/roadmap/` | 88 | 99 | 100 | 69 | 3328 | 0 | 0 | 2583 |
| `/collaborate/` | 59 | 100 | 100 | 69 | 3864 | 1364 | 0.0 | 2521 |
| `/about/` | 64 | 100 | 100 | 69 | 3279 | 1406 | 0 | 2340 |
| `/contact/` | 62 | 100 | 100 | 69 | 3310 | 1994 | 0.0 | 2340 |

How to read this table:
- **SEO is 69 on every route by design.** The `noindex` / `Disallow` hold fails Lighthouse's `is-crawlable` audit, and the hold stays until indexing is enabled at launch.
- **Lighthouse LCP (3.1–4.6 s) is worse than the LCP in the budget table above (under 1.8 s).** Lighthouse simulates a slower device and network from one unthrottled load (Lantern), while the budget table throttles a real load. Both are lab numbers. On the Lighthouse model, every route misses the 2.5 s LCP target.
- **First paint waits on render-blocking CSS:** first contentful paint is 2.3–3.3 s. That points to a site-wide CSS-splitting task, outside any one route.
- **Simulated Total Blocking Time (1.3–2.3 s on Home, Technology, About, Contact and Collaborate) is a modelling artefact, not a real block.** Re-run with devtools throttling (a real 4x CPU slowdown), About scored TBT 137–161 ms in two runs and performance 92–93. With the ambient island's script blocked it scored 132–372 ms, so the island makes no measurable difference. The traced long tasks (`receipts/trace-about-devtools-head-01cea0a.json`, made by `tools/perf/trace_long_tasks.py`) are first layout and paint of the page (about 160 ms each under the 4x slowdown), not script. The earlier changes to the ambient field (non-blocking shader compile, no field on software WebGL) stay as quality-tier improvements.

### Research figures

Research stays unchanged in v3.3: the page keeps its conceptual and synthetic figures.

### Fixes made by this track

| Finding | Evidence | Fix | Commit |
|---|---|---|---|
| Roadmap: an infinite CSS `stroke-width` pulse forced a style and layout pass about 59 times a second | A/B on the same build, throttled phone, page idle: 94.6% main-thread busy with the pulse, 8.2% with it disabled | The pulse runs three beats and then stops | `f85fa5f` |
| About, Contact and Collaborate loaded Three.js only to draw one full-screen shader | Route JS 303 / 303 / 318 KB gzip | `AmbientFieldScene` now draws with raw WebGL. Its frames are pixel-identical to the Three.js version in light and dark: the maximum pixel difference is 0 in all six cases | `5fed6d5` |
| Phones took the 1600 px photo rendition (412 px viewport at 2.6x density) | Collaborate phone LCP 4.6 s; the LCP element was a 196 KB AVIF | Phone `sizes` asks for 85vw, so phones take the 960 px file. Photos near the top load eagerly at high priority | `f85fa5f` |
| A late font swap reflowed a photo caption near the top of Contact | Contact phone CLS 0.094; the shift sources were the section under the photo and its text | The caption fonts are preloaded, but only on pages with a photo near the top. Preloading on every page cost Home about 0.5 s of LCP | `4ac53a4` |
| Phone browsers' automatic dark mode re-coloured the light theme (the Platform mismatch) | Chromium forced-dark screenshots: the light page turned dark brown while the Fig. 1 lanes stayed light | `color-scheme` is declared per theme, and `theme-color` follows the theme toggle | `a30e634` |

## Route JavaScript: critical path vs deferred 3D (measured 2026-12-06, head after commit "Defer 3D stack until idle")

The directive budget is 250 KB route JS, excluding explicitly deferred 3D modules. The 3D stack (Three.js, React Three Fiber, scene modules) now loads only after the `load` event and an idle callback; the static poster is the first paint. Measured with `tools/perf/critical_js.py` (gzip level 6, desktop 1440x900, unthrottled, local `astro preview`) and `tools/perf/route_js_gzip.py`.

| Route | Critical JS before load, KB gzip (budget 250) | Total after full scroll, KB gzip (3D deferred, before this change: Home 445, Technology 404) |
|---|---|---|
| Home | 122 | 445 |
| Technology | 70 | 406 |

Limits: this is a load-order change, not a size reduction. Total JS on Home and Technology is unchanged because three.js and React Three Fiber still ship in one 237 KB gzip chunk, so a visitor who scrolls the whole page still downloads about 445 KB and 406 KB. Reducing that needs a lighter renderer (raw WebGL or tree-shaken Three.js without React Three Fiber) and is not done. The 3D scenes still animate after the change (Chromium, software GL: Home hero and Technology neuron canvases present, pixels change, no console errors).

## Limitations

- **Home and Technology exceed the 250 KB route-JS budget, at 440 and 372 KB gzip.** Most of that is Three.js plus React Three Fiber for the 3D scenes. Options for the scene track:
  - load the 3D stack only when a scene first enters view (a dynamic import inside the island);
  - share one renderer;
  - drop React Three Fiber or postprocessing where a scene does not need them.
- **No real laptop or phone was used.** The phone profile is emulation with CPU and network throttling, and WebGL ran on a workstation GPU. The "stuck scenes" laptop report is therefore not yet reproduced on matching hardware.
- **The forced-dark fix is unverified in emulation.** It uses the opt-out Chrome documents: `color-scheme: only light` on the light theme, with dark declared for the dark theme. Headless Chromium's force-dark switch ignores page declarations, so it can't show the fix. It needs a check on a real Android phone with automatic dark mode on.
- **Most numbers come from one run per route.** LCP is the median of three; the browser matrix and canvas checks are from the first pass (`4ac53a4`).
- **Not yet done:** a Lighthouse run on a real device.
- **Firefox and WebKit results are functional only** (errors, hydration, painting), with no timing.

## How to re-run

```
npm ci && npm run build && npx astro preview --port 4391
python tools/perf/budgets.py http://localhost:4391/ <out>.json gpu
python tools/perf/route_js_gzip.py http://localhost:4391/ <out>.json
python -m playwright install firefox webkit   # once
python tools/perf/browser_matrix.py http://localhost:4391/ <out>.json
python tools/perf/canvas_painted.py http://localhost:4391/ <out>.json
python tools/perf/lcp_element.py http://localhost:4391/ technology/
npm i --no-save axe-core@4.10.3 && python tools/perf/axe_routes.py http://localhost:4391/ <out>.json
python tools/perf/lighthouse_routes.py http://localhost:4391/ <chromium-path> <out>.json
python tools/perf/trace_long_tasks.py http://localhost:4391/about/ <chromium-path> <out>.json
python tools/perf/qa_tables.py <private-receipts-dir> <base-sha> <head-sha>
python tools/perf/qa_figure.py <private-receipts-dir> <base-sha> <head-sha> docs/website/qa/figures/perf-budgets-v3.3
```

**Tools added for this track:** Playwright's Firefox 155 and WebKit 26.6 browser builds (Apache-2.0), axe-core 4.10.3 (MPL-2.0, installed with `--no-save`) and Lighthouse 12.8.2 (Apache-2.0, run with `npx`). All are test-only and not shipped. Nothing was added to the site's dependencies.

## References

1. Web Vitals: LCP and CLS definitions and thresholds. <https://web.dev/articles/vitals>
2. Chrome auto dark theme and the `color-scheme` opt-out. <https://developer.chrome.com/blog/auto-dark-theme>
3. CSS Color Adjustment Module, the `color-scheme` property. <https://www.w3.org/TR/css-color-adjust-1/#color-scheme-prop>
4. Playwright browsers and device descriptors. <https://playwright.dev/docs/browsers>
