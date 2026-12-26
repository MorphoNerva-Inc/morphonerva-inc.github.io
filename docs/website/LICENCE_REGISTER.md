# Website licence register (MORP-158)

Every package in `package.json` on `main`, plus the tools and assets around
them. Pinned versions and licence fields from `package-lock.json` on `main`
(re-checked 2026-12-26, after v3.2 shipped in PR #46); first verified
against the npm registry on 2026-12-03. Photographs and third-party images
are registered in `SOURCES.md`, `public/SOURCES.md` and
`docs/IMAGE_CREDITS.md`, not here.

## Runtime dependencies

| Package | Pinned | Licence | Notes |
|---|---|---|---|
| `three` | 0.187.0 | MIT | 3D core |
| `@react-three/fiber` | 9.8.2 | MIT | React renderer for Three.js |
| `@react-three/drei` | 10.7.9 | MIT | R3F helpers |
| `@react-three/postprocessing` | 3.2.2 | MIT | R3F effects |
| `postprocessing` | 6.39.6 | Zlib | Underlying effects library; permissive like MIT |
| `@astrojs/react` | 7.1.9 | MIT | Astro React island integration |
| `astro` | 7.4.14 | MIT | Static site framework |
| `react`, `react-dom` | 19.3.1 | MIT | UI runtime |
| `d3` | 7.9.2 | ISC | Research figures; permissive like MIT |
| `gsap` | 3.15.1 | GreenSock Standard "No Charge" — **approved, not OSI open source** | See GSAP note below |
| `lenis` | 1.3.30 | MIT | Smooth scroll |
| `motion` | 14.14.0 | MIT | UI animation primitives |
| `lucide-react` | 0.468.0 | ISC | Icons; permissive like MIT |
| `@fontsource/inter` | 5.3.0 | OFL-1.1 | Self-hosted font |
| `@fontsource/jetbrains-mono` | 5.3.0 | OFL-1.1 | Self-hosted font |
| `@fontsource/space-grotesk` | 5.3.0 | OFL-1.1 | Self-hosted font |
| `@fontsource/newsreader` | 5.3.0 | OFL-1.1 | Self-hosted font (added in v3.2) |

## Dev dependencies (build-time only, not shipped to visitors)

| Package | Pinned | Licence |
|---|---|---|
| `typescript` | 5.9.3 | Apache-2.0 |
| `@types/react` | 19.3.3 | MIT |
| `@types/react-dom` | 19.3.0 | MIT |
| `@types/three` | 0.187.0 | MIT |
| `@types/d3` | 7.4.3 | MIT |

## GSAP licence note (approved for use)

`gsap@3.15.1` is distributed under GreenSock's Standard "No Charge"
licence (confirmed: `npm view gsap license`, and
[gsap.com/standard-license](https://gsap.com/standard-license/)): free for
everyone including commercial use on any website or web application. It is
**not** an OSI open-source licence. The only exclusion that matters here:
do not embed GSAP in a visual animation-builder that competes with Webflow
— our static marketing site is a Permitted Use. No action required beyond
this record.

## Tools and asset generators

| Tool / model | Licence | Status (v3.1 audit; unchanged on `main`) |
|---|---|---|
| Blender 5.3 (renders in PR #18) | GPL (the application); rendered output is MorphoNerva original work, no copyleft attaches to images | used; provenance in `SOURCES.md` |
| ComfyUI + FLUX.1-schnell (concept art in PR #17) | Apache-2.0 (model weights and code) | used; outputs labelled illustrative, provenance in `SOURCES.md` |
| Design-skill texts (Impeccable, Taste, Emil Kowalski, MengTo, /awwwards + /jury, Cook) | Apache-2.0 (Impeccable) / MIT (the rest); see `TOOLS_USED.md` | audited, not run, not vendored — no register entry due unless adopted |

## Images

All photographs, third-party figures, social card, and generated renders:
see `SOURCES.md` (root of this repo), which carries per-image credit,
licence, changes, source, and retrieval date.

— Knowledge & Documentation Steward (agent)
