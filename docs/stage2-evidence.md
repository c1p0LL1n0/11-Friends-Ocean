# Stage 2 evidence — complete world to 11 islands

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: frozen Stage 1 `2d383d5` · Scope per DSL Stage 2 (lines 68-72) + task #5.

## What changed
- `game.js` only (plus this evidence + `docs/stage2-smoke.js`):
  - 8 new data-driven `islands[]` entries (`coral-atoll`, `turtle-bay`, `windsong`,
    `smugglers-rest`, `lagoon`, `seagull-rock`, `orchid`, `northlight`), each with
    stable `id`, position/radii, `dockDir`, `landmark`, `palms`. The existing 3
    entries are byte-identical (only a trailing comma added to rocky-cay's line).
  - New `ruins` landmark drawing in `drawIsland` (branch on `isl.landmark`, like
    cottage/lighthouse/rocks; no index-based branches).
  - Pearl scatter seeding fixed to attempt-indexed candidates. The old
    placed-indexed seeding retried the same rejected candidate forever and
    stalled at 2 regular pearls even on the 3-island baseline; now 18 pearls
    place in ~28 attempts, all clear of the 1.25x ellipse of every island.
  - All 11 islands keep radii in the existing range (rx 205-245, ry 150-175);
    spawn (300,760) is outside every island's chart radius, so no island is
    visited at spawn (asserted in smoke: zero gold markers on frame 1).
  - Visited/charted: runtime `visited` per island, set on first near-shore
    approach (normalized ellipse distance < 1.5) with a `Charted: <name>` floater;
    minimap renders unvisited isles muted (alpha 0.45) and visited isles full
    colour with a gold centre marker.
- No new friends/quests/mechanics; Mira, quest items, sailing/physics untouched.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS.
2. `node docs/stage2-smoke.js` — PASS:
   - Data: 11 islands parsed from `game.js`; ids unique; first 3 entries match
     frozen Stage 1 values exactly; all within world bounds (1.25x margin);
     pairwise ellipse spacing normalized >= 1.15; the 3 Moon Pearl positions
     clear every island (normalized >= 1.2).
   - Runtime (real `game.js` in DOM/canvas stub): minimap draws 22 ellipses
     (11 isles x sand+grass); regular pearls drawn = 18, every drawn pearl
     outside all 11 islands' 1.25x ellipses; no charted marker before visiting;
     initial HUD regression OK (focused Mira, ♡♡♡).
   - Sailing near Coral Atoll shows `Charted: Coral Atoll`; next minimap frame
     has exactly one gold (`#ffd166`) marker at Coral Atoll's position.
   - Regression: Mira auto-open + Accept + active HUD `0/3` with 11 islands.
3. Stage 1 regression: `node docs/stage1-smoke.js` ALL PASS (full Mira journey);
   `node docs/stage1-probeB.js` PASS (HUD focus both ways).
4. Headless Chrome from a clean worktree at the Stage 2 commit (main tree has
   foreign uncommitted `index.html`/`css/`/`js/` from a parallel seat, excluded):
   renders world/minimap with new isles, zero JS console errors. Screenshot
   inspected by coder. Static serve of the clean tree: index/game.js/style.css 200.

## Not run by coder (reported skipped, not pass)
- Browser frame percentiles / 60s soak / real-device touch: SKIPPED (Stage 7 scope
  per DSL; Stage 2 diff touches island data/drawing branches + scatter + minimap).
- Sailing to all 8 new isles in-browser: charting proven by stub sail to Coral
  Atoll + data spacing checks; full 11-isle sail route is Stage 7 playtest.

## Scope fence
No new friends, quest types, cargo, day cycle, weather, audio or save work
(Stages 3-6). Existing 3 islands, Mira quest, radii and rewards preserved.
