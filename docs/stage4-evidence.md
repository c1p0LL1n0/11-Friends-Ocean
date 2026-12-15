# Stage 4 evidence — quest types deliver/race/explore/escort

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: Stage 3 freeze chain at `d1f450f` · Scope per DSL Stage 4 (lines 80-88) + task #11.
Implemented in clean worktree `stage4-work` at the freeze; foreign dirty
`index.html`/`css/`/`js/` in the shared tree excluded (root files restored
from HEAD there before fast-forwarding this branch).

## Type assignment (all rewards hearts=1, pearls 7-12)
| Friend | Type | Config | Reward |
|---|---|---|---|
| Mira | fetch (unchanged) | Moon Pearls x3 | +10 |
| Pell | fetch (retained) | Sun Shells x2 | +8 |
| Coralie | fetch (retained) | Coral Cuttings x3 | +10 |
| Lumen | deliver | Lamp Oil -> Lagoon Isle (Marisol dock) | +12 |
| Tamsin | deliver | Sea Biscuits -> Windsong Isle (Wren dock) | +9 |
| Rook | deliver | Jade Teacup -> Northlight Cay (Elio dock) | +12 |
| Wren | race | 4 rings around Windsong, r46 | +11 |
| Elio | race | 3 rings around Northlight, r46 | +12 |
| Marisol | explore | 3 waypoints, r70, any-order | +10 |
| Vera | explore | 3 waypoints, r70, any-order | +12 |
| Sedge | escort | Sedge's skiff -> Lagoon Isle dock | +8 |

## Constants and rules (all † items)
- State machine reused for every type: guarded `startQuest` (notMet->active),
  type-progress helpers (`collectQuestItem` fetch-only, `deliverCargo`,
  `advanceRaceRing`, `visitWaypoint`, `updateEscort` arrival), and guarded
  `completeQuest` (ready->done, reward once). No per-friend logic branches;
  dispatch is by `quest.type` only. HUD/dialogue progress via generic
  `questProgress` + `fillText` placeholders.
- Deliver: cargo capacity 2 slots total (`CARGO_CAPACITY`), 1 slot per crate.
  Accept loads the crate (blocked with 'Cargo hold full (2/2)' floater and
  no state change when full). Destination radius 90px of the destination
  dock frees the slot and sets ready; giver-finish (return to the quest
  giver) awards. Cargo HUD row follows the focused deliver friend.
- Race: rings in data order; pass radius 46px from ring centre; only the
  next ring advances. Timer starts at Accept, limit 90s, shown in the timer
  HUD row for the focused racer. Expiry resets progress+timer in place
  (race stays active and completable). Dialogue/pause freeze the timer
  (same early-return as all update paths).
- Explore: exactly 3 waypoints, visit radius 70px, any-order; revisits and
  pre-Accept visits never count.
- Escort: Accept spawns one NPC boat at the giver's dock. The NPC follows
  the player's breadcrumb trail (new point every 14px sailed) at max
  300px/s, with the player's shore push-out response. Arrival requires
  player AND NPC within 70px of the target dock -> ready. Pause/dialogue
  freeze the NPC (update early-return). `completeQuest` removes the NPC
  (cleanup); no persistence, so reload spawns nothing.
- Markers (active only): fetch violet items+beacons (Stage 1-3), deliver
  gold dest beacon + minimap dot, race ring circles + next-ring beacon/dot,
  explore violet waypoint pearls + minimap dots, escort green target
  beacon/dot + NPC minimap dot.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS.
2. `node docs/stage4-smoke.js` — PASS (real `game.js` in DOM/canvas stub):
   - Data: distribution exact fetch3/deliver3/race2/explore2/escort1; Mira
     items/reward frozen; all rewards 7-12; every ring/waypoint/destination
     point in-world and >= 1.25 normalized ellipse distance from all 11 isles.
   - Fetch x3 completed exactly once each (Mira/Pell/Coralie unchanged).
   - Deliver: capacity sequence driven — Lumen+Tamsin loaded (2/2 shown),
     Rook Accept blocked hold-full (still notMet), wrong dock (Coralie) did
     not deliver Lumen, each delivery freed its slot at the correct dest
     only, giver-finish awarded exactly once per friend under double-click.
   - Race: timer visible and counting after Accept; out-of-order ring 2
     first advanced nothing; idle past 90s limit -> 'Time! Race restarted',
     progress reset, race completable after restart (Wren 4 rings, Elio 3,
     exact rewards, double-click guarded).
   - Explore: pre-Accept waypoint visit counted nothing; Marisol visits in
     order 2,0,1 advanced 1/3, 2/3, 3/3; Vera in order; exact rewards.
   - Escort: NPC + target minimap markers after Accept; NPC minimap
     position frozen while paused (120 frames, <0.01px drift); NPC sampled
     progress at spawn/mid-leg/target along the trail; arrival floater only
     when both were at the target; finish +8 exactly once (double-click);
     green NPC/target markers gone after done.
3. Regressions: `docs/stage1-smoke.js` ALL PASS; `docs/stage1-probeB.js` PASS;
   `docs/stage2-smoke.js` PASS; `docs/stage3-smoke.js` PASS (harness updated
   for type reassignment only: fetch tours retained in full, non-fetch
   friends startability-checked; full per-type drives are in stage4-smoke).
4. Headless Chrome from the clean Stage 4 tree (static serve): spawn render
   with cargo/timer HUD rows present (hidden until relevant), zero JS
   console errors. Per-type meetings in browser were driven in Stage 3 (CDP)
   for dialogue/HUD; Stage 4 per-type drives above are stub-with-DOM against
   the real game code, labelled as such.
5. Mutation sanity (scratch copy only, not committed): escort `npcSpeed`
   set to 0 turns `stage4-smoke.js` red at the escort arrival assert
   (exit != 0, bounded wait — see handoff note for output).

## Not run by coder (reported skipped, not pass)
- Frame percentiles / 60s soak / real-device touch: SKIPPED (Stage 7 scope).
- Browser sail per type (deliver load/race timer/explore/escort NPC in real
  Chrome): PARTIAL — spawn render + Stage 3 CDP meetings only; per-type
  drives are stub-harness evidence above.

## Scope fence
No save/day-cycle/weather/audio work (Stages 5-6). Fetch behaviour for the
3 fetch friends and Mira's entry are unchanged. All texts/names original;
no external assets.
