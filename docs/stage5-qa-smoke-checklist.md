# Stage 5 QA smoke checklist — day cycle, weather, save, win, unlock order

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `1c49e317bee097279062298da0cf774baec94311` (Stage 4, verifier-accepted) ·
Gate: verifier-accept, then planner FREEZE. Stage 6 stays closed.

## Scope under test (Stage 5, estimate.agentic lines 96–102 + task #14 SPEC)

Systems/polish on the frozen Stage 4 game. No new content, no audio completion (Stage 6).

- **Day-cycle tint**: phases dawn/day/dusk, period 120s †, tint-only (no gameplay gating).
- **Weather gusts**: soft wind episodes †, reflected on the compass, no damage.
- **Save**: `localStorage`, versioned key †; fields pearls, friend-state, visited, cargo;
  load at start; corrupt save → reset to defaults.
- **Win**: all 11 friends done → banner once †; free sail continues afterwards.
- **Unlock order**: friends-array order †; Accept requires predecessor done; locked greeting
  templated †; beacon = current target only †.

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester.
**Skipped/partial is reported as such — never counted as pass.** Constants marked † are read
from coder evidence (`docs/stage5-evidence.md`) and checked against actual behaviour.

## Baseline traced at freeze 1c49e31 (verified in clean clone, not the dirty shared tree)

| Item | Baseline |
|---|---|
| Save / day / gusts / unlock / win | **None implemented** (grep: no `localStorage`, tint, gust, unlock/locked, banner code in `game.js`/`index.html`) |
| Wind | `windAngle()` = slow sine of elapsed time (±0.45 rad), drives `windFactor()` accel and the compass needle; boat speed capped 265px/s, shore push-out, no damage anywhere |
| Quest engine | Stage 4 per-friend state machine `notMet→active→ready→done`, guarded helpers, type dispatch (fetch3/deliver3/race2/explore2/escort1), cargo capacity 2, race 90s timer, escort NPC spawned at Accept (not persisted) |
| Friends order | `friends[]` array order: Mira, Pell, Lumen, Coralie, Tamsin, Wren, Rook, Marisol, Sedge, Vera, Elio — any friend can be talked to/accepted now; gold beacons drawn for every notMet/ready friend |
| End state | Finishing the 11th quest only updates that friend's HUD (done line); no win banner, sailing continues (already true) |
| Regressions to preserve | Stage 1–4 smokes + probeB green at freeze (QA rerun); Mira/Pell/Coralie quest objects byte-identical to Stage 3 chain; rewards 7–12, hearts 1 |

## A. Save & load (`localStorage`, versioned key †)

- [ ] A1 Key + version †: exact storage key and version stamp read from evidence and found in code; a second unrelated key is not written; no other origin storage (`sessionStorage`/cookies) silently required.
- [ ] A2 Round-trip core fields: after earning pearls, charting an isle, and finishing a quest, a full page reload restores exactly: pearl count, that friend's state/hearts, visited/charted isles (incl. minimap gold markers). Reload again → identical state (idempotent, no double-apply of rewards).
- [ ] A3 Cargo persistence: accept a deliver quest (cargo loaded), reload → cargo still loaded (HUD cargo row + slot count correct), sail to destination and finish normally. Deliver at capacity 2 → reload → still 2/2 and a third Accept still blocked.
- [ ] A4 Mid-quest substate per type † (evidence states what is/isn't saved; behaviour must match): reload mid-fetch (items taken), mid-race (rings passed + timer), mid-explore (waypoints taken), mid-escort (NPC). No quest may become uncompletable after reload (e.g. escort `active` with no NPC, race timer/ring state inconsistent) and no completed progress may double-reward.
- [ ] A5 Ready-state persistence: reach `ready` (do not finish), reload → still ready, Finish at giver awards exactly once. Done-state: reload after Finish → done, re-talk awards nothing.
- [ ] A6 Save timing †: evidence states triggers (on-change / periodic / on-unload); driven: make a change, kill/reload the page without any graceful close action available in-game → reload reflects the last trigger consistently (either saved, or documented unsaved window — but never a torn/half-applied state).
- [ ] A7 Boat/world on load †: position and phase start where evidence says (spec fields list no boat position/time — spawn + phase 0 expected); no NaN/undefined positions after load; HUD initial focus consistent with loaded states.
- [ ] A8 Hearts/pearls integrity: loaded pearl total never goes negative or NaN, hearts rows match restored friend states for every friend (spot-check focused vs non-focused HUD after load).

## B. Corrupt / version / storage-failure handling

- [ ] B1 Corrupt JSON: seed the versioned key with invalid JSON → page loads error-free (zero console errors), game resets to defaults (0 pearls, all notMet, nothing visited), and the game then plays + saves normally (key overwritten with valid data).
- [ ] B2 Wrong version: seed a plausible save with an unknown/older version stamp → reset-to-defaults (or documented migration) with zero console errors; play continues. A valid current-version save is **not** reset (guard against over-eager clearing).
- [ ] B3 Partial/tampered fields: missing friend entry, unknown friend id, string/negative/NaN pearl counts, unknown state string → load does not crash, does not grant unearned rewards/hearts, defaults applied per field or whole-save per evidence † (either is acceptable if documented and crash-free).
- [ ] B4 Storage unavailable: simulate `localStorage` throwing/unavailable (private mode / stub throwing `QuotaExceededError`/`SecurityError`) → game still loads and plays error-free in-memory (saves silently no-op); absence of `localStorage` global in the Node harness must not throw either (smokes supply a stub or code guards).
- [ ] B5 Clear-storage reset: clearing the key (DevTools/`removeItem`) + reload → fresh defaults; no stale in-memory state resurrects the old save within the same page session beyond documented timing †.

## C. Unlock order & locked friends

- [ ] C1 Order definition †: evidence names the predecessor rule (expected: previous entry in `friends[]`; Mira first/always unlocked). Checked against data order in code, not just evidence prose.
- [ ] C2 Locked Accept gate: sailing to a locked friend (e.g. Pell before Mira done) shows the templated locked greeting † with own name/predecessor substituted (no raw `{placeholders}`), offers **no** Accept path (click and Enter both cannot start the quest), state remains notMet, HUD awards nothing.
- [ ] C3 Sequential progression: complete Mira → Pell unlocks (and only Pell); walk the full chain in array order to 11/11 in harness — each Accept becomes available exactly when its predecessor is `done`, never earlier (spot-check at least Mira→Pell, early-chain, and last→win transitions with toggling).
- [ ] C4 Active-vs-done nuance †: predecessor merely `active`/`ready` (not finished) does **not** unlock the next friend (unless evidence documents otherwise); finishing the predecessor mid-dialogue-chain flips availability on next talk without reload.
- [ ] C5 Locked-state presentation †: locked friend portrait/dialogue/HUD line and wave behaviour as documented; locked friend's minimap dot and world marker behaviour stated and driven (present-as-locked vs hidden must match evidence).
- [ ] C6 Beacon = current target only †: world gold beacon(s) appear only for the current unlock target (and ready-giver per Stage 4 rule †), never for still-locked friends; after predecessor done the beacon moves to the next friend. Transition driven, minimap interpretation stated †.
- [ ] C7 Save × unlock: save mid-chain (e.g. 3 done), reload → exactly the 4th friend unlocked, earlier ones done, later ones still locked with locked greeting. Tampered save cannot unlock out of order without playing (B3 covers crash-freedom; here: no unearned unlock from a reload of a legitimately produced save).

## D. Win state (11/11)

- [ ] D1 Trigger: finishing the 11th friend (Elio, last in array order — verify it is array-last that triggers, not any order) shows the win banner † exactly at that Finish, with exact final reward applied once.
- [ ] D2 Banner once †: double-click Finish / re-talk to any done friend / reload after win → banner does not re-award or duplicate; evidence states once-semantics (session vs saved-ever) and reload behaviour matches (saved-ever requires the done-states to suppress it).
- [ ] D3 Free sail continues: after the banner, sailing, pearl pickups, charting, dialogue (done lines) and pause/mute all still work; pearl count keeps increasing normally; no soft-lock overlay traps input unless dismissible.
- [ ] D4 Banner presentation: legible at desktop and 390×844, dismissible (or auto-expiring †) without a console error, does not permanently obscure HUD/minimap/touch controls.
- [ ] D5 Win with save: win, reload → all done restored, no second award; win state does not reset quests/pearls.

## E. Day-cycle tint (dawn/day/dusk, 120s †, tint-only)

- [ ] E1 Phase timing †: evidence states period, phase boundaries/durations and start phase; driven over >1 full period in harness time (fast-forwardable `time`, not wall-clock waiting) → phases advance in documented order and tint value/colour follows the stated rule at boundaries (no stuck phase, no wrap glitch).
- [ ] E2 Tint-only guarantee: identical sailing/quest outcomes at each phase — boat accel/speed cap, shore, race timer, escort speed, dialogue radii unchanged by phase; no night-darkness gating of beacons/markers/minimap.
- [ ] E3 Pause/dialogue/mute interaction †: day clock behaviour while paused or in dialogue matches evidence (frozen or running — either documented, but resume must not jump phases or skip a boundary visibly); race timers unaffected either way (Stage 4 freeze rules still hold).
- [ ] E4 Load behaviour †: after reload the cycle restarts/continues per evidence (fields list no saved time → restart expected); tint never loads into a NaN/black screen state.
- [ ] E5 Legibility: HUD text, dialogue, minimap and beacons remain readable in the darkest phase (screenshot at dusk/dawn extremes, desktop + 390px); tint does not apply over UI in a way that breaks contrast badly (any UI tinting stated †).

## F. Weather gusts (soft wind episodes, compass-reflected, no damage)

- [ ] F1 Episode model †: evidence states gust trigger/interval, duration, strength range and direction source; driven in harness over multiple episodes → gusts occur, start/end cleanly, wind returns to baseline between episodes, no permanent storm state, no NaN wind.
- [ ] F2 Compass reflection: compass needle/wind indication moves with gust direction/strength while a gust is active and settles after (compare needle vs effective `windFactor` direction in harness; screenshot in browser if feasible).
- [ ] F3 Sailing effect bounded: gust changes accel via existing wind model only — boat speed cap (265px/s) still enforced, no teleport/instant velocity spikes, shore behaviour unchanged, boat never damaged/stopped permanently by weather.
- [ ] F4 Gust × quest systems: gusts do not advance/block race rings, timers, cargo delivery, explore waypoints or escort follow (NPC speed/behaviour unchanged unless documented †); a race remains completable during a gust episode.
- [ ] F5 Determinism/seeding †: if random, source/seed behaviour stated; harness drives must not be flaky (gust timing cannot make stage5-smoke or regressions intermittently red — rerun count stated).
- [ ] F6 Calm baseline preserved: with gusts absent/disabled in a scratch copy, sailing feel matches Stage 4 freeze (windAngle baseline) — i.e. gusts are additive episodes, not a physics rewrite.

## G. Cross-system guards & isolation

- [ ] G1 Save does not leak across friends: reloading after friend X progress shows no progress/reward/cargo change for friend Y (spot-drive save at a multi-quest moment: cargo aboard + race active + one done).
- [ ] G2 Unlock × in-progress quests: completing predecessor while a non-predecessor quest… (by gate, only sequential accepts exist — verify no path accepts out of order via Enter, double-click, or stale dialogue left open across a Finish).
- [ ] G3 Double guards survive save/load: double-Click/Enter Finish after a reload awards once; double-Accept after reload is a no-op for the restored state.
- [ ] G4 Pause/mute/dialogue safety with new systems: pause freezes race timer and escort (Stage 4) and does not corrupt day/gust clocks or trigger a save of a torn state; mute toggle still works.
- [ ] G5 Storage quota/size sanity: saved payload is small (state-sized, not world-history-sized); repeated saves do not grow the key unboundedly across a full 11/11 playthrough + reloads.

## H. Regression: Stages 1–4

- [ ] H1 `node --check game.js` PASS; shipped `docs/stage5-smoke.js` PASS (its drives rerun by QA, incl. a full sequential 11/11 tour to the win banner in harness).
- [ ] H2 `docs/stage4-smoke.js` PASS on this commit — harness changes acceptable **only** where unlock order/save genuinely require them (tour must now follow friends-array order; stub must supply `localStorage`); diff checked that per-type asserts (capacity, race order/expiry, explore any-order, escort follow/arrival/cleanup, exact rewards, double-click guards) are not weakened or deleted.
- [ ] H3 `docs/stage3-smoke.js` PASS — same rule: fetch tours/Mira frozen-object asserts retained; any order change is unlock-driven and explained in evidence; non-fetch startability now means *sequential* startability.
- [ ] H4 `docs/stage1-smoke.js` + `docs/stage1-probeB.js` PASS (Mira journey first in chain unaffected; probeB focus-switch behaviour unchanged — check its second-friend talk still works under unlock, or its harness adaptation is documented).
- [ ] H5 `docs/stage2-smoke.js` PASS (islands/charting unchanged; visited-state now also a saved field — charted markers survive reload per A2 without breaking the smoke).
- [ ] H6 Frozen data preserved: Mira/Pell/Coralie fetch objects, all rewards 7–12, type assignment fetch3/deliver3/race2/explore2/escort1 unchanged vs 1c49e31 (diff + rerun geometry minima from Stage 4 QA: fetch 1.306, rings 1.781, waypoints 1.852).
- [ ] H7 Browser: static serve 200s, headless Chrome zero console errors on fresh profile **and** on a profile with a pre-seeded/corrupt save; at least one driven locked-greeting meeting, one save→reload restore, and win-banner reachability in browser or stub-with-DOM evidence labelled as such.

## I. Performance & mobile

- [ ] I1 Frame sample: ≥600 rAF intervals over ~10s real Chrome rendering with tint+gusts active (and ideally a quest active); report n, p50/p95/p99/max, % >16.7/>33.3ms, environment. Stage 4 reference: n=650 p95=16.7ms headless-idle — averages alone are not a result.
- [ ] I2 Save-write cost: frame sample/behaviour while saves trigger (pickup/finish bursts) shows no per-frame `localStorage` write storm (count writes via harness stub if feasible †); gameplay remains responsive on the trigger frames.
- [ ] I3 Mobile emulation (390×844): loads error-free with and without a seeded save; cargo/timer HUD rows present; day tint legible; touch controls visible (known 390px HUD/minimap overlap — recheck/report, Stage 4 QA partial). Touch journey itself skipped unless driven.
- [ ] I4 (expected skip unless driven) 60s soak incl. multiple day phases + gust episodes + periodic saves on a real browser — harness fast-forward is correctness, not soak.

## J. Mutation sanity

- [ ] J1 One deliberate scratch mutation (disposable copy only, never committed) — e.g. unlock gate removed (accept Pell before Mira done succeeds in mutant) or save-load skipped → `stage5-smoke.js` red with exit ≠ 0 at the relevant assert; also turns the adapted stage4-smoke red if it relied on the gate. Mutation + red output reported; copy restored.
- [ ] J2 Corrupt-save mutation: scratch copy that throws on load instead of resetting → B1 drive fails by assert/console error, not by hanging the harness forever or silently passing.

## K. Hygiene & evidence completeness

- [ ] K1 Commit on the Stage 4 freeze chain, explicit paths only: `game.js` (+ `index.html`/`style.css` only for banner/tint/compass UI, from clean tree) + `docs/`; `git show --stat` confirms foreign dirty files (`.gitignore`/`README.md`/`docs/submission-checklist.md`/`css/`/`js/` in shared tree) not staged or touched by the builder commit.
- [ ] K2 No external/CDN assets (grep + serve log local-only), no secrets in save payload or code, all texts original; saved data contains no credentials/PII.
- [ ] K3 Evidence states every † constant: save key/version, serialized fields incl. per-type mid-quest substate rule, save triggers, load/corrupt/version behaviour, unlock order + locked greeting text, beacon rule, win-banner once rule, day period/phases/start + pause behaviour, gust model + compass source, storage-unavailable fallback.
- [ ] K4 Rerunnable `docs/stage5-smoke.js` proves claims itself (save round-trip in harness with stubbed `localStorage` + simulated reload, corrupt-seed reset, sequential unlock tour, win once, tint phases over fast-forwarded time, gust episodes); skips listed honestly (browser vs stub, soak/touch).
- [ ] K5 Scope fence: no Stage 6 audio work, no new friends/islands/quest types, no balance changes to Stage 4 constants (rewards, radii, speeds, cargo capacity, race limit) smuggled in with systems work — diff-checked.

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash + `git show --stat`; per-ID pass/fail/partial/skipped counts (never silencing skips);
† constants table (save key/version/fields/triggers, unlock/beacon/win rules, day phases, gust model);
save round-trip + corrupt-seed logs (stub and/or browser, labelled); sequential 11/11 tour log ending in
the win banner; tint-phase and gust-episode samples over fast-forwarded time; Stage 1–4 regression
results with harness-diff justification; console log (empty on primary journeys); frame percentiles
+ sample size. Any fail routes planner → coder before FREEZE; Stage 6 does not start yet.
