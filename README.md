# MorphoNerva public website

This repository contains the static Astro website for MorphoNerva, Inc., with React islands for interactive figures, published through GitHub Pages. It explains the company’s research direction, public evidence standards, technology concepts and collaboration routes. Public pages avoid unpublished mechanisms and distinguish measured results from simulated, synthetic, estimated and conceptual material.

## Build and preview

Requirements: Node.js 22 and npm.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

`npm run build` writes the static site to `dist/`. There is no separate `npm test` script in `package.json`; the pull-request workflow runs the production build. GitHub Pages publishes pushes to `main`; review branches do not publish directly.

## Routes

- `/` — company overview and selected explainers
- `/technology/` — event-driven computing concepts
- `/platform/` — public software and hardware flow
- `/research/` — research questions, evidence standards and educational figures
- `/roadmap/` — development stages and evidence gates
- `/collaborate/` — research and pilot collaboration routes
- `/about/` — company and approach
- `/contact/` — public contact and security routes
- `/docs/` — documentation entry point

## Design and interaction

The site supports light and dark themes, follows the visitor’s system preference by default, and remembers an explicit theme choice. Layouts adapt to mobile widths. Motion is progressively enhanced: important content remains available in static HTML, and motion components are expected to respect reduced-motion preferences and pause work when they are offscreen. Photographs use intrinsic dimensions and lazy loading except where a page explicitly needs an eager hero image.

## Evidence and public disclosure

Public evidence is described using the site's five stages: **Simulation**, **Verification**, **Synthesis**, **Board measurement** and **Deployed silicon**. Each stage describes a different kind of evidence; an estimate or simulation is not a physical measurement. Every public technical figure should include its evidence label, units, explanatory caption and a static interpretation. Conceptual hardware artwork must be labelled illustrative or conceptual and must not imply an existing MorphoNerva device. Do not publish internal mechanisms, unpublished measurements, confidential data, or claims of customer deployment without the appropriate disclosure review. `noindex` is an indexing instruction, not an access-control mechanism.

## Assets and provenance

Use original artwork or photographs with a verified licence suitable for public commercial use. Record each used third-party asset in [`SOURCES.md`](SOURCES.md), including its source page, creator, licence, modifications, retrieval date and SHA-256 digest. Follow attribution and ShareAlike terms for derivatives. Never treat a photograph of another organization’s facility or hardware as company equipment. The human-readable credits page is [`docs/IMAGE_CREDITS.md`](docs/IMAGE_CREDITS.md).

## Repository map

```text
src/pages/            Astro routes
src/components/       Shared Astro and React components
src/layouts/          Site shell and navigation
src/styles/           Global theme and layout styles
public/assets/        Static images, icons and public files
public/assets/photos/ Responsive licensed photographic assets
SOURCES.md            Asset provenance and licence register
```

## Maintenance

Keep `package-lock.json` in sync with dependency changes. Before opening a pull request, run `npm run build` and inspect affected routes in light and dark themes, at mobile and desktop widths, and with reduced motion enabled. Do not put credentials, private research inputs, internal plans or person-specific details in this public repository. The public company profile and this developer README serve different purposes; do not copy internal planning material into either.
