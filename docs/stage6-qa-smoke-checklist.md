# Stage 6 QA smoke checklist — WebAudio completion (waves, gulls, pluck, master mute)

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `1ff2fad4a55d4850e9790439f698fbc103501f6d` (Stage 5, verifier-accepted) ·
Gate: verifier-accept, then planner FREEZE. Stage 7 stays closed.

## Scope under test (Stage 6, estimate.agentic lines 104–110 + task #17 SPEC)

Audio completion, WebAudio only — every sound generated in code at runtime:

- **Waves**: filtered-noise loop †, code-generated buffer, gesture-start, mute-gated.
- **Gulls**: random-scheduled descending chirps †, code-only, no files.
- **Pluck**: ukulele-ish pentatonic-pluck loop †, low gain †, code-only.
- **Mute**: master-off = all loops + jingles; resume restores; unavailable context = safe noop.

Headless evidence is **graph/behaviour asserts + zero console errors** (stub `AudioContext`
in Node harnesses recording nodes/connections/params/start/stop, and real Chrome). Actual
audibility/pleasantness cannot be judged headless — evidence must state it as an honest skip,
never as a pass (Stage 7 owns the human playtest).

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester, and the
`AudioContext` state observed in Chrome (running/suspended in headless).
**Skipped/partial is reported as such — never counted as pass.** Constants marked † are read
from coder evidence (`docs/stage6-evidence.md`) and checked against actual behaviour.

## Baseline traced at freeze 1ff2fad (verified in clean clone, not the dirty shared tree)

| Item | Baseline |
|---|---|
| Context lifecycle | `ensureAudio()` lazily creates `window.AudioContext‖webkitAudioContext` inside try/catch (creates under `muted` are skipped); called from keydown/touch/button handlers; keydown also calls `audioCtx.resume()` when suspended (unawaited — rejection behaviour unguarded) |
| Output routing | `tone()` connects each jingle oscillator → own gain → `audioCtx.destination` **directly** (no master gain node exists); short one-shot envelopes only |
| Existing jingles | `sndPickup` (880→1318Hz), `sndQuestPearl` (1046→1568Hz), `sndQuestDone` (523/659/784/1046 arpeggio), `sndClick` (660Hz square) — all gated per-call by `if (!audioCtx \|\| muted) return` |
| Mute | `muted` flag + `setMuted()` syncing `#muteBtn` label (`Sound: On/Off`); KeyM and button both toggle; unmute calls `ensureAudio()`; mute state is **not** in the Stage 5 save fields |
| Loops/scheduling | **None**: no `AudioBuffer`, no loop sources, no filter nodes, no timers/schedulers for sound; grep confirms no audio files (`mp3/wav/ogg`, `new Audio`) anywhere |
| Harnesses | Stage 1–5 Node smokes run with no `AudioContext` global (guarded paths) and under Stage 5 unlock/save tours; they must keep passing with the richer Stage 6 graph stub |

## A. Context lifecycle & gesture-start

- [ ] A1 No autoplay: on page load (fresh profile, no input) no `AudioContext` is created and no loop/chirp/pluck node starts; zero console errors/warnings about autoplay policy. (Stub: zero context constructions before first simulated gesture.)
- [ ] A2 Gesture-start †: the first user gesture (keydown, pointer/touch on controls, button click) creates/resumes **one** context and starts the loops exactly once; evidence states which gestures count. A second, unrelated gesture (another key/click) does not create a second context or duplicate any loop.
- [ ] A3 Suspended-context handling: if the context is `suspended` at gesture time (headless Chrome default), `resume()` is attempted and its promise rejection (if any) is caught — zero unhandled rejections/console errors; game plays identically with a permanently-suspended context (all prior Stage 1–5 journeys).
- [ ] A4 Unavailable-context safe noop †: with `AudioContext`/`webkitAudioContext` undefined, and separately with a constructor that throws, the game loads and plays error-free; every sound entry point (loops start, chirp schedule, pluck schedule, all jingles, mute toggles) is a no-op without throwing. Node harnesses (no audio globals at all) still pass.
- [ ] A5 Single-context invariant: across a long harness drive (many gestures, tutos, dialogue opens, pause/mute cycles, save reloads **within the page**), exactly one context instance is ever constructed; no leaked contexts/nodes per gesture (node counters in stub stay bounded — see D3/I2).

## B. Waves loop (filtered noise, generated buffer)

- [ ] B1 Generated buffer †: noise buffer is created with `createBuffer` at runtime (length/sample-rate/duration † stated), filled in code; no `fetch`/file/`decodeAudioData` of external data (grep + serve log: only `index.html`/`game.js`/`style.css` requested).
- [ ] B2 Filter chain †: buffer source → filter (type/frequency/Q †) → gain (level †) → master chain; node connections asserted in stub, not inferred from prose.
- [ ] B3 Loop correctness: source `loop=true`, started once; buffer loops seamlessly by construction (no per-cycle restart nodes — node count constant over simulated minutes); stopping is via master gain/ctx lifecycle, not by cumulative disconnect/reconnect hacks that break resume (E2).
- [ ] B4 Level sanity †: wave gain value matches evidence and is in the stated low range relative to jingles (graph param assert; loudness itself is honest-skip audibility, Stage 7).

## C. Seagull chirps (random-scheduled, descending)

- [ ] C1 Chirp shape †: each chirp is a code-only oscillator sweep descending in frequency (start/end Hz †, duration †, envelope †) routed through the master chain; asserted from stub automation events (per-chirp `frequency` ramps), multiple chirps sampled.
- [ ] C2 Scheduling †: evidence states the random interval range/source and start condition (after gesture, ctx running); driven over simulated time → chirps occur only within the stated cadence bounds (no chirp storms: minimum gap respected; no chirps before gesture or while context unavailable).
- [ ] C3 Concurrency bound †: overlapping chirps never exceed the stated maximum (or are serialized by design); stub start/stop counts over a long simulated run show no unbounded pile-up of live oscillator nodes.
- [ ] C4 Mute interaction: chirps scheduled while muted produce no audible nodes (master gain 0 suffices only if chirps still route through master — assert routing), and no backlog burst fires on unmute (see F2).

## D. Pluck loop (pentatonic, low gain)

- [ ] D1 Notes/scale †: pluck notes drawn from the stated pentatonic set (frequencies/note names † in evidence); over a harness run every scheduled pluck frequency belongs to the set (assert per note, not just sample).
- [ ] D2 Envelope †: each pluck is a short decaying tone (waveform †, decay/duration †, gain † low relative to master) through the master chain; `stop()` scheduled at envelope end; no stuck-on oscillators.
- [ ] D3 Scheduler integrity †: evidence states timing mechanism (audio-clock lookahead vs interval timer) and tempo/interval †; over simulated minutes: notes keep cadence without drift-stacking (no accelerating repeats), and started/stopped node counts stay balanced (leak check I2).
- [ ] D4 Melody sanity (honest limits): pattern behaviour (random walk vs fixed loop †) matches evidence in stub note sequences; whether it sounds pleasant is audibility — honest-skip, Stage 7.

## E. Master mute (the Stage 6 contract)

- [ ] E1 Master-off everything: with sound on and loops running, toggling mute drives the master gain to 0 (param asserted, ramp duration † if any); waves, gulls, pluck **and** all four jingles (pickup, quest-pearl, quest-done, click) are inaudible through that single gate — including a jingle triggered in the same frame as muting.
- [ ] E2 Resume restores: unmuting restores the exact prior master gain; loops continue without restart/duplication (node counts unchanged across mute→unmute), jingles fire again, chirp/pluck schedules resume without a catch-up burst.
- [ ] E3 Both input paths + label sync: `#muteBtn` click and `KeyM` both toggle; button label (`Sound: On/Off`) always matches actual master state after either path, including rapid double-toggles (idempotent, no stuck-off with label-on or vice versa).
- [ ] E4 Mute before gesture / before context: muting as the very first input creates no context and starts nothing; subsequent gesture while muted starts the context (or not, per †) but stays silent; unmuting afterwards starts loops exactly once (A2 counted from the unmute gesture).
- [ ] E5 Mute vs save/reload †: mute state across page reload matches evidence (spec fields do not include it → expected default-on after reload, loops still gesture-gated); a legitimately saved game (Stage 5) plus this commit loads with correct audio defaults either way.
- [ ] E6 No-media-keys/console errors: mute/unmute spam (10 toggles) in stub and headless Chrome produces zero console errors and zero unhandled promise rejections.

## F. Pause, dialogue, visibility interactions †

- [ ] F1 Pause/help behaviour †: evidence states whether loops/schedulers run, suspend, or continue under the pause overlay and during dialogue; behaviour matches in stub (node/gain/schedule asserts) and is consistent with Stage 1–5 freeze semantics for gameplay (pause must still freeze race timer/escort/save side-effects — audio must not sneak-update game state).
- [ ] F2 Hidden-tab / backlog guard: after a long hidden/suspended interval (simulated by advancing harness time while ctx suspended or timers starved), returning produces **no burst** of queued chirps/plucks and no error burst; scheduler resumes from “now”, not from accumulated backlog.
- [ ] F3 Dialogue/click sounds: dialogue button clicks and quest jingles still route through master and respect mute while dialogue is open (short one-shots are not double-fired by the new graph).
- [ ] F4 Visibility/resume errors: `visibilitychange`/focus-return paths (if any) and repeated `resume()` calls produce zero console errors in Chrome; context state transitions are logged in evidence runs.

## G. Regression: existing jingles & Stages 1–5

- [ ] G1 Jingles preserved through master chain: pickup, quest-pearl, quest-done arpeggio, and click each still create their baseline oscillator notes/envelopes (frequencies from freeze traced above) now routed osc→gain→master; muted → master 0 gates them without removing nodes.
- [ ] G2 `node --check game.js` PASS; shipped `docs/stage6-smoke.js` PASS (its node-graph asserts rerun by QA, incl. fake-context lifecycle counts).
- [ ] G3 `docs/stage5-smoke.js` PASS (save/unlock/win/tint/gust drives unaffected; harness AudioContext stub upgrades must not weaken Stage 5 asserts).
- [ ] G4 `docs/stage4-smoke.js` + `docs/stage3-smoke.js` PASS (harness diffs, if any, are audio-stub-only and order/save adaptations from Stage 5 retained).
- [ ] G5 `docs/stage1-smoke.js` + `docs/stage1-probeB.js` + `docs/stage2-smoke.js` PASS (no-audio harness mode still exercises guarded paths).
- [ ] G6 Browser: static serve 200s, headless Chrome zero console errors on fresh load, after keyboard gesture, after touch-button gesture, and after mute spam; context state (headless suspended vs running) reported honestly with each run.

## H. Performance & mobile

- [ ] H1 Frame sample: ≥600 rAF intervals over ~10s real Chrome rendering with the audio graph started (post-gesture, loops running as far as headless allows); report n, p50/p95/p99/max, % >16.7/>33.3ms, environment + ctx state. Stage 5 reference: n=650 p95=16.7–16.8ms.
- [ ] H2 Node/timer boundedness (simulated soak in stub): over ≥10 simulated minutes, live oscillator/source node count returns to baseline between chirps/plucks, valid start/stop pairing holds, and no unbounded `setInterval` accumulation (timers count constant).
- [ ] H3 Mobile emulation (390×844): loads error-free; a touch gesture (tap control) unlocks audio without debugger/console errors; mute button reachable/tappable and label legible; touch controls visible (known 390px HUD/minimap overlap — recheck/report). Touch journey itself skipped unless driven.
- [ ] H4 (expected skip unless driven) Real-device audio latency/quality, Bluetooth/speaker routing, 60s+ human soak — Stage 7. Headless graph asserts are correctness, not audibility.

## I. Mutation sanity

- [ ] I1 Master-gate bypass mutation (scratch copy only): route oscillators straight to destination (or force master gain 1 under mute) → `stage6-smoke.js` red with exit ≠ 0 at the mute assert. Mutation + red output reported; copy restored.
- [ ] I2 Duplicate-loop mutation: scratch copy that starts the waves/pluck scheduler on every gesture → stage6-smoke red at the exactly-once/node-count assert (bounded run, no hang).

## J. Hygiene & evidence completeness

- [ ] J1 Commit on the Stage 5 freeze chain, explicit paths only: `game.js` (+ `index.html`/`style.css` only if mute UI changed, from clean tree) + `docs/`; `git show --stat` confirms foreign dirty files (`.gitignore`/`README.md`/`docs/submission-checklist.md`/`css/`/`js/` in shared tree) not staged or touched by the builder commit.
- [ ] J2 No external audio/assets: grep for audio files/`decodeAudioData`/`new Audio(`/URLs is clean; serve log shows only local `index.html`/`game.js`/`style.css` (+ docs not served in play); no secrets; all sound code-generated.
- [ ] J3 Evidence states every † constant: gesture set, buffer length/rate, filter type/freq/Q, wave gain, chirp freq sweep/duration/interval-range/random source, pluck scale/notes/waveform/envelope/gain/tempo/scheduler mechanism, master gain muted/unmuted + ramp, pause/dialogue/visibility behaviour, mute persistence rule, unavailable-context behaviour.
- [ ] J4 Rerunnable `docs/stage6-smoke.js` proves claims itself (fake-`AudioContext` graph asserts: lifecycle counts, routing, params, schedules, mute gate, unavailable noop); audibility and real-device items listed as honest skips, not passes.
- [ ] J5 Scope fence: no Stage 7 playtest/balance changes, no new content, no changes to Stage 1–5 constants (quest rewards/radii/speeds/cargo/race/save format/unlock) smuggled in with audio work — diff-checked. Save format **unchanged** unless evidence justifies and Stage 5 round-trip still passes (G3).

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash + `git show --stat`; per-ID pass/fail/partial/skipped counts (never silencing skips);
† constants table (buffer/filter/gains, chirp sweep+cadence, pluck scale/tempo/scheduler, master
values, pause/visibility rules); node-graph assert logs (context count, routing, params, node
boundedness); mute-gate drive log (on→off→on with jingles+loops); unavailable-context drive log;
headless Chrome console log (empty) with ctx state per run; frame percentiles + sample size;
audibility explicitly skipped. Any fail routes planner → coder before FREEZE.
