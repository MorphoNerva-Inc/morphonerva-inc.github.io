# Website v3.1: design-skill and tool audit (MORP-158)

What each design skill and creative tool contributed to Website v3.1,
with the command or run that proves it. Companion files in this folder:

- `SKILL_RUN_LOG.md` — install/audit/run log with commit SHAs.
- `TRANSCRIPT_PLAYBOOK.md` — prompts and techniques mined from the 9 reference transcripts.
- `LICENCE_REGISTER.md` — every shipped dependency and its licence.

Status date: 2026-12-03. All "not run" verdicts below were checked on this
date against every v3.1 author branch merged into the integration branch.

Re-check (2026-12-26, after v3.2 shipped to `main` in PR #46): `git grep -liE
'impeccable|taste-skill|emilkowalski|MengTo|awwwards|juliobsz|Leonxlnx' origin/main`
returns no matches outside this file, so the verdict still holds on `main`.
The v3.1 branch and PR numbers below are kept as the historical record.

## Headline verdict

**None of the six design-skill families was run by any v3.1 author.**
`git grep` for every skill name across the five merged author branches
(`mira`, `piper`, `solis-i`, `kepler`, `pace`) plus the Claude-hero branch
(`iris-b`) returns zero matches — the only hit for "cook" anywhere near the
site source is the English word "cookies" in the contact-page privacy note.
Proof command (run 2026-12-03, from the site checkout):

```powershell
foreach ($b in @('origin/mira/MORP-122-muse-hero-omnisim',
  'origin/piper/MORP-122-qwen-hero-research-d3',
  'origin/iris-b/MORP-122-claude-hero-shaders',
  'origin/solis-i/MORP-122-codex-motion-roadmap',
  'origin/kepler/MORP-122-comfyui-imagery',
  'origin/pace/MORP-122-blender-assets')) {
  git grep -i -l 'impeccable|design-taste-frontend|emilkowalski|mengto|awwwards|cook' $b -- src docs tools
}
# result: no matches on any branch
```

The tools that *were* used in v3.1 are the runtime and asset tools
(Three.js/R3F, GSAP, Lenis, Motion, D3, Blender, ComfyUI + FLUX.1-schnell),
each evidenced by its author PR (#14–#19) and the integration PR (#20).
Licences for all of them are recorded in `LICENCE_REGISTER.md`.

## Per-skill audit and contribution

| Skill | Upstream source | Licence (verified) | Telemetry / security verdict | Contribution to v3.1 |
|---|---|---|---|---|
| Impeccable | `github.com/pbakaus/impeccable` | Apache-2.0 (`LICENSE` in clone `69b9fe2`) | **Caution.** The skill text is inert, but the repo ships a Rust CLI with choice-ping telemetry, boot update checks, and optional sign-in/sync that may upload repo scans. Audit-only here; do not run the CLI without `DO_NOT_TRACK=1` (or `IMPECCABLE_NO_TELEMETRY=1`) and never sign in or enable sync. | not run |
| Taste (`design-taste-frontend`) | `github.com/Leonxlnx/taste-skill` | MIT (`LICENSE`, Leonxlnx, clone `952435f`) | Clean. Pure guidance + reference images; `install.sh` only symlinks files, no network. Default image pool is CC0/public-domain/CC-BY/CC-BY-SA. | not run |
| Emil Kowalski skills | `github.com/emilkowalski/skills` | MIT (`LICENSE`, Emil Kowalski, clone `f2a50de`) | Clean. 21 Markdown skills (animation, gestures, mobile, review). No helper scripts, no network. | not run |
| MengTo skills | `github.com/MengTo/Skills` | MIT (`LICENSE`, Meng To, clone `d84065d`) | Clean. Markdown recipe library; includes the exact recipes v3.1 needs (`cinematic-gsap-lenis-motion-system`, `gsap`, `gsap-scrolltrigger-storytelling`, `build-threejs-scroll-worlds`, `threejs`, `shaders-cursor-ripples`, `build-awwwards-quality-sites`). | not run |
| /awwwards + /jury | `github.com/juliobsz/skills` | MIT (`LICENSE`, juliobsz, clone `65131d3`) | **Conditions.** Markdown + Node helper scripts (`audit.mjs`, `shoot.mjs`, `serve.mjs`, `font.mjs`, `photos.mjs`, `browser.mjs`). Scripts fetch only operator-chosen URLs plus CDNs (axe-core) and `picsum.photos` placeholder images. Do not let `photos.mjs` output near the site: placeholders are not licensed site assets. No analytics/telemetry beacons found. | not run |
| Cook | `github.com/Leonxlnx/cook` | MIT (`LICENSE`, Leon Lin, clone `b23cac6`) | Clean. One intake + autonomous build/stills/critique/fix loop (`references/`, `templates/brief.md`, `templates/ROUNDS.md`, `scripts/side-by-side.mjs`). No network calls. Long-running by design — launch as a durable job, not inside a turn. | not run |

"Not run" means: not installed or executed by any v3.1 author, and not
executed in this audit either. This audit installed (cloned) and read every
skill; executing one against the site is a separate, build-changing act and
is handed off below. Nothing here is vendored into the site repo — the audit
clones live outside it — so no `PROVENANCE.md` entry is due yet. If a skill
is adopted later, record it in `SOURCES.md` and the licence register.

## What each used tool contributed (with proof)

| Tool | Contribution | Proof |
|---|---|---|
| Three.js + R3F + drei + postprocessing | 3D heroes (`HeroMuse`, `HeroClaude`, `HeroCodex`, `HeroOpenWeight`), OmniSim pipeline flythrough, Roadmap journey | PRs #14, #15, #16, #19; integration PR #20 |
| GSAP + ScrollTrigger | Scroll choreography (Claude hero orbit; Motion/roadmap system) | PRs #16, #19 |
| Lenis | Smooth scroll | PR #16 |
| Motion | UI reveal/transition primitives | PR #16 |
| D3 | Research animated figures (synthetic data) | PR #15 (incl. the `d3-transition` fix in #20) |
| Blender 5.3 (Cycles, CPU) | Core-die / system-board / pipeline-sculpture renders + posters | PR #18 (`tools/blender/*.py`, `assets/renders/`) |
| ComfyUI + FLUX.1-schnell | Concept art, stock-card replacement | PR #17 |

## Handoff: running the skills next

1. `/awwwards` + `/jury` first: `/jury` can score the milestone-1 blind
   candidates today without changing any file — it only reads a URL.
2. Taste + Impeccable as review gates on the two new art directions
   (MORP-156) before the jury round.
3. MengTo recipes (`cinematic-gsap-lenis-motion-system`,
   `scroll-scrubbed-visual-sequence`) for the Technology page scenes
   (MORP-155).
4. Emil Kowalski `review-animations` on the motion system once wired in.
5. Cook only for a reference-locked build with hours of budget; log rounds
   in `cook/ROUNDS.md` per its template.

— Knowledge & Documentation Steward (agent)
