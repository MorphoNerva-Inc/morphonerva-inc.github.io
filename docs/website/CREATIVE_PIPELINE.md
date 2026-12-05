# Creative pipeline (v3.3)

Audience: future team members who continue the site's design system. Status: living document, first version (2026-12-05).

## Stack (pinned in `package.json` / `package-lock.json`)
Astro 7, React 19, three 0.187, @react-three/fiber 9, @react-three/drei 10, @react-three/postprocessing, gsap, lenis, d3. Build: `npm ci && npx astro build`; preview: `npx astro preview`.

## Scene rules (directive section 4.3, 7.1)
- Every scene: educational question, recognisable object, state change, glance/explore/inspect levels, play/pause or step controls, static fallback.
- Scrolling never drives a camera. Guided tours are opt-in.
- Canvas lifecycle: `useMotionFocus` (`src/lib/motionFocus.ts`) lets at most two mostly-visible islands animate; offscreen canvases use `frameloop="demand"`. Reduced motion starts paused with an opt-in Play. DPR capped at 1.5.
- Geometry is procedural or a small original GLB; no downloads at first paint (islands hydrate on `client:visible`).

## Scenes added in v3.3
| ID | File | Geometry | Controls | Fallback |
|---|---|---|---|---|
| SC-APP | `src/components/scenes/ApplicationScenes.tsx` | procedural (motor, buoy, robot arm), synthetic event rates | tabs, pause/play | labelled static chain poster |
| SC-CHIP | `src/components/scenes/ChipJourney.tsx` | GLBs `01`, `02`, `04` in `public/assets/models/` | previous/next/dots, opt-in tour | labelled stage poster |

## Asset sources and licences
Models: original procedural geometry from the internal asset pack (generator script and PROVENANCE.json held internally). sha256 and licence rows are in `public/SOURCES.md`. No third-party meshes or textures. Photographs: see `docs/IMAGE_CREDITS.md`.

## Tools
Used: existing stack only, plus headless Chromium (Playwright, software GL) for local checks. Founder-approved but not yet installed or used: BlenderGDS/gdsiiblend, Blender MCP, glTF-Transform, TRELLIS.2. glTF-Transform was not needed because each GLB is under 135 KB with no textures. Any tool added later must be listed here with version, licence and install sandbox.

## Regenerating checks
Run `astro build`, then a Playwright script that opens the route, scrolls the island into view, and compares two element screenshots 0.7 s apart (animating = differ). Last run: local Chromium, software GL, 1440x900; not a real-GPU or phone measurement.

## Labelling rules
Renders and generated meshes are "illustrations", never "MorphoNerva product photos". Synthetic signals are labelled synthetic. No HPC imagery while the disclosure hold applies.

See `docs/website/QA_MATRIX.md` for the performance budgets, browser matrix and the scripts in `tools/perf/` that re-run them.
