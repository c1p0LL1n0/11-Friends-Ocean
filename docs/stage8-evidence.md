# Stage 8 evidence — submission pack

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Base: Stage 7 freeze `b32c1b2` (verifier-accepted, task #23) · Scope per estimate.agentic#STAGE8 + task #24.

## Artifacts produced
1. **GitHub Pages site branch** `origin/gh-pages@30d854f` — minimal tree
   (`index.html`/`style.css`/`game.js`/`README.md`) byte-identical to the
   `b32c1b2` game. Intended URL: https://c1p0ll1n0.github.io/11-Friends-Ocean/
   **Enable step (owner/planner, ~1 min):** repo Settings -> Pages ->
   Deploy from a branch -> `gh-pages` -> `/ (root)` -> Save. Coder seat has
   no `gh` CLI and no GitHub token in env (checked present/absent only);
   Pages API returned 404 (not yet enabled) at pack time. After enabling,
   verify the URL in a fresh browser (script/style/game all relative, so
   no path fixes are needed).
2. **PDF presentation** `docs/presentation.pdf` — 9 pages, ~114 KB,
   generated programmatically (fpdf2) from the shipped data: title +
   gameplay screenshot, fantasy/loop, friends table (names/isles/quest
   types/rewards, quest pearls total 114), quest systems, sailing/controls
   and Stage 7 balance anchors, presentation/audio, architecture and
   gated-build discipline, Stage 7 playtest evidence with honest limits,
   how to play + AI-use summary. Render-checked page 1 via LibreOffice PNG.
3. **Video** `docs/submission-video.mp4` — 52.7s, 1280x800 h264 yuv420p,
   ~4.2 MB, **silent with burned-in captions** (no narration track).
   Real headless-Chrome CDP screencast of one continuous Mira fetch-quest
   chain (spawn -> dock -> accept -> 3 Moon Pearls -> finish +10 pearls/
   +1 heart -> free sail east), with title/end cards; captions keyed to
   capture phases. Spot-checked extracted frames (title + gameplay).
   This is a trailer cut of `docs/video-script.md`, **not** the full
   ~4:30 narrated walkthrough (tour/controls/build segments not recorded).
4. **Docs finalization** — `docs/submission-checklist.md` items 2/3/4/6/7/8
   updated to truth-at-pack + a drafted submission-form-fields section;
   `README.md` AI-use table completed with Stage 7/8 session rows and the
   submission mini-checklist ticked for produced artifacts;
   `docs/video-script.md` gained the produced-cut note.

## Checks run by coder (2026-12-15, this machine)
- `node --check game.js` PASS (game.js untouched in Stage 8; md5 same as
  Stage 7 freeze). Stage 7 smokes S1-S6 + probeB + stage7-smoke re-verified
  exit 0 on `b32c1b2` immediately before this pack (see stage7-evidence).
- PDF: generator exit 0; output valid (%EOF, 9 pages), page-1 PNG inspected.
- Video: capture script exit 0 after one harness retry (first attempt's
  direct course to Moon Pearl 1 hit Mira's Isle shore - autopilot defect,
  fixed with a north-of-isle via point; game code unchanged). ffmpeg encode
  exit 0; ffprobe-equivalent duration 00:00:52.67 (<= 5:00 cap).
- Pages branch: push exit 0; served-files identity vs `b32c1b2` by branch
  construction (copied from that tree). Live URL **not** verified (404
  until owner enables - labelled, not claimed).

## Not run / partial (honest)
- Pages enable + fresh-browser verification of the live URL: PENDING
  owner/planner settings action (branch ready, tokenless coder seat).
- Full narrated ~4:30 walkthrough video: NOT produced (silent 53s
  captioned trailer instead; no TTS/ffmpeg-native tooling on seat beyond
  the proven capture+encode path, and no human voice available).
- Video hosting/upload link and form submission itself: at submit step
  (deadline 2027-01-31); repo-local files are the artifacts of record here.
- Stage 9 (post-submission visual upgrade) untouched, per planner freeze.

## Post-freeze deploy fix (2026-12-15, operator deploy-test)

- Live check: https://c1p0ll1n0.github.io/11-Friends-Ocean/ HTTP 200
  (Pages enabled by owner; supersedes the pending notes above).
  Chrome CDP: HUD quest OK; hold-W sail test boat x 236->583, speed 39;
  exceptions=0, console clean; 521 frames, p95=1.6ms.
- Cosmetic defect found live: `<title>` "Increment 1 prototype" and HUD
  badge "Prototype 1" on the complete game. Fixed in `index.html` only
  (release title wording; badge removed) — `game.js`/`style.css` untouched.
- `docs/submission-checklist.md` item 2 marked Done with the deploy-test
  evidence above; `README.md` submission mini-checklist ticked (the stale
  Pages-pending wording flagged non-blocking at the Stage 8 verdict).
- `gh-pages` site files re-synced from the fixed `main` tree and pushed
  (see commit trail); live URL re-verified after the push.
