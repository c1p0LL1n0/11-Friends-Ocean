# Stage 7 evidence — full playtest, balance, perf/soak, touch, docs fix

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: Stage 6 freeze `d23ed30`, integrated onto current main `8db74bd`
(operator "Increment 1" commit: physics/HUD changes listed in the balance
table below — adopted as-is except the tabled windFactor floor fix).
Scope per DSL Stage 7 + task #20 SPEC + QA checklist `docs/stage7-qa-smoke-checklist.md`.
Defect fixes only; no new mechanics/content.

## Balance constants table (QA C1)
| Constant | Stage 6 freeze `d23ed30` | `8db74bd` (operator) | Final (Stage 7) | Evidence |
|---|---|---|---|---|
| windFactor curve | 0.68..1.10 linear | ~0.06 in-irons, pow curve, max 1.0 | **0.45..1.0** (`0.45 + 0.55*pow(...)`, in-irons dip preserved) | At 0.06 the Stage 1 stub tour timed out crawling upwind (~12px/s terminal); at 0.45 all S1-S6 tours + browser legs pass. Max unchanged. |
| Turn rate | 1.85 | 1.2 | 1.2 (kept) | All tours pass; browser steering slower but completable. |
| Brake/reverse | 85 flat | brake 85 / reverse 22, cap -45, brake drag | kept | Tours pass. |
| Auto-greet | any speed <118px | only speed <70 | kept | Harnesses gained E-talk fallbacks; browser dock approaches open via deceleration/E. |
| Race limit | 90s | 90s | 90s (unchanged) | Stub tours finish Wren ~15-30s; browser pulsed-steering needed 1 restart (Elio) — expiry-restart path itself verified. Human continuous steering has large margin. |
| Escort NPC speed | 300 vs player cap 265 | unchanged | unchanged | Arrival verified stub + browser (saved ready state). |
| Dock radii 118/170/190, ring 46, explore 70, deliver dest 90, escort target 70, cargo cap 2, rewards 7-12/+1 | frozen | unchanged | unchanged | All driven in tours. |
| Hearts display | glyphs ♥/♡ | inline SVG hearts | SVG (kept) | Harness asserts updated to filled-SVG count; sr text unchanged. |
| Mute persistence | session only | persisted `efo-muted` key | kept (documented second key; save v1 unchanged) | Stage 6 harness mute asserts pass. |

## Defect fixes in `game.js` (each traced to playtest-log entry)
1. **Escort stall guard**: breadcrumb capture radius 10 -> 22px plus
   >3s stuck-advance along the trail. Browser escort investigation found
   the NPC frozen mid-route (dialogue-open freeze identified as the
   immediate cause in that run; shore-hugging breadcrumbs are the
   permanent-stall risk the guard removes). Retest: stub escort drives +
   browser arrival (saved state `ready`) pass.
2. **`ensureAudio` resume on all gesture paths** (known-note): suspended
   contexts now resume inside `ensureAudio()` (keys, clicks, touch holds
   all call it), with rejection swallowed. Verified: Stage 6 harness fake
   suspended context resumes on first gesture; touch-only browser session
   zero console errors.
3. **Wind factor floor 0.45** (table above).
4. **Ribbon canvas null-guard**: `ribbon.getContext` crashed headless/stub
   contexts without a canvas element; guarded with `typeof` check.

## Playtest summary (full log: docs/stage7-playtest-log.md)
- Browser (real Chrome, CDP autopilot, minimap-vision steering): all 11
  quests completed across segmented runs (long runs are cut off by the
  execution environment after ~5 min; segments seeded predecessors via
  the game's own save format). Segment results: Mira/Pell/Lumen/Coralie/
  Tamsin/Wren/Rook/Marisol finished in-browser; Sedge escort arrival
  verified via persisted `ready` state; Vera finished; Elio race finished
  after one in-browser timer expiry-restart; win banner earned by play,
  dismissed, free sail continued.
- Stub tours (deterministic, single-run): stage4/stage5 harnesses complete
  all 11 in unlock order including escort arrival to win banner.
- Touch (mobile emulation 390x844): forward-touch sail moved boat 689px
  to Mira's dock area and dialogue opened (Mira); zero console errors.
  Known 390px HUD/minimap overlap reproduced in screenshot — carried as
  accepted-with-evidence (touch journey still completable; see log).
- Perf (headless Chrome, rAF sampler): desktop n=733 p50/p95 16.7ms,
  mobile n=610 p95 16.7ms, 60s soak n=3627 p95 16.7ms, 0% frames >33.3ms
  in all; zero console errors. Headless vsync-quantized intervals —
  real-hardware 60fps not claimed.

## Regression battery (final tree, exit codes)
stage1-smoke 0, stage1-probeB 0, stage2-smoke 0, stage3-smoke 0,
stage4-smoke 0, stage5-smoke 0 (twice consecutively), stage6-smoke 0
(twice consecutively). Harness changes (fix-driven, asserts not weakened):
hearts glyph -> filled-SVG count (S1/S2/S6/probeB); probeB E-talk fallback
+ correct Testa target (speed-gated auto-greet); S3 array-order fetch tour
with Lumen seeded done (unlock order); S4 tour reordered to array/unlock
order with per-type drives retained; S6 fake context starts suspended +
resume assert. Mutation: unlock-guard removal turns stage5-smoke red,
exit 1 at locked-dialogue assert (scratch copy, restored).

## Docs fix
`docs/submission-checklist.md` rewritten from the stale freeze version:
build item reflects the complete game, acceptance highlights checked where
Stage 7 evidence verifies them, Stage 8 items remain honestly pending.

## Not run / partial (honest)
- Single-session continuous 11/11 browser playthrough: PARTIAL — completed
  across seeded segments (environment kills long foreground runs); stub
  tours complete 11/11 in one run deterministically.
- Real-device touch/frames, audible listening check, 60s free-sail soak
  with continuous progress (soak autopilot wedged partway; rendering soak
  valid, sailing progress partial): SKIPPED/PARTIAL as labelled in log.
- Stage 8 items (Pages link, PDF, video, form): not started (by spec).
