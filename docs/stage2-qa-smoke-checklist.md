# Stage 2 QA smoke checklist — complete world to 11 islands

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `2d383d574051db164ce2c92ada4c182335cc1c4b` · Gate: verifier-accept, then planner FREEZE. Stage 3 stays closed.

## Scope under test (Stage 2, estimate.agentic lines 68–72)

Content completion only, no systems changes, no new friends/dialogue/quests/HUD/mechanics:

1. Existing 3 islands unchanged; +8 new data-driven `islands[]` entries = **11 total**.
2. Generic loops (sailing/collision/current/dock/minimap) apply to all 11 — no per-island code forks.
3. Seeded pearl scatter places **18** pearls, every pearl clearing all 11 islands at the 1.25 ellipse factor.
4. Per-island runtime **visited** flag at a documented chart radius; minimap draws a distinct charted marker **only** on visited islands.

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester.
**Skipped/partial is reported as such — never counted as pass.** Constants below marked † must be
read from the coder's evidence (`docs/stage2-evidence.md`) and checked against actual behaviour.

## Baseline traced at FREEZE 2d383d5 (verified in source)

| Item | Baseline |
|---|---|
| Islands (3) | mira-isle (700,700,215×150,cottage), palm-rest (1950,500,245×165,rocks), rocky-cay (2120,1420,205×175,lighthouse); dockDir/palms per entry |
| World / spawn | 2600×1900; boat (300,760) — 404.5 units from Mira's Isle centre |
| Scatter bug trap | Seeds are indexed by `placed`, so a rejected candidate repeats identically until the 600 guard ends placement. Candidate placed=2 ≈ (2286,1485) is rejected by Rocky Cay's 1.25 ellipse ⇒ baseline places only **2** pearls. Stage 2 must place 18 (attempt-indexed deterministic seeds expected), method stated in evidence |
| drawIsland | Switches on `isl.landmark` (`cottage`/`lighthouse`, else rocks); dock edge→end uses normalized dockDir ×(0.82→1.16 rx, 0.82→1.20 ry). Index used only for seeded grass/palm variation |
| Minimap | Loops all islands (sand+grass ellipses every island); **no visited/charted marker exists yet** |
| Friend | Mira sole entry via islandId mira-isle + dockOffset (235,118) ⇒ (935,818); Stage 1 behaviour frozen |

## A. Island data, spacing, docks, landmarks

- [ ] A1 Existing 3 islands byte-equivalent in data: id, name, x, y, rx, ry, palms, dockDir, landmark all unchanged vs freeze.
- [ ] A2 Total = 11 entries; each new entry has the full existing shape: `id, name, x, y, rx, ry, dockDir{x,y}, landmark, palms` (2–4 palms).
- [ ] A3 All 11 ids unique and stable-kebab style; all 11 names unique.
- [ ] A4 Sizes in existing range (rx 205–245, ry 150–175); every ellipse fully inside the 2600×1900 world; every palm offset lies on its island (((dx/rx)²+(dy/ry)²) ≤ 1).
- [ ] A5 No ellipse overlaps: independent point-in-ellipse check (grid ≤10u over each island) finds no point of any island inside any other at factor 1.0 — for all 55 pairs, incl. islands 1–3. Coder's stated spacing † rule and its assert output must agree.
- [ ] A6 Dock direction to open water: dockDir is non-zero; the dock-end point (centre + normalized dockDir × (rx·1.16, ry·1.20) per drawIsland factors) lies inside the world and outside every island ellipse (factor 1.0).
- [ ] A7 Landmarks are data-driven: every `landmark` value used is an implemented `drawIsland` branch (cottage/lighthouse/rocks, or exactly ONE new kind with its own generic branch); no `index===` island branches in drawIsland/dock code (grep).

## B. Pearl scatter (x18, deterministic)

- [ ] B1 Exactly 18 pearls placed in game (observable in harness/canvas, count stated) — guard terminates with placed==18, not shortfall.
- [ ] B2 Every pearl clears **all 11** islands at factor 1.25 ((dx/(rx·1.25))²+(dy/(ry·1.25))² ≥ 1), recomputed independently.
- [ ] B3 Deterministic: two fresh loads give identical pearl coordinate sets (no Math.random/time seeds); any placement-loop change vs freeze is stated in evidence † with the baseline placed-index trap addressed.

## C. Visited flag + charted minimap marker

- [ ] C1 Per-island runtime visited flag exists (default unset/false for all 11); reload resets it (no persistence this stage).
- [ ] C2 Chart radius formula † is documented (e.g. centre distance < max(rx,ry)+180); near-drive within radius (boat position/distance logged) sets visited.
- [ ] C3 Far-drive beyond radius does **not** set visited (island passed at logged distance > radius).
- [ ] C4 Boundary: just-inside radius sets, just-outside does not (measured centre distances recorded; steering tolerance stated).
- [ ] C5 Spawn truth: visited set at spawn (no movement) equals the set predicted by † radius from (300,760) to all 11 centres — actual behaviour asserted, whatever it is.
- [ ] C6 Minimap marker: distinct centre dot/ring † (colour/shape stated in evidence) appears **only** on visited islands; unvisited islands show sand/grass only. Evidence by minimap canvas call trace or pixel sampling at island centres (x·sx, y·sy), before/after a near-drive.

## D. Sailing integration across all 11

- [ ] D1 Shore/current loops are generic over `islands[]` (inspection) **and** driven: steering into at least two new islands (one per landmark kind used, incl. any new kind) shows shore push-out/no-damage/no tunnelling inside factor 1.0, no console errors.
- [ ] D2 Route exists: harness sails spawn → a far new island's dock area within timeout (no soft-lock on shores), and Mira's dock approach still works.
- [ ] D3 No forked behaviour: new islands have no friend/dialogue of their own — sailing to a new island's dock opens no dialogue; proximity triggers only via Mira as before.

## R. Stage 1 regression (freeze parity)

- [ ] R1 `node --check game.js` PASS and shipped `docs/stage1-smoke.js` PASS on the Stage 2 commit.
- [ ] R2 Shipped `docs/stage1-probeB.js` PASS (focused HUD switches on dialogue open; fallback ready>active>notMet>first intact).
- [ ] R3 Mira parity: friends[] still sole Mira entry, dock (935,818) derived, quest items (520,430)/(1180,520)/(1010,1010), states notMet→active→ready→done, reward +10 pearls/+1 heart, radii 118/170/190.
- [ ] R4 Pause/mute/touch-controls/minimap/compass still render and respond; zero console errors on the primary journey (real browser).

## P. Performance smoke (60fps budget, GAME.md)

- [ ] P1 Frame sample on the new commit, same method as Stage 1: ≥600 rAF intervals over ~10s real Chrome rendering; report n, p50/p95/p99/max ms, % >16.7ms and >33.3ms, browser/OS/machine class. Stage 1 reference at same method: n=661, p95=16.70ms (headless idle caveat). Averages alone are not a result.
- [ ] P2 (expected skip unless driven) 60s soak with 11-island sailing — report honestly as skipped if not run.

## M. Mobile / touch smoke

- [ ] M1 Mobile emulation (e.g. 390×844): world and minimap render all 11 islands, touch clusters visible/tappable-sized, no console errors on load. (Stage 1 observed HUD/minimap overlap at 390px — recheck and report, don't silently pass.)
- [ ] M2 (expected skip unless driven) Touch hold-to-sail + Talk journey on emulation/device.

## G. Mutation sanity (proves the suite can fail)

- [ ] G1 One deliberate scratch mutation (disposable copy only, never committed) — e.g. move a new island to overlap Mira's Isle, or break the visited marking — turns the Stage 2 smoke red with exit ≠ 0 at the relevant assert. Mutation and red output reported.

## H. Hygiene / evidence completeness

- [ ] H1 Commit sits on FREEZE `2d383d5`, touches only `game.js` + `docs/` (stage2-evidence.md + smoke harness); `git show --stat` confirms no index.html/style.css and none of the foreign dirty index.html/css/js files staged.
- [ ] H2 No external/CDN assets (grep + serve log: local files only), no secrets, original island names only.
- [ ] H3 Evidence states every † constant actually used: spacing rule, chart-radius formula, landmark kinds used (incl. any new kind), scatter placement method/count, minimap marker spec, spawn visited set. Claims match rerun output — rerunnable harness given.
- [ ] H4 Static serve: index.html/game.js/style.css/docs harness all HTTP 200; headless render zero console errors.

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash + `git show --stat`; per-ID pass/fail/partial/skipped counts (never silencing skips);
spacing + scatter assertion outputs; visited/minimap before-after evidence with logged distances;
Stage 1 regression results; console log (must be empty on primary journey); frame percentiles + sample size.
Any fail routes planner → coder before FREEZE; Stage 3 does not start yet.
