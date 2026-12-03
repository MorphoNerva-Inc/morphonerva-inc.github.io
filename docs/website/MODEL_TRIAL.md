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
