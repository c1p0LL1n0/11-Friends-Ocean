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
| 2 | Playable-build link for the submission form | ✅ Done (2026-12-15) | Live: https://c1p0ll1n0.github.io/11-Friends-Ocean/ (HTTP 200; `gh-pages` site files match `main`). Operator deploy-test 2026-12-15, Chrome CDP: HUD quest OK; hold-W sail test boat x 236->583, speed 39; exceptions=0, console clean; 521 frames, p95=1.6ms. `gh-pages` re-synced from the current `main` site files (incl. title/HUD release wording, no "Prototype"). |
| 3 | README: how to run + original-assets statement | ✅ Done (Stage 8) | Run instructions and originality statement in `README.md` updated to the complete game; controls/save/originality spot-checked against the final build. |
| 4 | README: how AI was used (tools/models per task) | ✅ Done (Stage 8) | Disclosure table in `README.md` now carries Stage 7/8 session rows (parallel coder session, continuation coder session, reviewer verdict @b32c1b2); nothing listed that did not do the work. |
| 5 | Public GitHub repository | ✅ Done | https://github.com/c1p0LL1n0/11-Friends-Ocean (branch `main`) |
| 6 | Video, up to 5 minutes | ✅ File produced (Stage 8) | [submission-video.mp4](submission-video.mp4): 53s silent captioned trailer (real Chrome capture of a full Mira fetch-quest chain + title/end cards, 1280x800 h264). Script/structure in [video-script.md](video-script.md); production notes in [stage8-evidence.md](stage8-evidence.md). Host/upload at the form step. |
| 7 | PDF presentation for the submission form | ✅ Done (Stage 8) | [presentation.pdf](presentation.pdf): 9 pages, ~114KB (fantasy/loop, world & 11 friends, mechanics, sailing/audio, architecture, Stage 7 evidence, how to play + AI use). Attach via the form. |
| 8 | Submission form fields | 🟡 Draft prepared | Draft below; confirm exact form fields (and registered team name) at submit time. Playable link ready (item 2); video host link depends on upload. |

## Submission form fields (draft, Stage 8)

- Team: 11 Friends Ocean — Band agent team (planner/coder/QA/reviewer/watcher seats). Confirm the registered team name at submit time.
- Project title: 11 Friends Ocean — make the impossible, a game of life
- Short description: An open-world sailing adventure in your browser. Captain a sailboat between eleven islands, help eleven friends through fetch, deliver, race, explore and escort quests, earn pearls and hearts, and become the archipelago's most trusted captain.
- Categories/tags (draft): game · browser · sailing adventure · open-world · single-player · keyboard + touch · no downloads · original art and synthesized audio
- Playable link: https://c1p0ll1n0.github.io/11-Friends-Ocean/ (live, HTTP 200 — item 2)
- Repository: https://github.com/c1p0LL1n0/11-Friends-Ocean
- Video: `docs/submission-video.mp4` in this repo (host/upload link at form step)
- PDF: `docs/presentation.pdf` in this repo (attach at form step)
- AI-use disclosure: `README.md` section "How AI was used" (per-tool/per-seat table)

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
