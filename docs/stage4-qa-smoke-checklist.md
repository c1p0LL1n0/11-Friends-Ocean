# Stage 4 QA smoke checklist — quest types deliver/race/escort/explore

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `6d50dac18a415499c0cefebca8bc7e7f6981f5f3`, as amended by gap-closure `75fa305` (see below) ·
Gate: verifier-accept, then planner FREEZE. Stage 5 stays closed.

## Scope under test (Stage 4, estimate.agentic lines 80–88)

New quest types on the existing per-friend state machine. Assignment (dispatch):
**fetch 3 (incl. Mira) / deliver 3 / race 2 / explore 2 / escort 1** = 11 friends.

- **Deliver**: cargo hold slots + HUD readout. Accept loads cargo → sail to destination dock → slot freed → reward.
- **Race**: time-trial rings in order + timer HUD. Out-of-order rings do not advance; finish awards once.
- **Explore**: 3 chart waypoints; visit all → reward.
- **Escort** (highest risk): follow-NPC boat sails a trail to a target; pause/stuck guards; NPC cleaned up on completion. DSL failure route if genuinely blocked: stop, report evidence to planner — planner may replace with a delivery variant. **Never silently ship a broken escort.**
- No Stage 5/6 systems (no save/day-cycle/weather/audio work). Fetch behaviour for fetch friends unchanged.

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester.
**Skipped/partial is reported as such — never counted as pass.** Constants marked † are read from
coder evidence (`docs/stage4-evidence.md`) and checked against actual behaviour, per type.

## Baseline traced at freeze + gap closure (verified in source)

| Item | Baseline |
|---|---|
| Quest engine | Only `fetch` implemented: guarded `startQuest/collectQuestItem/completeQuest` helpers, per-friend state notMet→active→ready→done, reward at Finish dialogue (+pearls/+1 heart, double-click guarded) |
| HUD/dialogue | Focused-friend HUD (hearts + quest line, `updateHUD` on dialogue open), `fillText` templates, per-friend armed 118/170/190, beacons/minimap loops — all generic per friend |
| Stage 3 content | 11 friends one-per-island, fetch configs (2–3 items, rewards: Mira +10, others +8…+12 after gap closure `75fa305`), portraits {skin,hair,shirt,hairStyle,accessory ∈ cap/scarf/glasses/earring/none} |
| Gap closure `75fa305` (HEAD at dispatch) | Rewards all 7–12 (Rook/Elio 14/13→12); accessory enum trimmed to 4+none; Mira entry byte-identical to Stage 2 freeze (drawFriend defaults). Stage 4 must **not regress** any of this |
| World | 11 islands, attempt-seeded scatter 18, visited/charted minimap, sailing/shore/current loops generic over `islands[]` |

## A. Type assignment & configuration

- [ ] A1 Distribution exact: fetch 3 (incl. Mira) / deliver 3 / race 2 / explore 2 / escort 1 = 11; evidence assignment table matches `quest.type` in data for every friend.
- [ ] A2 Mira unchanged: fetch config, items, reward +10/+1, dialogue texts byte-identical to freeze; Mira entry still has no extra fields beyond Stage 2 shape.
- [ ] A3 Fetch friends (the other 2): fetch configs retained from Stage 3 freeze (itemName/items/rewardHearts; rewardPearls 7–12 post-gap-closure) or any change is stated in evidence † and still fetch-completable.
- [ ] A4 Per-type config present and data-driven: deliver (cargo item, source/target, slots †), race (ordered ring positions+count, ring radius †, timer rule †), explore (3 waypoint positions, visit radius †, order rule †), escort (source, target, NPC + follow parameters †) — no per-friend logic branches (type dispatch is generic by `quest.type`).
- [ ] A5 Geometry sanity: every ring centre, waypoint, escort target/source point, and deliver destination lies in-world and in open water (normalized ellipse distance ≥1.0 vs all 11 islands; minima reported); routes between listed points are sailable water (no point inside a shore ellipse).
- [ ] A6 Rewards/hearts: every friend `rewardHearts` = 1, `rewardPearls` positive and in evidence table † matching data exactly; all 11 within 7–12 (gap-closure range preserved — flag any regression to 13/14).
- [ ] A7 State-machine reuse: every type progresses notMet→active→ready→done through the guarded transition helpers (or documented equivalents with the same guards); no type bypasses Accept/Finish guards.

## B. Deliver (cargo slots + HUD)

- [ ] B1 Load on Accept: cargo slot occupied, cargo HUD readout † shows the carried item/slots used; accepted dialogue names item + destination.
- [ ] B2 Persistence: cargo survives sailing, dialogue close/reopen, and pause/resume (HUD still shows load; no dup/loss).
- [ ] B3 Destination arrival frees slot: sailing to the correct destination dock (within stated radius † of target) frees exactly the cargo slot **before** reward; wrong docks do not free it.
- [ ] B4 Pre-accept/wrong-order: passing destination before Accept, or arriving without cargo, frees/advances nothing.
- [ ] B5 Capacity rule †: accepting a second deliver while loaded follows the stated rule (blocked/queued) — driven; slot count never exceeds capacity, never negative.
- [ ] B6 Completion exactly once: completion dialogue with the correct friend † (giver or recipient per design, stated) → Finish awards exactly `rewardPearls` +1 heart once (double-click/Enter guard); done re-talk awards nothing.

## C. Race (ordered rings + timer)

- [ ] C1 Ring order & markers: rings rendered in data order; next-ring indication (beacon/minimap/HUD) distinguishes the current target; ring pass radius † stated.
- [ ] C2 Ordered advance only: crossing ring k+1 before k advances nothing (progress/HUD unchanged); crossing rings in order advances exactly 1 each; revisiting a passed ring does not recount.
- [ ] C3 Timer behaviour: timer starts at the documented trigger †, is displayed in HUD and visibly counts; expiry outcome † (fail/reset/continue) is driven if a limit exists — no reward after expiry if that is the rule, and quest remains restartable (C5).
- [ ] C4 Completion: final ring → ready → Finish dialogue awards exactly reward once (double-click guard), hearts +1.
- [ ] C5 Restart path: after timer expiry (or via stated restart), progress/timer reset cleanly and the race is completable; no stuck active quest.
- [ ] C6 Isolation: race progress/timer unaffected by other quests' sailing/dialogues; race rings do not advance fetch/deliver/explore progress.

## D. Explore (3 chart waypoints)

- [ ] D1 Waypoints: exactly 3 per explore friend in data (open water per A5); HUD/beacons/minimap show progress and remaining waypoints.
- [ ] D2 Visit rule †: entering a waypoint's radius advances exactly 1, in the stated order rule (any-order or ordered per evidence); revisits never double-count.
- [ ] D3 Pre-accept guard: visiting waypoints before Accept counts nothing (post-Accept progress starts 0/3).
- [ ] D4 Completion: 3/3 → ready → return Finish awards exactly reward once (double-click guard).
- [ ] D5 Independence: waypoint visits do not leak into other quests (incl. island charting still behaving per Stage 2).

## E. Escort (follow-NPC boat) — highest risk

- [ ] E1 Config & spawn: source/target † in data; Accept spawns one NPC boat at the source dock; HUD/dialogue states objective + target; NPC actually drawn and moving on canvas.
- [ ] E2 Follow behaviour while sailing: NPC trails the player at a bounded distance (logged player↔NPC distances over time), makes continuous progress along the route (no permanent shore/corner stuck), and neither teleports to the player nor lags unboundedly behind.
- [ ] E3 Long leg: the longest source→target leg is driven end-to-end in harness within a stated frame/time bound † — arrival requires player **and** NPC within target radius † (player alone at target does not complete).
- [ ] E4 Pause/dialogue safety: pause and dialogue-open freeze the NPC (position unchanged while paused); resume continues without teleport, duplication, or failure.
- [ ] E5 Shore safety: sampled NPC positions never penetrate island ellipses (<1.0 normalized) and never produce NaN/stall states; NPC collision response matches player shore behaviour (slide/push-out).
- [ ] E6 Completion & cleanup: arrival → ready → Finish awards exactly reward once (double-click guard); after done the NPC is removed (no lingering boat/marker on canvas or minimap); reload spawns no ghost NPC.
- [ ] E7 Blocked-route honesty: if escort cannot be finished, evidence documents the genuine attempt + failure mode and invokes the DSL escort-blocked route via planner **instead of** shipping it as working. A broken-but-claimed escort is a FAIL; a properly routed block is reported as routed (planner replacement), not pass.

## F. Common: startability, HUD, isolation, guards

- [ ] F1 All 11 startable: every friend's greeting/accepted dialogue renders type-appropriate text with own names/targets/items substituted (no raw `{placeholders}`), and the active HUD line matches its type's progress format.
- [ ] F2 Focused HUD with new readouts: cargo/timer/progress follow the focused friend on dialogue open (switch deliver↔race driven); no stale readout from another quest displayed as current.
- [ ] F3 Isolation matrix spot-drive: progress/rewards/cargo/timer/NPC of friend X never leak to friend Y (at minimum deliver+race+escort pairs driven; fetch isolation from Stage 3 retained).
- [ ] F4 Universal guards: double-Accept and double-Finish are no-ops for every type; Enter-key primary behaves as click; done re-talk awards nothing; pre-accept proximity triggers nothing for any type.
- [ ] F5 Markers per type (active only): fetch violet items, race next ring, explore waypoints, escort NPC + target, deliver destination — visible on world/minimap/HUD per type † and absent when inactive/done (driven at ≥1 friend per new type).
- [ ] F6 Pause/mute/dialogue safety: world freeze on dialogue/pause does not advance timers, NPC, cargo, or progress; resume has no jump/double-advance; mute toggle still works.

## G. Regression: Stages 1–3

- [ ] G1 `node --check` PASS; shipped `docs/stage4-smoke.js` PASS (its per-type drives rerun by QA, not just trusted).
- [ ] G2 `docs/stage3-smoke.js` PASS on this commit (harness updates for type reassignment acceptable only if fetch/Mira assertions not weakened — diff checked).
- [ ] G3 `docs/stage1-smoke.js` + `docs/stage1-probeB.js` PASS (Mira journey, HUD focus both ways unchanged).
- [ ] G4 `docs/stage2-smoke.js` PASS (islands data unchanged vs Stage 2 freeze incl. radii, scatter 18, charted markers).
- [ ] G5 Browser: static serve 200s, headless Chrome zero console errors; at least one driven meeting/start per new type (deliver load, race timer visible, explore progress, escort NPC visible) in browser or stub-with-DOM evidence labelled as such.

## H. Performance & mobile

- [ ] H1 Frame sample: ≥600 rAF intervals over ~10s real Chrome rendering with new-type elements active (rings/NPC/cargo HUD); report n, p50/p95/p99/max, % >16.7/>33.3ms, environment. Stage 3 reference: n=661 p95=16.80ms headless-idle caveat — averages alone are not a result.
- [ ] H2 Mobile emulation (390×844): loads error-free; cargo/timer HUD readouts present and legible; touch controls visible (known 390px HUD/minimap overlap — recheck/report). Touch journey itself skipped unless driven.
- [ ] H3 (expected skip unless driven) 60s soak incl. escort long-leg in a real browser — stub long-leg (E3) is correctness, not soak.

## I. Mutation sanity

- [ ] I1 One deliberate scratch mutation (disposable copy only, never committed) — e.g. make race advance out-of-order, or duplicate a type assignment (breaks distribution), or never free the deliver slot — turns `stage4-smoke.js` red with exit ≠ 0 at the relevant assert. Mutation + red output reported; copy restored.
- [ ] I2 Escort-specific: with the NPC follow disabled/stuck in scratch, the escort drive fails by timeout/assert (not by hanging the harness forever or silently passing).

## J. Hygiene & evidence completeness

- [ ] J1 Commit on the Stage 3 freeze/gap-closure chain, explicit paths only: `game.js` (+ `index.html`/`style.css` only for cargo/timer HUD, committed from clean tree) + `docs/`; `git show --stat` confirms foreign dirty index.html/.gitignore/README/css//js/ not staged or touched.
- [ ] J2 No external/CDN assets (grep + serve log local-only), no secrets, all texts/names original.
- [ ] J3 Evidence states every † constant: type-assignment table, cargo capacity + load/free rules, ring count/radius/timer trigger+expiry, explore radius/order, escort source/target/follow/radius parameters + long-leg bound, reward table (all 7–12, hearts 1). Claims match rerun output.
- [ ] J4 Rerunnable `docs/stage4-smoke.js` proves per-type claims itself (each type driven start-to-finish in harness); skips listed honestly (browser vs stub, soak/touch).

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash + `git show --stat`; per-ID pass/fail/partial/skipped counts (never silencing skips);
type-assignment + constants table; per-type drive logs (incl. escort distance/progress samples and long-leg bound);
isolation + guard results; Stage 1–3 regression results; console log (empty on primary journeys);
frame percentiles + sample size. Any fail routes planner → coder before FREEZE (escort per E7);
Stage 5 does not start yet.
