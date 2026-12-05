# Image plan and credits (maintainers)

This note is for people maintaining the site. The public credits register is [`SOURCES.md`](../SOURCES.md); the source of truth for every photograph is [`tools/photos/manifest.json`](../tools/photos/manifest.json), and the pipeline is described in the README under "Images and provenance".

## Photographs per page

Target: at least two real photographs on every page, and no photograph on more than one page (v3.3; `docs` and `404` reuse one each). Photographs sit between the interactive figures (photo, figure, photo), never as a block above the footer; `PhotoRow` has `inset` (single photo between figures) and `priority` (first photo near the top loads eagerly). Home shows its first photograph under the hero only when JavaScript is off or reduced motion is on (`HeroPhotoFallback`), so it counts the two in its image slot.

| Page | Photographs (slug) | Count |
|---|---|---|
| Home | `wind-farm-seymour`, `noaa-buoy-service`, `mass-spectrometer-lab` | 3 |
| Technology | `event-camera-comparison`, `prophesee-event-camera-kit`, `die-shot-hd61700`, `transistor-die-bond-wires` | 4 |
| Platform | `nist-bicep-readout-chip`, `oscilloscope-probes-pcb`, `die-shot-hd61700-cells` | 3 |
| Research | `spinnaker-machine`, `neuromorphic-nanowire-network`, `cerebellum-silver-stain`, `darpa-synapse-board`, `cortical-neuron-microscopy`, `cajal-purkinje-cell` | 6 |
| Roadmap | `fpga-board-redpitaya`, `nist-mems-packaged-chips`, `silicon-wafer-12in` | 3 |
| Collaborate (applications) | `nasa-engineers-lab`, `pipeline-inspection-robot`, `robot-arm-factory`, `weather-station-alpine` | 4 |
| About | `flight-detector-goddard`, `electronics-workbench` | 2 |
| Contact | `mars-curiosity-remote-sensing`, `seismometer-lab`, `streamgage-tohickon-creek` | 3 |
| Docs (`/docs/`) | `electronics-workbench` | 1 |
| 404 page (`/404.html`) | `wind-farm-seymour` (480 px slot) | 1 |

## Licence mix

| Licence | Photographs |
|---|---|
| CC BY 2.5 | 1 |
| CC BY 4.0 | 2 |
| CC BY-SA 2.0 | 1 |
| CC BY-SA 3.0 | 1 |
| CC BY-SA 4.0 | 9 |
| CC0 | 6 |
| Public domain | 8 |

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
| `wind-farm-power-county` | Removed at the v3.2 release gate. The Commons page tags it as a U.S. government work, but the file's embedded copyright and usage notice names a private photographer and limits use to a third-party company. Replaced by `wind-farm-seymour` (CC0). |
| `nasa-hubble-spectrograph` | Removed at the v3.2 release gate. Shows recognisable faces and visible agency and contractor marks. Replaced by `mass-spectrometer-lab` (CC0). |
| `fpga-board-nasa` | Removed at the v3.2 release gate re-review. The Commons page tags it as a NASA work, but NASA's own image record (ID `FPGA_Board_Rev4_10-18-2021`) credits the photographer as "NASA/Firefly Aerospace", a private company, so "solely created by NASA" is not established. Replaced by `fpga-board-redpitaya` (CC BY-SA 4.0, own work). |

## Docs and 404 placement

Every route now carries at least one credited photograph. Both placements reuse photographs already in the register, so no new source file, licence or shipped asset was added.

**Decision (2026-12-04):** this replaces the earlier decision to leave `/docs/` and `/404.html` without photographs. The requirement is real imagery on every page, with no exceptions.

| Route | Photograph | Placement |
|---|---|---|
| `/docs/` | `electronics-workbench` (CC BY-SA 2.0, James Bastow) | Under the page header, up to 720 px wide, with its own caption and the standard credit line. |
| `/404.html` | `wind-farm-seymour` (CC0, Wikideas1) | Under the message. The slot is at most 480 px wide, so Chromium loads the 480 px AVIF (9,373 bytes) at 1x and the 960 px AVIF (32,469 bytes) at 2x, and the page stays light. It uses root-relative URLs (`PhotoFigure rootRelative`), because the error page is served from whatever path was requested. |

## Register sign-off (2026-12-04)

Every photograph in the register was checked against three things: the licence on its Commons page, the copyright and usage fields embedded in the source file (EXIF/IPTC), and what the shipped crop actually shows (people, logos, printed names). The pipeline re-downloaded all 25 sources on the same day. The kept sources matched their recorded SHA-256 byte for byte, and every generated file matches `tools/photos/receipt.json`.

Rules applied:
- The licence must be CC0, CC BY, CC BY-SA, or public domain with an embedded notice that does not contradict it.
- The shipped crop must show no recognisable face as its subject, and no printed personal names.
- Agency or company marks must not be prominent enough to suggest endorsement. Agency-sourced photographs carry the "no affiliation or endorsement implied" note.

| Slug | Licence (Commons) | Embedded notice | Shipped crop | Result |
|---|---|---|---|---|
| `wind-farm-seymour` | CC0, self-published | None | Farmland, turbines and substation; no people | Cleared (new) |
| `mass-spectrometer-lab` | CC0, self-published | None (stripped) | Instrument only; no people, no marks | Cleared (new) |
| `noaa-buoy-service` | Public domain (U.S. Coast Guard) | "Public Domain" | Crew seen from above at a distance, in hard hats; no face is the subject | Cleared |
| `flight-detector-goddard` | Public domain (NASA) | None | Gloved hand only | Cleared |
| `nasa-engineers-lab` | Public domain (NASA) | None | One out-of-focus person in a hood and mask in the background; not identifiable | Cleared |
| `fpga-board-redpitaya` | CC BY-SA 4.0, own work | None | Board only. The maker's logo is printed on the board; the caption says "no affiliation" | Cleared (new, replaces `fpga-board-nasa`); ShareAlike applies |
| `mars-curiosity-remote-sensing` | Public domain (NASA/JPL) | None | Rover hardware; no people | Cleared |
| `darpa-synapse-board` | Public domain (DARPA) | None | Board only | Cleared |
| `cajal-purkinje-cell` | Public domain (author died 1934) | None | Drawing | Cleared |
| `die-shot-hd61700`, `die-shot-hd61700-cells` | CC0 | None | Die only | Cleared |
| `pipeline-inspection-robot` | CC0 | None | Product with its maker's name; "no affiliation" in the credits | Cleared |
| `prophesee-event-camera-kit` | CC BY 4.0 | None | Product only; "no affiliation" in the credits | Cleared |
| `robot-arm-factory` | CC BY 4.0 | Author name only, consistent with the credit | **Recropped.** A worker was visible through the cell window; the new crop ends below the window | Cleared after recrop |
| `cortical-neuron-microscopy` | CC BY 2.5 (PLoS Biology) | None | Micrograph | Cleared |
| `spinnaker-machine`, `neuromorphic-nanowire-network`, `cerebellum-silver-stain`, `transistor-die-bond-wires`, `weather-station-alpine`, `seismometer-lab` | CC BY-SA 4.0 | None | No people | Cleared; ShareAlike applies to our edits |
| `event-camera-comparison` | CC BY-SA 4.0 | None | Diagram; no people | Cleared; ShareAlike applies. The cheetah frames come from the author's own figure. Re-check if the author's source footage is ever questioned |
| `oscilloscope-probes-pcb` | CC BY-SA 4.0 (uploaded by the product's maker) | None | Instruments and probes; maker marks are small | Cleared; ShareAlike applies |
| `silicon-wafer-12in` | CC BY-SA 3.0 | None | Wafer only | Cleared; ShareAlike applies |
| `electronics-workbench` | CC BY-SA 2.0 (Flickr, bot-reviewed) | None | Bench only | Cleared; ShareAlike applies |

### Additions (2026-12-05, v3.3)

Three photographs were added so that no page repeats another page's photograph. Same three checks as above; the embedded fields were read from the downloaded source file.

| Slug | Licence (Commons) | Embedded notice | Shipped crop | Result |
|---|---|---|---|---|
| `nist-bicep-readout-chip` | Public domain (NIST, 17 U.S.C. 105) | None (software tag only) | Chip only; no people, no marks | Cleared (new); credited as a U.S. government work, no NIST endorsement implied |
| `nist-mems-packaged-chips` | Public domain (NIST, 17 U.S.C. 105) | None | Two packaged chips and a door key for scale; no people | Cleared (new); credited as a U.S. government work, no NIST endorsement implied |
| `streamgage-tohickon-creek` | CC0, own work | None | Gage house and creek; no people, no agency mark in the crop | Cleared (new) |

Rejected on 2026-12-05 (recorded in `considered_not_used` in the manifest): a USGS streamgage photograph whose source file embeds "Photo Use By Permission Only" and an individual photographer's name, contradicting its public-domain tag; an opened IC package with no recorded author or source; a vendor FPGA product photograph whose uploader's right to dedicate it is not established; and a remote seismic station where a named technician is the subject.

`tools/photos/check_licences.py` now also recognises the "This image is in the public domain" wording that NIST and other U.S. agency pages use.

## Source-quoted licence checklist (2026-12-04)

Each row quotes the licence sentence shown on the photograph's Wikimedia Commons file page, at the page revision linked. `tools/photos/check_licences.py` renders each page, extracts those sentences, and checks that the licence shipped in `src/data/photos.json` matches the page's machine-readable licence. Its output is committed as `tools/photos/licence_check.json`. Re-run it before any release that changes photographs:

```
python tools/photos/check_licences.py
```

The script exits non-zero if a page has no licence sentence or the shipped licence differs. On 2026-12-04 it passed for all 25 photographs; on 2026-12-05 it passed for all 28.

| # | Slug | Source page (revision) | Licence line quoted from the source page | Shipped licence | Match |
|---|---|---|---|---|---|
| 1 | `wind-farm-seymour` | [974863503](https://commons.wikimedia.org/w/index.php?oldid=974863503) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |
| 2 | `noaa-buoy-service` | [1211934097](https://commons.wikimedia.org/w/index.php?oldid=1211934097) | “This image or file is a work of a United States Coast Guard service personnel or employee, taken or made as part of that person's official duties.” | Public domain | Yes |
| 3 | `mass-spectrometer-lab` | [473823451](https://commons.wikimedia.org/w/index.php?oldid=473823451) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |
| 4 | `flight-detector-goddard` | [1065510964](https://commons.wikimedia.org/w/index.php?oldid=1065510964) | “This file is in the public domain in the United States because it was solely created by NASA.” | Public domain | Yes |
| 5 | `spinnaker-machine` | [1254226552](https://commons.wikimedia.org/w/index.php?oldid=1254226552) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 6 | `neuromorphic-nanowire-network` | [946250548](https://commons.wikimedia.org/w/index.php?oldid=946250548) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 7 | `cerebellum-silver-stain` | [1119771961](https://commons.wikimedia.org/w/index.php?oldid=1119771961) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 8 | `silicon-wafer-12in` | [1308587941](https://commons.wikimedia.org/w/index.php?oldid=1308587941) | “This file is licensed under the Creative Commons Attribution-Share Alike 3.0 Unported license.” | CC BY-SA 3.0 | Yes |
| 9 | `nasa-engineers-lab` | [1223703243](https://commons.wikimedia.org/w/index.php?oldid=1223703243) | “This file is in the public domain in the United States because it was solely created by NASA.” | Public domain | Yes |
| 10 | `mars-curiosity-remote-sensing` | [1092951312](https://commons.wikimedia.org/w/index.php?oldid=1092951312) | “This file is in the public domain in the United States because it was solely created by NASA.” | Public domain | Yes |
| 11 | `darpa-synapse-board` | [872927867](https://commons.wikimedia.org/w/index.php?oldid=872927867) | “This image or file is a work of a Defense Advanced Research Projects Agency (DARPA), an agency of the United States Department of Defense, employee, taken or made as part of that person's official duties.” | Public domain | Yes |
| 12 | `cortical-neuron-microscopy` | [1218860089](https://commons.wikimedia.org/w/index.php?oldid=1218860089) | “This file is licensed under the Creative Commons Attribution 2.5 Generic license.” | CC BY 2.5 | Yes |
| 13 | `cajal-purkinje-cell` | [1295509982](https://commons.wikimedia.org/w/index.php?oldid=1295509982) | “This work is in the public domain in the United States because it was published (or registered with the U.S. Copyright Office) before January 1, 1931.” | Public domain | Yes |
| 14 | `event-camera-comparison` | [1236614772](https://commons.wikimedia.org/w/index.php?oldid=1236614772) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 15 | `prophesee-event-camera-kit` | [1223553677](https://commons.wikimedia.org/w/index.php?oldid=1223553677) | “This file is licensed under the Creative Commons Attribution 4.0 International license.” | CC BY 4.0 | Yes |
| 16 | `die-shot-hd61700` | [1300914498](https://commons.wikimedia.org/w/index.php?oldid=1300914498) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |
| 17 | `transistor-die-bond-wires` | [1031877435](https://commons.wikimedia.org/w/index.php?oldid=1031877435) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 18 | `fpga-board-redpitaya` | [1094677654](https://commons.wikimedia.org/w/index.php?oldid=1094677654) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 19 | `oscilloscope-probes-pcb` | [1297854339](https://commons.wikimedia.org/w/index.php?oldid=1297854339) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 20 | `die-shot-hd61700-cells` | [1300914514](https://commons.wikimedia.org/w/index.php?oldid=1300914514) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |
| 21 | `pipeline-inspection-robot` | [1091387091](https://commons.wikimedia.org/w/index.php?oldid=1091387091) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |
| 22 | `robot-arm-factory` | [1260441920](https://commons.wikimedia.org/w/index.php?oldid=1260441920) | “This file is licensed under the Creative Commons Attribution 4.0 International license.” | CC BY 4.0 | Yes |
| 23 | `weather-station-alpine` | [971372842](https://commons.wikimedia.org/w/index.php?oldid=971372842) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 24 | `electronics-workbench` | [1298482340](https://commons.wikimedia.org/w/index.php?oldid=1298482340) | “This file is licensed under the Creative Commons Attribution-Share Alike 2.0 Generic license.” “This image, originally posted to Flickr, was reviewed on August 5, 2011 by the administrator or reviewer File Upload Bot (Magnus Manske), who confirmed that it was available on Flickr under the stated license on that date.” | CC BY-SA 2.0 | Yes |
| 25 | `seismometer-lab` | [1252489707](https://commons.wikimedia.org/w/index.php?oldid=1252489707) | “This file is licensed under the Creative Commons Attribution-Share Alike 4.0 International license.” | CC BY-SA 4.0 | Yes |
| 26 | `nist-mems-packaged-chips` | [1139132091](https://commons.wikimedia.org/w/index.php?oldid=1139132091) | “This image is in the public domain in the United States because it is a work of the United States Federal Government, specifically an employee of the National Institute of Standards and Technology, under the terms of Title 17, Chapter 1, Section 105 of the US Code.” | Public domain | Yes |
| 27 | `nist-bicep-readout-chip` | [808194365](https://commons.wikimedia.org/w/index.php?oldid=808194365) | “This image is in the public domain in the United States because it is a work of the United States Federal Government, specifically an employee of the National Institute of Standards and Technology, under the terms of Title 17, Chapter 1, Section 105 of the US Code.” | Public domain | Yes |
| 28 | `streamgage-tohickon-creek` | [1270398284](https://commons.wikimedia.org/w/index.php?oldid=1270398284) | “This file is made available under the Creative Commons CC0 1.0 Universal Public Domain Dedication.” “The person who associated a work with this deed has dedicated the work to the public domain by waiving all of their rights to the work worldwide under copyright law, including all related and neighboring rights, to the extent allowed by law.” | CC0 | Yes |

Notes on the rows:
- U.S. government works: rows 4 and 9 (NASA) cite NASA's media guidelines and state that no NASA affiliation or endorsement is implied; row 10 (NASA/JPL) cites the JPL image use policy; rows 2 and 11 are credited as U.S. government works.
- Row 13 is a drawing published in 1899. Its page also states that the author died in 1934, so it is in the public domain in its country of origin.
- Row 24 was imported from Flickr. The quoted review line confirms the Flickr licence on the review date.

