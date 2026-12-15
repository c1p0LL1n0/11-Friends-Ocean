# Stage 7 QA smoke checklist — full playtest, balance, perf/soak, touch, docs fix

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `d23ed309b249f3a0f807c18d03f277563252bf36` (Stage 6, verifier-accepted) ·
Gate: verifier-accept, then planner FREEZE. Stage 8 (submission pack) stays closed.

## Scope under test (Stage 7, estimate.agentic lines 112–118 + task #20 SPEC)

Final playtest and balance pass over the complete game (Stages 1–6 systems frozen).
**Defect fixes only — no new mechanics or content.**

- **Playtest**: all 11 quest chains start-to-finish in unlock order, browser-driven
  dock-to-dock, to the win state.
- **Balance**: speeds, dock radii, spacing, race 90s, escort speed — constants may change
  **only** with an evidence table (before/after + reason per constant).
- **Perf**: 60fps smoke on desktop + mobile emulation (percentiles), 60s soak,
  zero console errors on the primary journey.
- **Touch**: driven sail + talk journey using on-screen buttons (real journey, not load-only).
- **Known note**: `ensureAudio` resume on the touch/pointer path — verify-or-fix.
- **Docs**: `docs/submission-checklist.md` stale-fix, clean-tree version.
- **Evidence/PR**: `docs/stage7-evidence.md` + playtest log; regression S1–S6 + probeB.

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester, input method
(keyboard/touch), `AudioContext` state where observable.
**Skipped/partial is reported as such — never counted as pass.** Constants marked † are read
from coder evidence (`docs/stage7-evidence.md` + playtest log) and checked against behaviour.

## Baseline traced at freeze d23ed30 (verified in clean clone, not the dirty shared tree)

| Item | Baseline |
|---|---|
| Game systems | Complete: 11 friends/islands, 5 quest types in unlock order, save v1 (pearls/friend-state/visited/cargo), day tint 120s, gusts, win banner, waves/gulls/pluck via master gain |
| Audio resume paths | `audioCtx.resume()` is called **only** in the keydown path (when suspended). `bindHold()` pointerdown (touch sail/turn buttons) calls `ensureAudio()` but never resumes — a touch-only session can leave the context suspended with pluck notes stacking at frozen audio time (Stage 6 QA finding). This is the spec's verify-or-fix note |
| Balance constants † inventory | Boat accel 170 (fwd, ×windFactor 0.68–1.10, ×gust ≤1.25) / 85 back, speed cap 265px/s, shore ellipse DIFF 1.03; dock radii: auto-open 118, re-arm >170, talk (E) 190; island radii rx205–245/ry150–175 with spacing enforced in smokes; quest radii: race ring 46, explore 70, deliver dest 90, escort target 70; race limit 90s; escort NPC 300px/s, breadcrumb every 14px; cargo capacity 2; rewards 7–12 pearls/+1 heart |
| Perf references | Stage 5 QA: n=650 p95 16.7–16.8ms headless idle; Stage 6 QA: n=650 p95 16.7ms post-gesture sailing. No 60s soak has ever been run; no mobile frame sample with systems active |
| Touch | On-screen hold buttons (turnL/turnR/fwd/back) + Talk button exist and render at 390×844; touch journeys beyond load/mute-tap were **not** driven in Stages 1–6 QA (partial, carried). Known 390px defect: minimap overlaps HUD quest text (HUD rect [12,12,220,145] vs minimap [186,58,124,95] measured Stage 5/6) |
| Docs | `docs/submission-checklist.md` at freeze is stale: item 1 still says repo contains only docs / build not started, all acceptance highlights unchecked — despite the game being complete through Stage 6. The shared tree also carries a foreign dirty edit of this file (not the committed version) |

## A. Full playthrough — browser-driven (headline Stage 7 evidence)

- [ ] A1 Dock-to-dock browser playthrough: in real Chrome (CDP keyboard pulses + HUD/screenshot feedback), sail spawn → each friend in unlock order → complete all 11 quests → win banner **earned by play** (not preset by seeded save). Playtest log records per-leg: target, start/end HUD state, pearls delta, errors. Zero console errors for the whole run.
- [ ] A2 Per-type browser completion: at least one full start-to-finish completion **in the browser** for each type (fetch, deliver incl. cargo HUD, race incl. timer HUD visible ticking, explore 3/3, escort with NPC visible following) — stub completions from Stages 4–5 do not substitute for A1's type coverage; any type not browser-completed is partial with the stub evidence labelled.
- [ ] A3 Win state earned: final Finish triggers the banner in-browser; dismiss via Keep sailing; free sail continues (sail + pickup after banner works); reload after earned win shows no re-award (persisted winShown from actual play, not a seed).
- [ ] A4 Journey edges in browser: shore contact (no stuck/damage), wrong-dock/destination passes, dialogue auto-open dismissal en route, pause (P) + resume mid-quest, mute (M) mid-quest — each at least once during A1 or a labelled side-drive, zero errors.
- [ ] A5 Save continuity during playthrough: at least one mid-run browser reload (after a Finish and mid-quest with cargo or race progress) resumes the correct state and the run completes from there (no seeded shortcuts for this leg).

## B. Touch journey (driven, real buttons)

- [ ] B1 Touch sail: at 390×844 (touch emulation), press-and-hold the forward touch button → boat visibly moves (minimap/screenshot/HUD evidence); release → boat decelerates to drift/stop; turn buttons alter heading (before/after compass or minimap position).
- [ ] B2 Touch talk/quests: sail (touch) to the first dock, tap Talk (or auto-open) → dialogue opens; tap Accept; tap through dialogue buttons to Finish a quest by touch alone where reachable in the drive (at minimum: accept + one touch-driven collect/deliver leg segment with screenshot/HUD evidence).
- [ ] B3 Touch audio unlock (known-note, see E): touch-only session (no keyboard events at all) → after touch gestures, audio context is running (stub spy or browser-observable behaviour per evidence method †) and loops are not stacking silently at frozen time.
- [ ] B4 Touch ergonomics at 390px: hold/Talk/mute buttons reachable and tappable without the minimap/HUD overlap blocking taps; any blocked-tap or obscured-text defect from the known overlap is reproduced and logged (fix or explicit accept-with-evidence — see I3).

## C. Balance constants (evidence-table discipline)

- [ ] C1 Constants table †: evidence lists every Stage 7-touched constant with freeze value → final value → measured effect (leg times, completion rates, frame cost) → justification. Untouched constants are listed as verified-unchanged (diff-verified vs d23ed30: speeds, radii, spacing, race 90s, escort/cargo/reward numbers).
- [ ] C2 Sailing feel: measured leg times between representative docks (short/medium/long) in browser or harness at final constants; no leg requires >2× the median effort proxy (state the proxy †), no shore-trap points on shortest paths (autopilot tours in S1–S6 smokes are the regression net — they must still pass).
- [ ] C3 Dock radii playtest: auto-open (118), re-arm (170), talk (190) behaviour feels consistent at final values — no friend whose dock is unreachable/un-talkable due to neighbouring shore/current (drive each dock approach in A1 log).
- [ ] C4 Race 90s fairness: worst-case ring tour (Wren 4 rings) completable within limit at final speeds with margin stated (timer remaining at finish in harness/browser evidence); expiry-restart path still works.
- [ ] C5 Escort fairness: longest (only) leg completable without NPC stuck/teleport; NPC speed vs player cap relationship (300 vs 265) unchanged or evidence-justified.
- [ ] C6 No reward/programme drift: rewards remain 7–12, cargo capacity 2, hearts 1 — any change needs the C1 table plus planner-visible rationale (spec: constants only with evidence table).

## D. Performance & soak

- [ ] D1 Desktop frame smoke: ≥600 rAF intervals (~10s+) in real Chrome with full systems active (quest active, tint+gusts cycling, audio loops started post-gesture); report n, p50/p95/p99/max, % >16.7/>33.3ms, environment + ctx state. Budget reference: GAME.md smooth 60fps; Stage 6 QA p95 was 16.7ms sailing.
- [ ] D2 Mobile-emulation frame smoke: same methodology at 390×844; percentiles reported separately (not pooled with desktop); any p95 >33ms class regression vs desktop is called out with the likely draw-list cause (tint overlay, minimap, audio graph).
- [ ] D3 60s soak (real browser): continuous sailing/driving for ≥60s wall-clock with quests progressing (or autopilot legs), periodic saves firing, day phase + gust episode + chirp/pluck cycles occurring; report frame percentiles first-10s vs last-10s (no degradation trend), JS heap if exposed, and zero console errors throughout.
- [ ] D4 Node/timer boundedness under soak (stub harness): simulated ≥10min game time → live audio node count returns to baseline between events, save payload size stable, no accumulating intervals/listeners (Stage 6 balance counters as starting point).
- [ ] D5 Save-write behaviour under real play: write frequency during active play (pickups/finishes/charting) causes no visible frame spikes in D1 samples (max frame annotated); payload stays state-sized (~1KB at freeze).

## E. Audio known-note: resume on touch/pointer path (verify-or-fix)

- [ ] E1 Touch-path resume verification (stub spy): pointerdown on hold buttons, Talk, and mute button with a suspended fake context → `resume()` is invoked on pointer/touch gestures (not only keydown), or evidence documents the exact alternative (e.g. context created already-running on touch in Chrome) with spy proof per path.
- [ ] E2 Suspended stacking fixed or bounded: with ctx suspended, pluck/gull scheduling does not accumulate notes at frozen audio time (Stage 6 finding: 23 plucks at t=0 in 10s); after fix, suspended-phase schedule count is 0 or resume-stacked notes are impossible by construction.
- [ ] E3 Denied-resume rejection handled: `resume()` promise rejection (stub phase) produces zero unhandled rejections/console errors (Stage 6 finding: 1 unhandled in stub).
- [ ] E4 No regression to keydown path: keyboard gesture still creates exactly one context, loops start once, mute behaviour unchanged (Stage 6 probe rerun or equivalent spot-drive labelled).
- [ ] E5 Browser touch session: touch-only Chrome session (tap sail button, then mute tap): zero console errors; mute label syncs; if ctx state is observable via CDP/page context in evidence method †, it is reported (running vs suspended) rather than assumed.

## F. Cross-system regression battery (final tree)

- [ ] F1 `node --check game.js` PASS; `docs/stage7-smoke.js` (if shipped) PASS and its playtest/balance asserts rerun by QA.
- [ ] F2 All prior smokes PASS on the exact commit: `stage6`, `stage5` (incl. save/corrupt/capacity child phases), `stage4`, `stage3`, `stage2`, `stage1`, `stage1-probeB` — exit codes recorded per file.
- [ ] F3 Harness-diff audit: any Stage 1–6 harness change in Stage 7 is fix-driven and does not weaken/delete prior asserts (diff reviewed; tours still cover all types, exact rewards, guards, geometry, save phases).
- [ ] F4 Freeze-data integrity: Mira/Pell/Coralie quest objects, type assignment, rewards 7–12, island data — byte/value-identical to d23ed30 unless a C1-table constant legitimately changes (then diff is exactly the tabled change).
- [ ] F5 Save compatibility: a Stage-5-format (v1) save produced at freeze loads correctly on the final tree (seeded freeze save → same pearls/states/visited/cargo on final; Stage 6 audio defaults apply); final-tree save still `version:1` unless a tabled, evidence-justified migration is driven both ways.
- [ ] F6 Flake check: stage5+stage6 smokes run twice consecutively on the final tree → both exit 0 (gust randomness, save timing, audio scheduling are deterministic enough for gates).

## G. Docs fix — submission checklist (clean-tree version)

- [ ] G1 Clean-tree provenance: committed `docs/submission-checklist.md` is the coder's clean-tree version at the Stage 7 commit (diff vs d23ed30 version reviewed line-by-line); the foreign dirty shared-tree edit of this file is not silently adopted — any status change traces to playtest evidence.
- [ ] G2 Statuses truthful at freeze: build item reflects the complete playable game (static serve works — actually served and loaded in G4), acceptance highlights checked only where verified in Stage 7 evidence (playable start-to-finish, 11 friends, zero-error journey, frame budget, offline/static, touch present, no external assets, no secrets).
- [ ] G3 No Stage 8 overclaim: playable-link/PDF/video/form items remain honestly pending (Stage 8 owns them); dates/commit references current; AI-disclosure item points to README accurately without inventing tools/models.
- [ ] G4 Run-instructions accuracy: README/submission run steps (`python3 -m http.server`, open `index.html`) executed verbatim from a clean checkout of the final commit in QA (fresh clone, no install) → game loads error-free.
- [ ] G5 README consistency spot-check: controls listed (WASD/arrows, E talk, P pause, M mute, touch buttons), save behaviour, and original-assets statement match the final game; stale Stage 1/prototype wording corrected or explicitly flagged for Stage 8.

## H. Defect-fix scope fence

- [ ] H1 Fix traceability: every `game.js` change vs d23ed30 maps to a playtest-log defect entry (repro steps → fix → retest result); no unexplained diff hunks.
- [ ] H2 No new mechanics/content: no new quest types/friends/islands/systems; diff review confirms fixes + C1-tabled constants only (audio resume fix and docs are in-spec; anything else is a scope fail routed to planner).
- [ ] H3 Balance-change gate: any constant change without a C1 evidence-table row (before/after/measured effect) is a FAIL for C1/C6, even if play feels better.

## I. Mobile & responsive final check

- [ ] I1 390×844 primary journey (touch): load → sail → talk → accept/objective legible without keyboard; zero console errors.
- [ ] I2 Desktop + mobile frame percentiles reported (D1/D2 cross-ref) — mobile result is a reported number, not an assertion of 60fps on real hardware (honest label †).
- [ ] I3 Known overlap defect disposition: minimap-over-HUD overlap at 390px is either fixed (screenshot + re-measure) or explicitly accepted in evidence with the B4 tap/legibility results; silently carrying it is a partial.

## J. Mutation / final sanity

- [ ] J1 One deliberate scratch mutation tied to a Stage 7 fix (e.g. revert the touch-resume fix, or break a C1-tabled constant) turns the relevant smoke/playtest-drive red with exit ≠ 0 at the expected assert; copy restored/removed.
- [ ] J2 Revert-sanity for the headline fix: if no code fix shipped (evidence claims verify-only), mutating the verified behaviour (e.g. removing pointer-path resume) is caught by stage7/stage6 smokes — i.e. the gate can actually fail for the known-note behaviour.

## K. Hygiene & evidence completeness

- [ ] K1 Commits on the Stage 6 freeze chain, explicit paths only (`game.js`, `docs/` incl. playtest log + submission fix; `index.html`/`style.css` only if a logged defect fix requires it, from clean tree). Foreign dirty shared-tree files (`.gitignore`, `README.md` dirty edits, `css/`, `js/`, dirty `docs/submission-checklist.md` pre-fix state) are not swept in by accident — `git show --stat` per commit reviewed.
- [ ] K2 Self-contained final check: clean-clone serve log shows only local files; grep clean for external URLs/CDN/audio files/secrets in `game.js`/`index.html`/`style.css`/`docs/stage7-*`.
- [ ] K3 Evidence completeness †: playtest log (legs, types, timings, errors), balance constants table, perf percentiles + sample sizes + environments (desktop/mobile/soak), touch-journey log, audio known-note verdict (verified/fixed + method), regression exit codes, docs-fix diff summary. Skips stated honestly (real-device hardware, audibility quality, Stage 8 items).
- [ ] K4 Rerunnable artefacts: any new harnesses committed under `docs/` rerun green by QA from clean clone; playtest drives that cannot be automated are logged with enough timing/input detail to reproduce manually.

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash(es) + `git show --stat` per commit; per-ID pass/fail/partial/skipped counts for
this checklist (never silencing skips); playtest log path with per-leg results and browser/version;
balance constants table (every touched constant + verified-unchanged list); perf/soak percentile
tables (desktop, mobile, soak first-vs-last); touch-journey log; audio known-note resolution
(verify-or-fix + spy/browser proof); regression battery exit codes incl. twice-run flake check;
submission-checklist diff summary with per-status justification. Any fail routes planner → coder
before FREEZE. Stage 8 does not start yet.
