# Model trial: Claude hero candidate (Art Direction #2)

Stills for the blind jury (MORP-122). All images show a **simulated illustration, not measured data**.

## Capture

- Build: `npm run build` on branch `iris-b/MORP-122-claude-hero-shaders`; `dist/` served over a local static server.
- Browser: headless Chrome via `playwright-core`, WebGL via SwiftShader (software rendering, so frame pacing is slower than on a GPU; images are the same).
- Viewports: desktop 1440×900; mobile 390×844 at DPR 2 with touch; reduced motion via `reducedMotion: 'reduce'`.
- Simulation seed: 126 (fixed `mulberry32` PRNG in `WavefrontDieScene.tsx`), so captures repeat.
- The scroll recording (animated WebP, 177 frames at 10 fps) is attached to MORP-126, not committed, to keep the repo small.

## Files

| File | What it shows |
|---|---|
| `hero-desktop-p0.webp` | Plate 01, isometric view at scroll 0. |
| `hero-desktop-p1.webp` | Plate 02, raking elevation, mid-scroll. |
| `hero-desktop-p2.webp` | Plate 03, plan view at the end of the pinned section. |
| `hero-desktop-burst.webp` | After the Burst control: five staggered wavefronts. |
| `hero-mobile.webp` | Mobile tier: 18×18 array, DPR cap 1.25, no depth of field. |
| `hero-reduced.webp` | `prefers-reduced-motion`: one static frame, no pinning, every legend note visible. |
| `ambient-{about,collaborate,contact}-{dark,light}.webp` | Page shader backgrounds in both themes. |
