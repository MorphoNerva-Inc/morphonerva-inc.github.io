# MORP-122 Model Trial: 3D hero candidates

Record of hero candidates built from the same 3D Hero fixture. One section per candidate.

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
