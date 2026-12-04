# Platform page: 3D vs 2D measurement receipts (v3.2)

Evidence: MEASURED on a desktop workstation in headless Chromium 153 (Playwright), software WebGL
(SwiftShader), 4× CPU throttling to stand in for a laptop, 1440 × 900 viewport, light theme. Three runs
per condition. The per-run JSON receipts are kept in the company's private evidence record, not in this
public repository. Absolute numbers depend on the machine;
compare before against after.

| Condition | Receipt | Main-thread busy, 5 s window (median, runs) | Script time / 5 s | JS loaded | JS heap | Canvases |
|---|---|---|---|---|---|---|
| Before: v3.1 3D flythrough on screen | `before` (private) | 24.7 % (25.3, 24.7, 18.8) | 708 ms | 1405 KB | 7.7 MB | 1 (WebGL) |
| After: Fig. 1 on screen (static SVG) | `after-fig1` (private) | 6.8 % (6.8, 6.5, 7.2) | 73 ms | 364 KB | 2.4 MB | 0 |
| After: Fig. 2 on screen, playing | `after-fig2` (private) | 12.7 % (12.7, 12.5, 14.2) | 152 ms | 379 KB | 3.6 MB | 0 |

An earlier session of the same "before" command measured 14.4 % and 19.2 % medians, so the
before figure varies by run; the after figures were stable to about ±1 point.
The busy share with reduced motion was 5.6–5.8 % for both pages, which is the page floor without Fig. 2.

Decision: 2D wins, so the 3D scene is removed from this page. Fig. 1 does not animate at all. Fig. 2
plays once and then stops. It draws each plot once and moves a transform-only curtain on an 8 Hz timer,
which keeps playback at or under the old scene's idle cost. A 60 fps tween cost about 20–27 %.

Commands (static build served on a local port; `before` = the v3.1 build at 24c50fe):

```
npm ci && npm run build
python measure.py http://localhost:<port>/ <label> [css-selector-to-centre]
python shoot.py   http://localhost:<port>/ <outdir>          # light, dark, reduced-motion, no-JS
python closeup.py http://localhost:<port>/ <outdir> light|dark # Fig. 1 and each Fig. 2 step
```
