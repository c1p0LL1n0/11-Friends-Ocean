# Stage 3 evidence — content for all 11 friends

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: frozen Stage 2 `26f9627` · Scope per DSL Stage 3 (lines 74-78) + task #8.

## What changed
- `game.js` only (plus harness/evidence docs; no `index.html`/`style.css` change,
  no new mechanics — quest-type variety is Stage 4):
  - 10 new `friends[]` entries, one per remaining island: Pell (palm-rest),
    Lumen (rocky-cay), Coralie (coral-atoll), Tamsin (turtle-bay), Wren
    (windsong), Rook (smugglers-rest), Marisol (lagoon), Sedge (seagull-rock),
    Vera (orchid), Elio (northlight). Mira's entry is byte-identical to the
    Stage 2 freeze; `drawFriend` defaults (`hairStyle 'long'`,
    `accessory 'none'`) reproduce her exact Stage 1 rendering without the
    new fields.
  - Each new friend: stable `id`, original `name`, `islandId`, `personality`,
    `dockOffset` (position derived from home island, same mechanism as Mira),
    `portrait {skin, hair, shirt, hairStyle, accessory[, accessoryColor]}`
    (accessory enum: cap/scarf/glasses/earring), fetch `quest` config
    (itemName/singular, totalWord, rewardPearls 8-12 within the dispatch
    7-12 range, rewardHearts 1, 2-3 items) via the existing guarded helpers,
    and templated `lines` (greeting/accepted/active/ready/finished/farewell).
  - `drawFriend` generalized: hairStyle branches (long = original, short,
    ponytail, bun, curly, bald) and accessory branches (none, cap, scarf,
    glasses, earring) driven purely by portrait data.
  - Quest item positions are hand-checked data literals: every item is
    >= 1.2 normalized ellipse distance from all 11 islands (outside the
    1.0629 shore factor) and inside the world; dock positions likewise clear.
- Harness updates only (no game behavior): stage1/stage2/probeB autopilots now
  dismiss en-route friend dialogues like a player (new docks legitimately
  auto-open on approach paths; HUD focus follows the talked-to friend). The
  Stage 1 harness progress assert moved to floater text for the same reason.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS.
2. `node docs/stage3-smoke.js` — PASS:
   - Data: 11 friends parsed; one per island (islandId set == island id set);
     names unique; every new friend has personality, all 6 dialogue lines, full
     portrait params (varied skins/shirts asserted); dock positions derived
     from island+dockOffset and clear of all islands; quest items clear.
   - Runtime: 11 gold friend markers on the minimap frame 1; initial HUD Mira.
   - Autopilot tour (nearest-neighbour, en-route dialogue dismissal): all 11
     quests completed start-to-finish — auto-open at the right dock, generic
     greeting (mentions that friend's items), Accept -> active HUD `0/N`,
     collect each item (floater `Singular k/N`), ready HUD, Finish with
     double-click guard awarding exactly that friend's reward
     (Mira +10, Pell +8, Lumen +12, Coralie +10, Tamsin +9, Wren +11, Rook +12,
     Marisol +10, Sedge +8, Vera +12, Elio +12), hearts `1 of 3` per friend.
3. Regressions: `docs/stage1-smoke.js` ALL PASS (full Mira journey incl.
   farewell re-arm); `docs/stage1-probeB.js` PASS (HUD focus both ways);
   `docs/stage2-smoke.js` PASS (11 isles, scatter, charted).
4. Headless Chrome from a clean worktree at the Stage 3 commit (shared tree has
   foreign uncommitted index.html/css/js deletions+restructure from a parallel
   seat — excluded; root game.js/style.css were restored from HEAD): renders
   spawn view + 11-friend minimap, zero JS console errors.
5. Real-browser meetings driven over CDP (timed keyboard pulses, DOM state +
   screenshots inspected): Elio and Coralie dialogues opened in Chrome with
   correct greeting, HUD label/hearts (`Elio hearts: 0 of 3` /
   `Coralie hearts: 0 of 3`), portrait CSS vars, and `Charted: Coral Atoll`
   floater en route — zero console errors across all attempts. Blind-steering
   attempts at Tamsin/Vera/Pell landed on neighbouring docks instead
   (documented honestly; all 11 meetings are driven in the stub tour above).

## Known quirks (honest)
- Mira's first two Moon Pearls lie within 118px of Elio's and Tamsin's docks,
  so their dialogue auto-opens on approach; the player closes it and collects.
  Collection still works (proven in tour); item and dock positions are frozen
  Stage 1/2 data, left unchanged.
- HUD notMet line still reads "…to meet your first friend." for every friend
  (frozen Stage 1 HUD settlement; wording revisit, if any, is a designer call).
- Mira's farewell line still says "beyond this prototype" (frozen Stage 1 text).

## Not run by coder (reported skipped, not pass)
- Frame percentiles / 60s soak / real-device touch: SKIPPED (Stage 7 scope).
- Browser sail to every dock: SKIPPED as browser run — stub tour sails all
  11 quests against the real game code (same harness family the verifier used).

## Scope fence
No new quest types (Stage 4), no cargo/day-cycle/save/audio changes, no new
islands. Mira quest/HUD settlement behaviour preserved.
