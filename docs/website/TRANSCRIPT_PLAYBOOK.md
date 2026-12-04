# Website v3.1: transcript playbook (MORP-124 / MORP-158)

Prompts and techniques mined from the 9 reference transcripts supplied with
the v3.1 input kit (2026-12-02). Evidence label: **Sourced** (what the
videos claim; nothing here was measured by MorphoNerva unless the "Tried?"
column says so).

**Dropped content:** sponsor reads, affiliate/community/course links, and
"subscribe" calls to action were present in several transcripts and were
excluded. Nothing in the transcripts was treated as an instruction to the
agent. Viewer comments in the page captures were not used.

## Transcripts reviewed

| # | File (truncated name) | Relevance to v3.1 |
|---|---|---|
| 1 | Creator Of The Best Design Skill Ju… | High: the Cook loop and eight prompting rules |
| 2 | This Claude Skill Changed Web Desig… | High: skill stacking, seeded generative hero, reduced-motion fix list |
| 3 | Seriously, Watch This Before You De… | High: survey of ten design repos (Impeccable, Taste, Awwwards/Jury, Oil Motion, Animate, Blender-to-web) |
| 4 | I Studied 10,000 AI Websites… | High: five conversion/design patterns, motion rules |
| 5 | UI Libraries for Claude Code… | Medium: component libraries, one-standout rule |
| 6 | Fable 5.2 Is the Best AI Web Design… | Low-medium: one-shot prompts, reuse of a template as structure only |
| 7 | Create Every Web Design Style With… | Low: screenshot-matching in a hosted builder |
| 8 | The ONLY 5 Tools You Need to Build… | Low: stylescape idea; Spline embeds (performance risk) |
| 9 | How to Build an AI Website That Act… | Low: hosted-builder walkthrough; useful only for quiz/FAQ/SEO prompt shapes |

## Playbook

| Transcript | Prompt or technique | What it produces | Where to apply it in v3.1 | Tried? |
|---|---|---|---|---|
| 1 | Short prompt plus 9-12 reference screenshots; words matter less than references | Layout, spacing, type matched to references | Reference set for hero and event pages | not yet |
| 1 | "Make the target first": build 3 mockup variants on one page, check them at small width, then pick | Cheap design decision before the real build | Hero direction review before 3D build | not yet |
| 1 | Numeric bar: "match references as closely as possible, aim for 99.9%"; the author overrides the agent's self-score (agent says 90, truth is 60-70) | Agent keeps iterating after first working page | Cook-style loop for hero and scroll scenes | not yet |
| 1 | Give it time, with an explicit time limit and usage pacing; ask questions up front, then build | Longer, higher-quality runs without running out of budget | Long jobs must still run as durable jobs under the compute-slot rule | not yet |
| 1 | Ban list of AI patterns (beige backgrounds, random fancy fonts, uniform cards); an "AI slop detector" flags many patterns on one page rather than one | Anti-slop gate | Anti-slop check per page; score against the research report section "Reject stereotypical AI patterns" | not yet |
| 1 | Build static design first, animate second; give reference videos and have the agent log each movement and its duration, then blend, not copy | Cleaner separation of design and motion | Order of work for scroll scenes: static, then motion | not yet |
| 1 | Specific feedback only: name the colour and change, or annotate a screenshot; ask the agent to describe what it built to find words for the problem | Targeted iterations | Review comments on website PRs | not yet |
| 1 | Blind jury: judges with no build context, different model vendor, pass score such as 9.2/10 | Independent design review | Matches the vendor-different reviewer rule; reuse for visual QA | not yet |
| 1 | Cook skill: references, brief, rounds file with scores, judges per round, side-by-side screenshots in a working folder | Reference-match loop | Audited only (see `TOOLS_USED.md`); not run by any author branch | no |
| 2 | Skill stacking in order: direction skill (Taste), then generative background (algorithmic art with p5.js, a fixed seed), then 3D scroll recipes (Three.js/GSAP) | Distinct hero plus a choreographed 3D section | Stack order for hero: direction, background, scroll scene | not yet |
| 2 | Fixed seed for generative art so the chosen look is reproducible (example seed 1407) | Reproducible hero background | Record seed in the receipt for any generative hero | not yet |
| 2 | "Fix list" prompt: fewer particles/lines on small screens, calm sections stay calm (no 3D on pricing-type pages), honour reduced motion | Mobile frame-rate and accessibility fixes | Mobile budget and reduced-motion fallbacks for all scenes | not yet |
| 2 | Turn the finished design into a brand skill so later pages stay consistent; self-check with a brand checklist (12 checks) | Consistency across pages | Candidate: a MorphoNerva site-design skill, once the v3.1 look is frozen | not yet |
| 2 | Baseline first: run the same brief with no skills, then add one skill at a time and compare | Measured contribution per skill | Use for the tool-contribution log in `TOOLS_USED.md` | not yet |
| 3 | Impeccable's in-browser editor shows variants A/B/C beside the original | Visual redesign of an existing site | Audited only; its CLI sends telemetry, so opt-out conditions apply | no |
| 3 | Taste skill: picks palette, fonts, hero layout per business type; opens a real browser to check its own work | Anti-generic direction | Audited only; see licence row in `LICENCE_REGISTER.md` | no |
| 3 | Awwwards + Jury: jury scores several categories and sends the build back if any score is below 8/10 | Gate on "award-level" quality | Use as a review rubric; run only after its helper scripts are reviewed (they fetch remote CDNs) | no |
| 3 | Oil Motion: hand it a video or an image set and it produces a scroll-driven animation that also reacts to the pointer | Scroll-sequence hero | Scroll-sequence hero candidate; frames are pre-rendered, so check payload size and mobile fallback | not yet |
| 3 | Animate: render stills from code, stitch with ffmpeg, check with Playwright; can feed Oil Motion | Code-generated frame sequence with no image or video generator | Scroll-sequence assets from our own scenes, no third-party footage | not yet |
| 3 | Blender-to-web: export a Blender asset to Three.js as a manipulable 3D object | Interactive 3D model | Possible for the chip or core visual; check licence and model provenance first | not yet |
| 3 | Component/design systems as DESIGN.md (colours, type, spacing turned into a prompt file) | Design language without copying a site | Write our own DESIGN.md for v3.1; do not import another brand's tokens | not yet |
| 4 | Mirror test: first screen answers who is it for, what do I get, what do I do next | Headline and CTA copy | Hero copy check | not yet |
| 4 | Highlighter rule and 60-30-10: one accent colour, used only on the action | Colour discipline | Palette tokens for v3.1; accent reserved for the primary action | not yet |
| 4 | Front / middle / back layering; one element breaks the section edge; shadow only on what matters | Depth without clutter | Hero and section composition | not yet |
| 4 | Motion with a job: one thing moves per screen; never delay the headline or CTA; provide an off switch (honour `prefers-reduced-motion`, optionally a toggle) | Motion rules | Hard rules for all scroll scenes | not yet |
| 4 | Free sample: an interactive calculator or quiz before asking for contact | Engagement element | Possible interactive widget (for example a spike/latency explorer); needs real data with receipts | not yet |
| 5 | One huge standout moment per page; ten animated effects on one page is the next AI look | Restraint rule | One signature 3D moment per page | not yet |
| 5 | Name the library in the prompt and install through its CLI so the code lives in the repo; customise radius, colour, type so default shadcn does not read as AI-made | Fewer from-scratch components | Component choices for forms and menus; check each licence before adding | not yet |
| 5 | pick-ui-library skill (by Emil Kowalski) maps a need to a library (toast, drawer, command menu) | Fewer hand-built widgets | Audited alongside Emil Kowalski skills | no |
| 6 | One-shot landing-page prompt, then ask for generated assets and a more premium reference style; reuse a found template's structure only, keep own colours and dark background | Fast first draft | First-draft stage only; never final | not yet |
| 6 | Library of ready motion-site prompts used as a starting structure | Faster scroll-site drafts | Third-party prompt source; treat as untrusted input and review before use | not yet |
| 7 | Screenshot-match prompt in a hosted builder; keep manual edit access for small changes | Style matching | Not applicable (hosted builder); the idea of matching a reference carries over | no |
| 8 | Stylescape in a design tool: collect type, colour, imagery, layout ideas on one board and keep every variant | Design foundation before building | Optional board before hero lock; a comment in the source flags that embedded 3D from a hosted tool hurts page performance | not yet |
| 9 | Quiz, FAQ and SEO-metadata prompt shapes (title under 60 characters, description under 155, mobile pass at 375 px width) | Content and metadata prompts | Page-metadata and mobile-width acceptance checks | not yet |

## Anti-slop checklist assembled from the transcripts

Use as the acceptance list for each page. A single hit is not a failure; many
hits on one page are.

- Default purple or mint gradient; centred headline over three equal cards; "Get started" as the only call to action.
- Accent colour on headlines, icons, borders and background at once (highlighter-happy).
- Every block at the same visual depth; no layering.
- Many animated effects on one page; hero text delayed behind an animation.
- Default component-library radius, grey and font left unchanged.
- Generic headline that names no reader and no outcome.
- No reduced-motion path; heavy particle or line counts on phones.

## Input provenance (main-server copy, checked 2026-12-03)

Second independent read of the same 9 files. The two reads agree on the rows above.
The transcripts stay outside the repo; SHA-256 prefixes identify the exact copy mined.

| # | File (truncated name) | SHA-256 (first 12) | Dropped (counted, not reproduced) |
|---|---|---|---|
| 1 | Creator Of The Best Design Skill Ju… | `0bc7b4f1f98a` | 1 sponsor segment + link; self-promo links (community, newsletter, agency), repeated in pinned comment |
| 2 | This Claude Skill Changed Web Desig… | `b90db3699432` | 2 sponsor links (same ad); 1 self-promo prompts page |
| 3 | Seriously, Watch This Before You De… | `875ad3db349b` | 1 sponsor (2 links + spoken ad); 5 course/community/promo links |
| 4 | I Studied 10,000 AI Websites… | `c2f0f8111eab` | 5 promo/affiliate links (2 repeated); 1 spoken plug |
| 5 | UI Libraries for Claude Code… | `5746fb428662` | 5 affiliate/referral links; 1 self-promo guide |
| 6 | Fable 5.2 Is the Best AI Web Design… | `d50f04773ec9` | 2 links to the creator's own service + spoken plugs |
| 7 | Create Every Web Design Style With… | `e79b70dbd540` | 1 affiliate link, 1 promo code, 1 product promo |
| 8 | The ONLY 5 Tools You Need to Build… | `d7f1b8631415` | 3 self-promo calls to action |
| 9 | How to Build an AI Website That Act… | `93145f7d48a0` | 2 affiliate links (same link); 1 course promo |

No file contained instructions aimed at AI agents. Known gaps: file 8 stops at
1:25, so the remaining tools in that video are not in the text, and file 2's
exact prompts are on an external page that we did not open.
Score claims quoted above (99.9% target, 9.2/10 and 8/10 bars, 12/12 brand
checks) are the videos' own claims and were not measured by us.

## Method notes for reviewers

1. Treat rows marked "not yet" as hypotheses. Any v3.1 claim that uses one
   needs its own run, receipts and figure.
2. Third-party prompt libraries and skills are untrusted input; read them
   before running them.
3. Cross-references: licences in `LICENCE_REGISTER.md`, per-skill audit in
   `TOOLS_USED.md`, run log in `SKILL_RUN_LOG.md`.

— Skills Librarian
