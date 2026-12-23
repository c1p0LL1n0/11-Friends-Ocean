# Stage 7.5 Hotfix Evidence — quest-flow hijack

Task: #28 (`HANDOFF planner->coder STAGE7.5 hotfix quest-hijack`)
Base: `ce5aad3` (Stage 8 deployed-fix, `origin/main` before this hotfix)
Scope: defect fixes only — no new mechanics or content. Touched `game.js`, smoke
regression files, and this evidence page.

## Defect

Operator CDP diagnosis on the live Pages build (`/tmp/opencode/deploy-test/diag2-quest.js`):
after accepting Mira, sailing to relocated-proximity quest pearls auto-opened
locked friends' dialogues and switched the HUD to them:

- Mira P1 at `(520,430)` was 21.1px from Elio's dock (541,432) — locked Elio
  dialogue auto-opened and HUD switched to "Sail to Elio's dock".
- Mira P2 at `(1180,520)` was 38.8px from Tamsin's dock — locked Tamsin
  dialogue auto-opened and HUD hijacked.
- Marisol waypoint 3 at `(814,1519)` was 30.0px from Rook.

Root causes:
1. Several quest items/rings/waypoints were placed within the 118px auto-open
   radius (and even within Talk/E's 190px radius) of non-owner friend docks.
2. Proximity auto-open used `nearestFriend(118)` with no state/eligibility
   filter, so any locked/done friend's dock opened a dialogue while sailing.
3. `closeDialogue()` left `focusedFriend` on the friend whose dialogue was last
   opened (the hijacker), instead of restoring HUD focus to the active/current
   quest owner.

## Fix (game.js)

### 1. Quest point relocation — all 9 non-owner violations removed

All movable quest points (items, race rings, explore waypoints) audited against
all 11 friend docks and all 11 islands. Eight coordinates changed, resolving
9 violations (Wren ring 2 violated both Marisol and Vera):

| Quest point | Old coord | Old nearest non-owner | New coord | New nearest non-owner |
| --- | --- | --- | --- | --- |
| Mira items[0] P1 | (520,430) | Elio 21.1px | (375,535) | Elio 195.4px |
| Mira items[1] P2 | (1180,520) | Tamsin 38.8px | (1005,520) | Tamsin 199.6px |
| Wren rings[0] | (1945,1171) | Lumen 62.4px | (1865,1060) | Lumen 196.6px |
| Wren rings[1] | (1399,1372) | Marisol 168.4px, Vera 169px | (1410,1305) | Vera 195.4px |
| Wren rings[3] | (1807,698) | Pell 123.0px | (1870,735) | Pell 196.0px |
| Marisol waypoints[2] | (814,1519) | Rook 30.0px | (815,1350) | Rook 196.4px |
| Vera waypoints[0] | (755,1428) | Rook 138.2px | (700,1350) | Coralie 188.1px |
| Vera waypoints[1] | (836,952) | Mira 166.6px | (825,980) | Mira 195.8px |

Result: all 21 quest points (8 fetch items + 7 race rings + 6 explore
waypoints) are >=170px from every non-owner
friend dock; measured minimum is **185.5px** (Wren ring (1059,956) vs Mira,
unchanged and already compliant). All points keep island clearance >=1.25
(smoke asserts). No items removed/added; only coordinates moved.

Destination points: deliver/escort destinations are the recipient's own dock
(`destIslandId` → recipient friend dock), not movable world items. The
Marisol–Vera dock pair is 78.4px apart by world layout; it is protected by the
eligible-only auto-open gate below (see `docs/stage7.5-smoke.js` INFO lines and
planner note on #28: dock-pair not a movable item, documented for reviewer).

### 2. Auto-open eligibility gate

- Added `canAutoOpenDialogue(friend)`: true only for the current target friend
  (`currentTargetFriend()` = first not-done friend in unlock order) or a friend
  whose state is `active`/`ready`.
- Added `nearestAutoFriend(maxDist)`: scans only eligible friends instead of
  nearest-then-reject, so an eligible active/ready friend still greets even if
  an ineligible locked/done friend's dock is physically nearer.
- Proximity auto-open now calls `nearestAutoFriend(118)`. Locked and done
  friends open only through explicit Talk/E (`tryTalk()` → `nearestFriend(190)
  → openDialogue`), unchanged explicit interaction path.

### 3. HUD focus restoration on dialogue close

- Added `restoreHudFocus()` called by `closeDialogue()`: sets `focusedFriend`
  back to the current target / ready owner / active owner (sequential chain
  makes the first not-done friend the owner) and calls `updateHUD()`.
- HUD no longer stays on a locked/done friend after closing an explicitly
  opened dialogue.

## Regression tests

New CDP-free Node smoke: `docs/stage7.5-smoke.js` (vm-loads real `game.js`,
fake DOM/canvas, teleports via `window.__ocean.boat`):

- Part A data: parses all 11 island/friend blocks and asserts all 21 quest
  points are clear of every island >=1.25 and >=170px from every non-owner
  friend dock; checks Mira's relocated items explicitly.
- Part B dialog logic:
  - B1 locked Elio dock proximity: no auto-open, HUD remains Mira.
  - B2 explicit Talk/E at locked Elio opens locked line; Close restores HUD.
  - B3 current-target Mira auto-opens; Accept → active collect HUD 0/3.
  - B4 while Mira active, locked Elio/Tamsin/Marisol docks do not hijack
    (including Marisol/Vera 78px dock pair).
  - B5-B7 Mira P1/P2/P3 legs collect 1/3 → 2/3 → ready with no hijack
    dialogue at Elio/Tamsin.
  - B8 ready Mira auto-opens, Finish pays exactly +10, Close restores HUD to
    next target Pell (not done Mira).
  - B9 done Mira does not auto-open; explicit Talk opens farewell; Close
    restores Pell.
  - B10/B11 Pell current-target auto-open and active-owner re-auto-open.
- Result: `ALL STAGE7.5 SMOKE CHECKS PASSED` (exit 0).

Full existing regression suite re-run on the hotfix worktree (each under
`timeout 180/300 node <file>`, all exit 0):

| Smoke | Result |
| --- | --- |
| `docs/stage1-smoke.js` | `ALL STAGE1 SMOKE CHECKS PASSED` |
| `docs/stage1-probeB.js` | `PROBE B PASSED` |
| `docs/stage2-smoke.js` | `ALL STAGE2 SMOKE CHECKS PASSED` |
| `docs/stage3-smoke.js` | `ALL STAGE3 SMOKE CHECKS PASSED` |
| `docs/stage4-smoke.js` | `ALL STAGE4 SMOKE CHECKS PASSED` |
| `docs/stage5-smoke.js` | `ALL STAGE5 SMOKE CHECKS PASSED` (incl. load/corrupt/capacity child phases) |
| `docs/stage6-smoke.js` | `ALL STAGE6 SMOKE CHECKS PASSED` (incl. noaudio child phase) |
| `docs/stage7-smoke.js` | `ALL STAGE7 SPY CHECKS PASSED` |
| `docs/stage7.5-smoke.js` | `ALL STAGE7.5 SMOKE CHECKS PASSED` |

Smoke updates required by the intentional behavior change:
- `docs/stage1-smoke.js`–`docs/stage6-smoke.js`: Mira item coordinates updated
  from `(520,430)/(1180,520)` to `(375,535)/(1005,520)`.
- `docs/stage1-smoke.js`, `docs/stage6-smoke.js`, `docs/stage1-probeB.js`,
  `docs/stage3-smoke.js`, `docs/stage5-smoke.js`: expectations that locked/done
  friends auto-open on proximity were replaced with explicit Talk/E after
  reaching the dock (Talk radius 190px). The HUD-focus and farewell assertions
  remain and now also verify the new close-restores-focus behavior.
- No assertions were removed or weakened; all suites pass unchanged otherwise.

## Deployment / branch sync

- `main`: hotfix commit (game.js + smokes + this evidence).
- `gh-pages`: synced root site files (`index.html`, `style.css`, `game.js`,
  `README.md`) from the hotfix commit; pushed together with `main`.
- Live URL: https://c1p0ll1n0.github.io/11-Friends-Ocean/ (owner Pages settings
  already enabled; GitHub Actions deploy runs on push to main; gh-pages branch
  updated for direct branch serving parity).

## Unverified / caveats

- This workspace has no `gh` CLI credential for live deployment checks; live
  Pages URL served the prior build during operator CDP diagnosis. Reviewer
  should re-run the deployed-equivalent local drive of Mira P1/P2 legs (and can
  re-check live URL after push/Pages build completes).
- Marisol–Vera destination dock pair remains 78.4px apart; explicit Talk/E at
  exact dock coordinates selects the nearer friend; proximity auto-open is
  eligible-only and tested non-hijacking for locked docks (B4). Documented per
  planner note on #28.
