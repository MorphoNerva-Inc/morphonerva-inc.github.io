# Platform page: 3D vs 2D measurement (v3.2)

Evidence: MEASURED (lab), qualitative. Headless Chromium (Playwright) on a desktop workstation, software
WebGL, CPU throttling to stand in for a laptop, light theme, several runs per condition. Individual runs,
per-condition measurements and the per-run JSON receipts are kept in the company's private evidence
record, not in this public repository. Absolute results depend on the machine; compare before against
after on the same machine.

| Condition | What it measures |
|---|---|
| Before: v3.1 3D flythrough on screen | Baseline main-thread busy share, script time, JS loaded, JS heap, canvas count |
| After: Fig. 1 on screen (static SVG) | Same metrics |
| After: Fig. 2 on screen, playing | Same metrics |

Headline claim (MEASURED, lab): with the 2D figures on screen, the Platform page's main-thread busy share,
script time, JS loaded and JS heap were all lower than with the v3.1 3D scene, and the page no longer
creates a WebGL canvas. The "before" condition varied more between sessions than the "after" conditions.

Decision: 2D wins, so the 3D scene is removed from this page. Fig. 1 does not animate at all. Fig. 2
plays once and then stops. It draws each plot once and moves a transform-only curtain on a low-rate timer
instead of a per-frame tween, which measured cheaper on the same machine.

Commands (static build served on a local port; `before` = the v3.1 build):

```
npm ci && npm run build
python measure.py http://localhost:<port>/ <label> [css-selector-to-centre]
python shoot.py   http://localhost:<port>/ <outdir>          # light, dark, reduced-motion, no-JS
python closeup.py http://localhost:<port>/ <outdir> light|dark # Fig. 1 and each Fig. 2 step
```

Write outputs outside the repository or under the git-ignored `.perf-receipts/`.
