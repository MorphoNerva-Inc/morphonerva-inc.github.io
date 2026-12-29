# MorphoNerva, Inc. — public website

Source for the public website of **MorphoNerva, Inc.**, served by Cloudflare Workers Static Assets at **<https://morphonerva.com>** (GitHub Pages at <https://morphonerva-inc.github.io> kept live during the 30-day rollback window).

> **Launch status.** Indexing enabled on `https://morphonerva.com` per founder sign-off (2026-12-29). The `*.workers.dev` preview host continues to send `X-Robots-Tag: noindex, nofollow`.

## About the company

MorphoNerva is a US engineering R&D company developing neuromorphic computing for always-on sensing at the edge. Development goals include a processor core designed to respond to input events, a simulator (OmniSim) intended to serve as a reference for hardware verification, and a toolchain (OmniSDK) intended to move models from common frameworks toward a core through the open NIR standard. The work is at Prototype 0: checked in simulation, with FPGA prototyping and hardware verification ahead.

The site exists to explain that work honestly to engineers, scientists and partners: what event-driven sensing is, what we are building, how far each part has got, and what we will only claim once we have measured it.

## What is on the site

| Route | Page | What it covers |
|---|---|---|
| `/` | Home | The problem (sensors that watch nothing happen), what we build, where the core stands today, applications |
| `/technology/` | Technology | Event-driven sensing and spiking neurons, frame versus event cameras, from package to die (conceptual) |
| `/platform/` | Platform | The model-to-core pipeline: model, NIR graph, compiler, core, and what each block does |
| `/research/` | Research | Open questions, prior art in neuromorphic hardware, engineering standards, reading list |
| `/roadmap/` | Roadmap | Stages from simulation to silicon, what is proven and what is next at each |
| `/collaborate/` | Collaborate | Who we want to hear from, candidate application settings |
| `/about/` | About | Company facts and approach |
| `/contact/` | Contact | Collaboration form, privacy note, security reporting |
| `/docs/` | Docs (preview) | Documentation preview |
| `/SOURCES.md` | Image credits | Credits, licences and provenance for every image |

## Evidence tiers

Every figure, number and image on the site carries one evidence label, and the label is never stronger than the evidence behind it.

| Label | Meaning |
|---|---|
| **MEASURED** | Measured on our own hardware, with receipts. Nothing on the site carries this label yet. |
| **SIMULATED** | Produced by running a model (for example OmniSim or a textbook neuron model) with a fixed seed. |
| **SYNTHETIC** | Made-up example data, generated to illustrate a behaviour. |
| **ESTIMATED** | A calculation from stated assumptions, with units and uncertainty. |
| **CONCEPTUAL** | A diagram of an idea or structure; not a real layout, floorplan or RTL. |
| **illustrative** | Art or renders that set a scene; makes no technical claim. |

Roadmap stages describe the intended evidence path: Simulation, Verification, Synthesis, Board measurement, Deployed silicon. These are development stages, not a claim that each has been completed.

Photographs are labelled separately: each says "Third-party photograph, not MorphoNerva hardware" in its caption.

## Disclosure policy

The site is intended to describe architecture at block level only. It avoids mechanisms, unpublished numbers, internal plans, real floorplans and RTL, and distinguishes estimates or simulations from measurements. Third-party code, text and images are used only under a licence that allows it and are credited. Changes that touch claims or numbers should receive disclosure review before merge.

---

## For developers

Everything below is maintenance information for people working on the site.

### Stack

- [Astro](https://astro.build) 7, static output, with React 19 islands for interactive figures.
- Three.js / React Three Fiber for the few 3D scenes; D3 for 2D figures.
- GSAP ScrollTrigger and Lenis for scroll choreography (`src/lib/motion.ts`, started by `src/components/MotionProvider.tsx`).
- Self-hosted fonts from `@fontsource` (SIL OFL 1.1). No analytics, no tracking cookies, no third-party requests at runtime.

### Build, test and deploy

```sh
npm ci            # install exact dependencies
npm run dev       # local dev server with hot reload
npm run build     # static build into dist/
npm run preview   # serve dist/ locally
```

Pull requests to `main` run `npm run build` in GitHub Actions (`.github/workflows/`); pushes to `main` build and deploy to GitHub Pages. Release work happens on an integration branch (for example `release/website-v3.2`) that each track opens its pull request against; the integration branch is merged to `main` after review and the release gate.

Before opening a pull request, check at least: `npm run build` passes; every page has no console errors in light and dark; reduced motion and JavaScript-off both show a complete, readable page.

### Repository layout

```
src/
  pages/            one folder per route (index.astro)
  layouts/          BaseLayout.astro: head, theme bootstrap, header, footer
  components/       React islands (heroes, scenes, figures) and Astro components
    PhotoFigure.astro       one credited, responsive photograph ("Plate")
    PhotoRow.astro          a row of photographs, used as a page's image slot
    HeroPhotoFallback.astro a photograph shown under an animated hero only without JS or motion
  data/photos.json  generated photo metadata (do not edit by hand)
  lib/              motion system and helpers
  styles/global.css design tokens (light and dark) and shared styles
public/
  assets/photos/    generated photo renditions (AVIF, WebP, JPEG)
  assets/images/    logos, favicons, static SVG diagrams, social card
  assets/renders/   Blender concept renders
  SOURCES.md        copy of the image-credits register served at /SOURCES.md
tools/
  photos/           photo pipeline: manifest.json, build_photos.py, receipt.json
  blender/          scripts that generate the 3D concept renders
  comfyui/          concept-art prompts and generation log
design/             design notes and brand tokens
SOURCES.md          image-credits register (kept identical to public/SOURCES.md)
```

The HTML folders at the repository root (`index.html`, `about/`, `technology/` and so on) are the pre-Astro static site, kept for history. They are not deployed; the deployed site is built from `src/`.

### Theme

Light mode is the primary design; dark mode is a full alternative. The theme follows the system setting (`prefers-color-scheme`) until the visitor picks one with the header toggle; the choice is stored in `localStorage` and applied by an inline script before first paint, so there is no flash. A `?theme=light|dark` query parameter overrides both, which is useful for screenshots. All colours are CSS custom properties in `src/styles/global.css`; components must use the tokens rather than literal colours.

### Motion and performance rules

- At most one animated WebGL or canvas loop on screen at a time. Loops pause when offscreen or when the tab is hidden, cap the device pixel ratio, and dispose of their renderer when unmounted or when the theme changes.
- Every animated figure has a complete static version, shown when the visitor prefers reduced motion and when JavaScript is off. Never hide content behind a scroll-reveal that needs JavaScript to undo.
- Images are lazy-loaded, sized with `width` and `height` to avoid layout shift, and served as AVIF or WebP with a `srcset`.

### Figures

Every figure has a number, a title, labelled axes with units, a legend, a caption of more than one line that says what to take from it, and an evidence label. Figures use synthetic or simulated data only, generated with fixed seeds.

### Images and provenance

Photographs come from Wikimedia Commons or other primary sources under licences that allow reuse (public domain, CC0, CC BY, CC BY-SA, or an agency media policy). We avoid identifiable people. Photographs may be cropped, resized and colour-graded to the site palette, but never altered in content, and there are no AI-generated photographs.

To add or change a photograph:

1. Add an entry to `tools/photos/manifest.json`: the Commons file title, the pages it appears on, crop aspect and focus point, whether to grade it, alt text and caption. Check the licence on the Commons page and that the photo shows no identifiable people.
2. Run `npm ci` once, then `python tools/photos/build_photos.py` (Pillow required; AVIF is encoded with sharp). Downloads use a generic User-Agent that names the site, never a personal contact.
3. The script writes the renditions to `public/assets/photos/`, metadata to `src/data/photos.json`, SHA-256 receipts to `tools/photos/receipt.json`, and regenerates the photo table in both `SOURCES.md` files.
4. Place it on a page with `<PhotoFigure slug="..." />` or `<PhotoRow slugs={[...]} />`.

When removing an image, delete it from the manifest and add a row to "Removed or not used" in `SOURCES.md`.

Concept art and renders are recorded in `SOURCES.md` with their generator, prompt or script, and are always labelled illustrative.

### Custom domain

When a domain is purchased: copy `CNAME.example` to `public/CNAME` with the domain, add the GitHub Pages DNS records (A records for the apex, CNAME for `www`), update `site` in `astro.config.mjs`, and enable "Enforce HTTPS" in the repository's Pages settings.

## Licence

Site text, figures, renders and logos are © MorphoNerva, Inc. Third-party photographs remain under the licences listed in [`SOURCES.md`](SOURCES.md); edited CC BY-SA photographs are distributed under the same licence. Font and runtime licences are in [`public/LICENSES.txt`](public/LICENSES.txt).
