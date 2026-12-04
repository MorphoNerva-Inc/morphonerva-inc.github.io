# Image plan and credits (maintainers)

This note is for people maintaining the site. The public credits register is [`SOURCES.md`](../SOURCES.md); the source of truth for every photograph is [`tools/photos/manifest.json`](../tools/photos/manifest.json), and the pipeline is described in the README under "Images and provenance".

## Photographs per page

Target: at least two real photographs on every page. Home shows its first photograph under the hero only when JavaScript is off or reduced motion is on (`HeroPhotoFallback`), so it counts the two in its image slot.

| Page | Photographs (slug) | Count |
|---|---|---|
| Home | `wind-farm-power-county`, `noaa-buoy-service`, `nasa-hubble-spectrograph` | 3 |
| Technology | `event-camera-comparison`, `prophesee-event-camera-kit`, `die-shot-hd61700`, `transistor-die-bond-wires` | 4 |
| Platform | `fpga-board-nasa`, `oscilloscope-probes-pcb`, `die-shot-hd61700-cells` | 3 |
| Research | `spinnaker-machine`, `neuromorphic-nanowire-network`, `cerebellum-silver-stain`, `darpa-synapse-board`, `cortical-neuron-microscopy`, `cajal-purkinje-cell` | 6 |
| Roadmap | `silicon-wafer-12in`, `transistor-die-bond-wires`, `fpga-board-nasa` | 3 |
| Collaborate (applications) | `nasa-engineers-lab`, `pipeline-inspection-robot`, `robot-arm-factory`, `weather-station-alpine` | 4 |
| About | `flight-detector-goddard`, `electronics-workbench` | 2 |
| Contact | `mars-curiosity-remote-sensing`, `weather-station-alpine`, `seismometer-lab` | 3 |

## Licence mix

| Licence | Photographs |
|---|---|
| CC BY 2.5 | 1 |
| CC BY 4.0 | 2 |
| CC BY-SA 2.0 | 1 |
| CC BY-SA 3.0 | 1 |
| CC BY-SA 4.0 | 8 |
| CC0 | 3 |
| Public domain | 9 |

## Rules

- Real photographs first. AI generation only where nothing real fits, labelled *illustrative*, and never presented as a photograph.
- No identifiable people unless the licence and the subject clearly allow it.
- Edits are limited to crop, resize and the documented colour grade. Micrographs, die shots and scientific drawings are not graded.
- CC BY-SA edits are redistributed under the same licence; say so in `SOURCES.md`.
- Products shown are third-party; captions say "no affiliation".
- Every caption ends with the credit line rendered by `PhotoFigure.astro`, linking the source, the licence and the credits page.

## Not used

| Candidate | Why |
|---|---|
| `neuron-blausen` | v2 image. An illustration rather than a photograph; the site now draws its own neuron figures. |
| `moores-law-owid` | v2 image. A data chart with numbers; figures belong to the figure tracks and carry their own evidence labels. |
| `nist-frequency-comb` | v2 image. On inspection it is a schematic illustration, not a photograph of an instrument. |
| `hero-clean, hero-banner-real` | v2 collages; replaced by single credited photographs and the hero fallback component. |
| `goddard-cleanroom-osam` | Candidate rejected: shows an identifiable person's face. |
| `hydrophone-arrays` | Candidate rejected: archive photograph whose CC0 tag on Commons is not clearly backed by the holding archive. |
| `precision-wafer-processing` | Candidate rejected: appears to be AI-generated; we use real photographs. |
| `semiconductor-cleanroom` | Candidate rejected: a named technician is central and only partly masked; we avoid identifiable people. |
