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
