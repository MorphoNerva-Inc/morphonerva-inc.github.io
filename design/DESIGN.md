# MorphoNerva Design System (`DESIGN.md` — Website v3)

## Aesthetic Direction
**Semiconductor industrial design + computational science + high-end editorial + generative motion.**
- **Brand truth:** Neuromorphic-first, heterogeneous-ready. Near-term focus: MorphoNerva Core, OmniSim, OmniSDK.
- **No AI-slop patterns:** No purple/cyan hero glow blobs, no fake silicon wafer renders, no repetitive 3-card grids everywhere, no `opacity: 0` scroll-reveal traps that hide content without JS.
- **Evidence first:** Every conceptual illustration and synthetic trace is explicitly labelled as synthetic/illustrative; measured silicon claims are withheld until hardware measurement exists.

## Palette & Contrast
Derived directly from the **Triskelion (Logo A)** palette:
- **Cobalt (`#0284c7` / `#0369a1`)**, **Neuromorphic Teal (`#0f766e` / `#2dd4bf`)**, **Synaptic Violet (`#5b21b6` / `#a78bfa`)** on **Deep Obsidian (`#070b14`)** (dark) and **Laboratory Paper (`#f6f8fb`)** (light).
- **Primary CTA contrast rule:** Always use `#ffffff` on `#0284c7` (dark) / `#0369a1` (light) for >= 4.5:1 WCAG AA contrast; reserve `#38bdf8` for dark-background text links and vector strokes, never white-text button fills.

## Typography
Self-hosted open-licence fonts (SIL OFL 1.1) via `@fontsource`:
- **Display:** `Space Grotesk` (headings, tight `-0.03em` tracking)
- **Body:** `Inter` (16px–18px, `1.65` line-height, `62ch`–`68ch` measure)
- **Technical / Evidence:** `JetBrains Mono` (evidence tiers, tick readouts, telemetry labels)

## Motion & Accessibility
- **Living Silicon** hero canvas and interactive demos honor `prefers-reduced-motion: reduce`, provide explicit **Pause/Play** controls, and render a complete static SVG/DOM state when JS is unavailable.
- **Zero-JS content guarantee:** All text, diagrams, and navigation remain 100% readable and navigable without JavaScript.
