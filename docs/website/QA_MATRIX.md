# QA matrix and performance budgets (v3.3)

Audience: anyone changing the site who needs to know whether a change keeps it fast and working across browsers. Status: first version, 2026-12-05. Track: performance budgets and browser/device matrix (directive sections 7.2 and 7.3).

## Abstract

We measured every public route of the v3.3 branch against the directive's budgets: route JavaScript, first-load bytes, scene assets, Largest Contentful Paint (LCP), Cumulative Layout Shift (CLS), idle CPU and frame rate. We also ran a functional matrix in Chromium, Firefox and WebKit at desktop and phone sizes in both themes. The measurements found five problems, and all five are fixed:
- an idle Roadmap animation held a throttled phone CPU at about 97% busy;
- About, Contact and Collaborate shipped Three.js only to draw a background;
- phones downloaded 1600 px photographs;
- a late font swap shifted the Contact page;
- phone browsers' automatic dark mode re-coloured the light theme.

Home and Technology still exceed the 250 KB route-JavaScript budget because they ship the 3D scene stack. That belongs to the scene track and is listed under Limitations.

## Motivation

The founder's review reported two problems: scenes that looked stuck on a laptop, and a light/dark mismatch on a phone. Both are performance and compatibility problems that a single desktop-browser run does not catch. Budgets give each later change a fixed bar to meet, and the receipts let a reviewer re-run any number.

## Method

- **Build under test:** `npm run build`, served by `astro preview`. The head is `4ac53a4`. The baseline is `1d59336`, the branch before this track's commits, built in a separate worktree.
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
- Each number is from one run unless stated otherwise. Receipts (the JSON written by the scripts, plus logs) are in `docs/website/qa/receipts/`, named by commit.

## Results

Evidence: MEASURED (lab), one run per route, profiles as above. Each cell shows baseline `1d59336` → **head `4ac53a4`**.

| Route | Route JS gzip KB (budget 250) | First load KB, phone (budget 1,536) | Scene assets KB (budget 2,048) | LCP ms, phone (budget 2,500) | CLS, phone (budget 0.1) | Idle main-thread busy at footer, phone % | Scene fps / p95 frame ms, phone | Console errors |
|---|---|---|---|---|---|---|---|---|
| `/` | 437 → **436** | 608 → **608** | 271 | 1304 → **1428** | 0.039 → **0.039** | 7.5 → **9.6** | HeroWavefront 59.9/16.8 | 0 |
| `/technology/` | 372 → **372** | 557 → **557** | 0 | 1212 → **2836** | 0.02 → **0.018** | 7.2 → **10.1** | NeuronSpikeScene 59.9/16.7, SensorFlagship 59.9/16.8 | 0 |
| `/platform/` | 132 → **132** | 323 → **364** | 0 | 1000 → **1220** | 0.008 → **0.008** | 7.1 → **7.1** | no canvas | 0 |
| `/research/` | 143 → **143** | 305 → **338** | 0 | 1112 → **1176** | 0.044 → **0.043** | 6.2 → **7.3** | no canvas | 0 |
| `/roadmap/` | 122 → **122** | 312 → **313** | 0 | 1000 → **1036** | 0.042 → **0.042** | 97.4 → **6.1** | no canvas | 0 |
| `/collaborate/` | 318 → **137** | 525 → **464** | 0 | 1156 → **1744** | 0.023 → **0.0** | 6.2 → **5.8** | AmbientFieldScene 59.9/16.8 | 0 |
| `/about/` | 303 → **122** | 632 → **370** | 0 | 1264 → **1260** | 0.0 → **0.0** | 5.5 → **6.5** | AmbientFieldScene 59.9/16.7 | 0 |
| `/contact/` | 303 → **122** | 646 → **442** | 0 | 1308 → **1444** | 0.0 → **0.0** | 5.8 → **5.7** | AmbientFieldScene 59.9/16.8 | 0 |

![Route JavaScript, phone LCP and idle CPU before and after](qa/figures/perf-budgets-v3.3.png)

*Figure 1. Website v3.3 performance budgets, before (`1d59336`) and after (`4ac53a4`). Evidence: MEASURED (lab), one run per route, headless Chromium with hardware WebGL. Phone = Pixel 7 emulation, 4x CPU throttle, 1.6 Mbit/s and 150 ms. What a hardware engineer should take from it: the quiet pages now ship about 40% of the JavaScript they did, and no page burns CPU when nothing on screen moves. Home and Technology still carry the full 3D library.*

The Technology LCP of 2,836 ms in the receipt run is an outlier. Three repeat runs on the same build gave 1,304, 1,684 and 1,520 ms, all with the same text paragraph as the LCP element (`receipts/technology-lcp-repeats-4ac53a4.log`). Future budget runs should report the median of three.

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

### Fixes made by this track

| Finding | Evidence | Fix | Commit |
|---|---|---|---|
| Roadmap: an infinite CSS `stroke-width` pulse forced a style and layout pass about 59 times a second | A/B on the same build, throttled phone, page idle: 94.6% main-thread busy with the pulse, 8.2% with it disabled | The pulse runs three beats and then stops | `f85fa5f` |
| About, Contact and Collaborate loaded Three.js only to draw one full-screen shader | Route JS 303 / 303 / 318 KB gzip | `AmbientFieldScene` now draws with raw WebGL. Its frames are pixel-identical to the Three.js version in light and dark: the maximum pixel difference is 0 in all six cases | `5fed6d5` |
| Phones took the 1600 px photo rendition (412 px viewport at 2.6x density) | Collaborate phone LCP 4.6 s; the LCP element was a 196 KB AVIF | Phone `sizes` asks for 85vw, so phones take the 960 px file. Photos near the top load eagerly at high priority | `f85fa5f` |
| A late font swap reflowed a photo caption near the top of Contact | Contact phone CLS 0.094; the shift sources were the section under the photo and its text | The caption fonts are preloaded, but only on pages with a photo near the top. Preloading on every page cost Home about 0.5 s of LCP | `4ac53a4` |
| Phone browsers' automatic dark mode re-coloured the light theme (the Platform mismatch) | Chromium forced-dark screenshots: the light page turned dark brown while the Fig. 1 lanes stayed light | `color-scheme` is declared per theme, and `theme-color` follows the theme toggle | `a30e634` |

## Limitations

- **Home and Technology exceed the 250 KB route-JS budget, at 436 and 372 KB gzip.** Most of that is Three.js plus React Three Fiber for the 3D scenes. Options for the scene track:
  - load the 3D stack only when a scene first enters view (a dynamic import inside the island);
  - share one renderer;
  - drop React Three Fiber or postprocessing where a scene does not need them.
- **No real laptop or phone was used.** The phone profile is emulation with CPU and network throttling, and WebGL ran on a workstation GPU. The founder's "stuck scenes" laptop report is therefore not yet reproduced on matching hardware.
- **The forced-dark fix is unverified in emulation.** It uses the opt-out Chrome documents: `color-scheme: only light` on the light theme, with dark declared for the dark theme. Headless Chromium's force-dark switch ignores page declarations, so it can't show the fix. It needs a check on a real Android phone with automatic dark mode on.
- **Most numbers come from one run per route.** The exception is the Technology LCP repeats.
- **Not yet done:** accessibility (axe) and Lighthouse runs.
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
python tools/perf/qa_tables.py docs/website/qa/receipts <base-sha> <head-sha>
python tools/perf/qa_figure.py docs/website/qa/receipts <base-sha> <head-sha> docs/website/qa/figures/perf-budgets-v3.3
```

**Tools added for this track:** Playwright's Firefox 155 and WebKit 26.6 browser builds (Apache-2.0). They are test-only, installed into the local Playwright cache and not shipped. Nothing was added to the site's dependencies.

## References

1. Web Vitals: LCP and CLS definitions and thresholds. <https://web.dev/articles/vitals>
2. Chrome auto dark theme and the `color-scheme` opt-out. <https://developer.chrome.com/blog/auto-dark-theme>
3. CSS Color Adjustment Module, the `color-scheme` property. <https://www.w3.org/TR/css-color-adjust-1/#color-scheme-prop>
4. Playwright browsers and device descriptors. <https://playwright.dev/docs/browsers>
