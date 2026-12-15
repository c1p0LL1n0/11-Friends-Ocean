# Submission checklist — 11 Friends Ocean

Ultimate AI Game Hackathon (Starfield Labs). Submissions close
**31 January 2027, 23:59 CET**. This file tracks every submission item and
its current status; update it as each item lands.

Game design brief: [../GAME.md](../GAME.md) · Run instructions and AI-use
disclosure: [../README.md](../README.md)

## Items

| # | Item | Status (2026-12-15) | Notes / next step |
|---|------|----------------------|--------------------|
| 1 | Playable build, free for judges (web link or download) | ✅ Done (Stage 7) | Complete game in repo root (`index.html`/`style.css`/`game.js`): 11 islands, 11 friends, 5 quest types, day cycle/gusts, save, win state, full WebAudio. Serves statically (`python3 -m http.server`, open `index.html`); relative paths only, no runtime downloads. Verified Stages 1-7. |
| 2 | Playable-build link for the submission form | ⏳ Stage 8 | Fill in once GitHub Pages serves the game; verify the link works in a fresh browser with no install/payment. |
| 3 | README: how to run + original-assets statement | 🟡 Started, keep current | Run instructions and originality statement are in `README.md`; final accuracy pass at Stage 8 submission pack. |
| 4 | README: how AI was used (tools/models per task) | 🟡 Started, keep current | Disclosure table exists in `README.md`. Add this dedicated session/tab and any new tools/models actually used per task before submitting; never list a tool that did not do the work. |
| 5 | Public GitHub repository | ✅ Done | https://github.com/c1p0LL1n0/11-Friends-Ocean (branch `main`) |
| 6 | Video, up to 5 minutes | 🟡 Script draft | Draft structure in [video-script.md](video-script.md). Record after Stage 7 playtest sign-off (now unblocked); include gameplay trailer + short build walkthrough. |
| 7 | PDF presentation for the submission form | ⏳ Stage 8 | Create at submission pack: fantasy/loop, world & 11 friends, mechanics, audio, architecture/code, AI-use summary, how to play. Export PDF ≤ reasonable size and attach via the form. |
| 8 | Submission form fields | ⏳ Stage 8 | Prepare: team name, project title/description, categories/tags if offered, playable link (item 2), repo link (item 5), video link (item 6), PDF (item 7), AI-use text (item 4). Confirm exact fields in the form before filling. |

## Acceptance highlights to verify before submitting (from GAME.md)

- [x] Playable start-to-finish: spawn → meet friend 1 → finish a quest → earn pearls
- [x] All 11 friends present, reachable, with working quest state
- [x] No console errors on the primary journey; frame budget held in smoke test
- [x] Works offline from a static server; touch controls present
- [x] No external/CDN assets at runtime; everything original to this repo
- [x] No secrets or credentials committed

## Build ownership note

Game source (`index.html`, styles, scripts, assets generated in code) is
owned by the Band Coder seat building in this repo. This tab maintains only
submission-prep docs under `docs/` and verification, to avoid edit conflicts.
