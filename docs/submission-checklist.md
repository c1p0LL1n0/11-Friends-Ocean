# Submission checklist — 11 Friends Ocean

Ultimate AI Game Hackathon (Starfield Labs). Submissions close
**31 January 2027, 23:59 CET**. This file tracks every submission item and
its current status; update it as each item lands.

Game design brief: [../GAME.md](../GAME.md) · Run instructions and AI-use
disclosure: [../README.md](../README.md)

## Items

| # | Item | Status (2026-12-15) | Notes / next step |
|---|------|----------------------|--------------------|
| 1 | Playable build, free for judges (web link or download) | ⏳ Not started | Repo currently contains only docs (`fa8d30a` + this checklist). Build must serve statically from the repo folder (`python3 -m http.server`, open `index.html`, GitHub Pages-compatible relative paths, no runtime downloads). Owner: Band Coder seat. |
| 2 | Playable-build link for the submission form | ⏳ Pending build | Fill in once GitHub Pages (or another static host) serves the game; verify the link works in a fresh browser with no install/payment. |
| 3 | README: how to run + original-assets statement | ✅ Skeleton in place | Run instructions and originality statement are in `README.md`; keep them accurate at every build freeze and update packaging instructions when the build lands. |
| 4 | README: how AI was used (tools/models per task) | 🟡 Started, keep current | Disclosure table exists in `README.md`. Add this dedicated session/tab and any new tools/models actually used per task before submitting; never list a tool that did not do the work. |
| 5 | Public GitHub repository | ✅ Done | https://github.com/c1p0LL1n0/11-Friends-Ocean (branch `main`) |
| 6 | Video, up to 5 minutes | 🟡 Script draft | Draft structure in [video-script.md](video-script.md). Record only after the build is playable start-to-finish; include gameplay trailer + short build walkthrough. |
| 7 | PDF presentation for the submission form | ⏳ Not started | Create after the build lands: fantasy/loop, world & 11 friends, mechanics, audio, architecture/code, AI-use summary, how to play. Export PDF ≤ reasonable size and attach via the form. |
| 8 | Submission form fields | ⏳ Pending | Prepare: team name, project title/description, categories/tags if offered, playable link (item 2), repo link (item 5), video link (item 6), PDF (item 7), AI-use text (item 4). Confirm exact fields in the form before filling. |

## Acceptance highlights to verify before submitting (from GAME.md)

- [ ] Playable start-to-finish: spawn → meet friend 1 → finish a quest → earn pearls
- [ ] All 11 friends present, reachable, with working quest state
- [ ] No console errors on the primary journey; frame budget held in smoke test
- [ ] Works offline from a static server; touch controls present
- [ ] No external/CDN assets at runtime; everything original to this repo
- [ ] No secrets or credentials committed

## Build ownership note

Game source (`index.html`, styles, scripts, assets generated in code) is
owned by the Band Coder seat building in this repo. This tab maintains only
submission-prep docs under `docs/` and verification, to avoid edit conflicts.
