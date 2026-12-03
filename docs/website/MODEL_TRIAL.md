# MORP-122 Model Trial: 3D hero candidates

Record of hero candidates built from the same 3D Hero fixture. One section per candidate.

## Candidate: Codex / GPT

| Field | Value |
|---|---|
| Model | Codex / GPT |
| Component | `src/components/heroes/HeroCodex.tsx` |
| Preview route | `/trial/codex/` |
| PR | #16 (head `e062b24`) |
| Concept | Cinematic "living silicon": instanced core tiles, pointer response, emissive packet bursts, bloom |
| Controls | Pause/Play, Trigger burst; reduced-motion honoured; zero-JS fallback |
| Disclosure shown | "Illustration: simulated event-driven activity. Not measured data." |
| Build | `npm run build` passes (10 pages); `npx tsc --noEmit` passes (author-reported) |
| Known warnings | Large lazy-loaded R3F chunk; Three.js CommonJS deprecation warning |
| Blind-jury score | Not yet scored |

Capture: `trial/codex-1440x900.png` (headless Chrome, software GL, 1440x900, desktop, first frame after load).

![Codex hero candidate, 1440x900](trial/codex-1440x900.png)

*Caption: Codex candidate at desktop width; evidence label: illustration, simulated, not measured.*

Integrator notes (capture only, no jury result):
- Headline wraps to four lines at 1440 px; the tile field is clearly secondary to the text on the left.
- Header logo image shows a broken-image icon in the local preview; likely a base-path issue in preview, not checked against the deployed site.
- Burst/packet state was not visible in the single captured frame; bursts need a separate capture.

## Comparison

Other candidates are not yet in this record, so no comparison is possible. Add one section per candidate above and a score table here after the blind jury.

## Candidate: Claude

| Field | Value |
|---|---|
| Model | Claude Opus 5.5 (`claude-opus-5-5`), Claude Code harness, reasoning effort low |
| Component | `HeroClaude` (Art Direction #2: editorial technical drawing of a stylised tile array, 16° telephoto) |
| Preview route | `/trial/claude/` |
| PR | #19 (head `0b75a5f`) |
| Rendering | Custom GLSL tiles, floor, gridlines, wavefront rings; bloom, depth of field, tone mapping, grain, vignette; GSAP ScrollTrigger orbit (isometric, raking, plan) |
| Controls | Pause/Play, Burst; click/drag adds an event; reduced motion gives a static frame; SVG poster without JS/WebGL |
| Mobile tier | 18x18 array, DPR <= 1.25, no depth of field |
| Disclosure shown | "Not measured data" label |
| Also in PR | `AmbientFieldScene` shader, variants lattice (About), converge (Collaborate), beacon (Contact) |
| Build | `npm run build` and `tsc --noEmit` pass (author-reported); scene chunk 104 KB gzip, shared three chunk 184 KB gzip |
| Effort | One pass plus one fix round; about 50 min wall time |
| Known limits | Mobile legend overlaps the die; a few lattice edges end at cell borders; not integrated into Home |
| Blind-jury score | Not yet scored (author is Claude; design PASS and scoring must come from a different vendor) |

Captures: `design/trial/claude/` (desktop p0/p1/p2, burst, mobile, reduced motion, six ambient stills). Scroll recording (17.7 s, seed 126, headless Chrome, software WebGL) is attached to MORP-126.

*Evidence label: illustration, simulated, not measured.*

## Gemini leg: not tested (needs spend)

Date: 2026-12-03. Harness: Antigravity (`agy`), model `gemini-4-hydrogen-high`. Both runs failed before producing any output: the first because the configured model was not offered by the runtime, the second with `RESOURCE_EXHAUSTED (429): Individual quota reached`, reset in about 122 hours. No paid plan or credits were bought, per the trial rules. Result: not tested, no score. Re-run the leg if quota returns before the final jury, using the same fixture and brief as the other legs.
## Candidate: Art Direction #1 (cinematic, scroll-choreographed)

| Field | Value |
|---|---|
| Model | Claude Sonnet 5.5 (`claude-sonnet-5-5`), Claude Code harness |
| Component | `HeroAd1` (`src/components/heroes/HeroAd1.tsx`, scene `ad1/FieldScene.tsx`) |
| Preview route | `/trial/ad1/` (trial route, removed before go-live) |
| Concept | One GPU point field re-arranged by scroll through four chapters: rest, event streams, converging aperture, sparse lattice. Giant chapter type ("Nothing changed." / "Something did." / "Only that part computes.") resolves into the headline and calls to action. Camera dolly plus pointer parallax. |
| Rendering | Custom GLSL point shader (layouts blended in the vertex shader, comet-trail event windows), bloom, vignette, ACES tone mapping. Palette: ink on near-black with a single amber signal. |
| Tiers | Desktop 26k points + bloom; mobile 7k points, DPR <= 1.25, no post-processing; reduced motion and no-WebGL get the SVG poster and the final copy, no pinning; Pause/Play control; 3D chunk lazy-loaded |
| Disclosure shown | "Illustration: simulated event-driven activity. Not measured data." |
| New dependencies / assets | None (reuses existing `three`, R3F, postprocessing, GSAP). No images. |
| Build | `npm run build` and `npx tsc --noEmit` pass |
| Known limits | Captured under software WebGL, so frame rate in the recording is not representative; chapter copy is hidden from the accessibility tree by design (the h1 carries the meaning). |
| Blind-jury score | Not yet scored (author is Claude; scoring must come from a different vendor) |

### Anti-pattern self-check (`deep-research-report.md`, "Reject stereotypical AI patterns")

| Pattern | Result |
|---|---|
| Generic centred gradient hero | Pass: left-aligned oversized type over a full-bleed field, no gradient |
| Random glassmorphism | Pass: none |
| Interchangeable three-card sections | Pass: none in the hero |
| Excessive rounded containers | Pass: square buttons, no cards |
| Arbitrary purple/cyan glow | Pass: one amber signal on ink; bloom limited to event points |
| Fake dashboards | Pass: none |
| Repeated entrance fades | Pass: one chapter transition tied to scroll, not per-element fades |
| Stock "AI brain" imagery | Pass: none |
| Meaningless animated particles | Partial: the field is particles, but dim dots are idle units and only event points light up; the lit fraction is the message. Needs jury judgement |
| Placeholder testimonials / decorative graphs | Pass: none |

Captures and recordings: `C:\MorphoNerva\website_previews\v3.1-ad13\rec\` (`ad1-*`).

*Evidence label: illustration, simulated, not measured.*

## Candidate: Art Direction #3 (restrained scientific-editorial)

| Field | Value |
|---|---|
| Model | Claude Sonnet 5.5 (`claude-sonnet-5-5`), Claude Code harness |
| Component | `HeroAd3` (`src/components/heroes/HeroAd3.tsx`, scene `ad3/RasterScene.tsx`, data `ad3/rasterData.ts`) |
| Preview route | `/trial/ad3/` (trial route, removed before go-live) |
| Concept | One honest figure instead of an effect: the same synthetic stimulus (a bump sweeping across 40 channels for 150 ticks, seed 3303) sampled by a clocked system (every sample) and an event-driven one (only samples that changed by more than 0.05). Scroll sweeps time, hover scrubs it. The caption counts are computed from the plotted data. |
| Rendering | Orthographic R3F instanced quads, flat, no post-processing. Paper ground, ink type, one vermilion mark. |
| Tiers | No JS / no WebGL / reduced motion: complete server-rendered SVG figure, all copy and links; mobile DPR <= 1.5 and shorter figure; offscreen pause |
| Disclosure shown | "Illustration: synthetic stimulus. Not measured data. Not a hardware result." The percentage in the caption is a property of the synthetic stimulus and threshold, not a claim about any device. |
| New dependencies / assets | None |
| Build | `npm run build` and `npx tsc --noEmit` pass |
| Known limits | The 20% event share is a function of the chosen stimulus and threshold; it must not be quoted as a hardware or workload result. Recording made under software WebGL. |
| Blind-jury score | Not yet scored |

### Anti-pattern self-check

| Pattern | Result |
|---|---|
| Generic centred gradient hero | Pass: asymmetric two-column editorial layout, flat paper ground |
| Random glassmorphism / rounded containers / cards | Pass: hairline rules only |
| Arbitrary purple/cyan glow | Pass: no glow, one vermilion mark |
| Fake dashboards / decorative graphs | Pass: the figure is the content; axes, caption, seed and threshold are stated and every count is computed from the plotted data |
| Repeated entrance fades | Pass: none; only time sweep tied to scroll |
| Meaningless particles / stock imagery | Pass: none |

Captures and recordings: `C:\MorphoNerva\website_previews\v3.1-ad13\rec\` (`ad3-*`).

*Evidence label: illustration, synthetic stimulus, not measured.*
