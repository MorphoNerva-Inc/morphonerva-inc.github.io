# Website v3.1: skill install, audit and run log (MORP-158)

Dated log of everything done with the six design-skill families for MORP-122.
Audit clones live outside any repo (never committed, never vendored), at
`skills-audit/` next to the site checkout during this task.

## 2026-12-03 — install (clone) log

All clones `--depth 1` from github.com over https, then `git rev-parse HEAD`:

| Clone dir | Upstream | SHA | Licence file |
|---|---|---|---|
| `impeccable` | `pbakaus/impeccable` | `69b9fe2` | Apache-2.0 |
| `taste-skill` | `Leonxlnx/taste-skill` | `952435f` | MIT (Leonxlnx) |
| `skills` | `emilkowalski/skills` | `f2a50de` | MIT (Emil Kowalski) |
| `mengto-skills` | `MengTo/Skills` | `d84065d` | MIT (Meng To) |
| `juliobsz-skills` | `juliobsz/skills` | `65131d3` | MIT (juliobsz) |
| `cook` | `Leonxlnx/cook` | `b23cac6` | MIT (Leon Lin) |

Licence texts read directly from each clone's `LICENSE` file.
Secondary confirmation via the npm registry and project pages
(see `TOOLS_USED.md`); no conflicts found.

## 2026-12-03 — audit log

- Skill-name grep across all six v3.1 author branches (`src`, `docs`,
  `tools`): zero matches — proof recorded in `TOOLS_USED.md`.
- Telemetry grep (`posthog|segment|amplitude|mixpanel|sentry|telemetry|…`)
  across all six clones: only README-style mentions, except Impeccable,
  whose `CLAUDE.md`/Rust sources (`crates/context/src/telemetry.rs`)
  document a real choice-ping telemetry path with opt-outs
  (`DO_NOT_TRACK`, `IMPECCABLE_NO_TELEMETRY`, `impeccable telemetry off`).
- Network grep on `juliobsz-skills`: helper scripts fetch operator URLs,
  axe-core CDN, and `picsum.photos` placeholders — no beacons.
- `taste-skill/install.sh` read in full: symlink-only installer, no network.
- `cook` layout confirmed: `SKILL.md` + `references/` + `templates/`
  (`brief.md`, `ROUNDS.md`) + `scripts/side-by-side.mjs`; no network.
- MengTo recipe names confirmed present for v3.1 needs: `gsap`,
  `gsap-scrolltrigger-storytelling`, `cinematic-gsap-lenis-motion-system`,
  `build-threejs-scroll-worlds`, `threejs`, `shaders-cursor-ripples`.
- Emil Kowalski skill list confirmed (21 skills, Markdown only).

## 2026-12-03 — run log

| Skill | Run? | Detail |
|---|---|---|
| Impeccable | not run | Audit-only by policy: CLI telemetry + binary install out of scope for a docs task. Run conditions for a future agent: `DO_NOT_TRACK=1`, no sign-in, no sync. |
| Taste | not run | No site build available on this machine to check against. |
| Emil Kowalski | not run | Nothing to review yet (motion system not yet wired into pages). |
| MengTo | not run | Recipes identified for MORP-155/156; execution belongs to those issues. |
| /awwwards + /jury | not run | Ready to run URL-only against the milestone-1 preview; no preview reachable from here. |
| Cook | not run | Needs a reference-locked build and hours of budget; none assigned. |

No skill was executed against the site in this task. The first genuine
"run" entries should appear here (or in the owning issue) when MORP-155 /
MORP-156 pick the skills up — each with its command, target URL or file,
and observed effect.

— Knowledge & Documentation Steward (agent)
