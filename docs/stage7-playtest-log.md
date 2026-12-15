# Stage 7 playtest log

Driver: `docs/stage7-browser-drive.js` (CDP, minimap-vision steering,
DOM dialogue/HUD assertions). Logs referenced: `/tmp/opencode/drive-out*.txt`
(runner-local). Runs below are real-browser unless labelled stub.

## Browser segments (integrated tree unless noted)
Segment A (full run, pre-integration physics): Mira✓ Pell✓ Lumen✓
Coralie✓ Tamsin✓ Wren✓(race) Rook✓ Marisol✓ — 8 finishes with exact
rewards; escort arrival poll timed out (driver detection flaw; saved
game state afterwards showed Sedge `ready/arrived:true`, screenshot
`stage7-escort-stuck.png` inspected: boat at Lagoon approach, NPC marker
merged at target). Dialogue-open freeze during poll identified as the
freeze mechanism (by design); driver poll patched to dismiss dialogues.
Segment B (seeded predecessors of Marisol): Marisol✓; escort arrival
verified via persisted save state (`ready`) while centroid poll still
timed out (minimap green-centroid detection unreliable after the
`8db74bd` minimap restyle) — game arrival itself CONFIRMED.
Segment C (seeded predecessors of Vera): Vera✓; environment killed the
driver process during Elio's race (game/Chrome unaffected; inspect showed
Elio race active 0/3, zero errors).
Segment D (seeded predecessors of Elio): Elio race completed after one
in-browser 90s expiry-restart (attempt 0 ended 0/3 at giver check,
attempt 1 finished clean); win banner shown + dismissed; final pearls
117 (seed 102 + Elio 12 + 3 regular pickups); zero console errors.
Segment E (perf-only): desktop n=733 p50/p95 16.70ms max 16.80ms
0% >33.3ms travelled 1672px; soak 60s n=3627 p50/p95 16.70ms max 16.80ms
0% >33.3ms travelled 638px (autopilot wedged partway — rendering soak
valid, continuous progress partial); mobile n=610 p95 16.70ms.
Touch (390x844 emulation): forward touch held moved boat 689px to
Mira's dock; dialogue opened (Mira greeting, Accept/Close visible);
zero console errors. Screenshot shows known HUD/minimap overlap at
390px (minimap covers HUD card right edge; quest text still legible;
touch buttons reachable) — carried as accepted-with-evidence per QA I3.

## Stub tours (deterministic, same game code)
- stage5-smoke: unlock-order 11/11 to win banner + save round-trip +
  corrupt + crafted capacity child phases. PASS (twice consecutively).
- stage4-smoke: per-type drives incl. escort trail/pause/arrival. PASS.
- stage1/2/3/6 + probeB: PASS (see evidence regression list).

## Defect encounters during playtest
1. Escort NPC freeze investigations (Segments A/B): root causes were
   (a) dialogue-open update freeze (by design, driver-side dismiss fix),
   (b) shore-hugging breadcrumb capture risk — fixed in game (capture
   22px + stuck-advance guard), retested in stub + browser arrival.
2. Upwind crawl under `8db74bd` wind curve: Stage 1 stub tour timed out
   on Mira pearl 1 (factor 0.06 in irons). Fixed by windFactor floor
   0.45 (balance table in evidence); all tours pass after.
3. Ribbon canvas null crash in non-canvas contexts: guarded.
4. Suspended-audio touch path: `ensureAudio` resume fix; Stage 6 fake
   context now starts suspended and asserts resume-on-gesture.

## Balance observations
- Race 90s: stub completions ~15-30s; browser pulsed-steering needed one
  restart (Elio) — limit kept, expiry-restart path proven in browser.
- Escort leg (Seagull Rock -> Lagoon, ~1250px): stub arrival well within
  bounds; browser arrival verified via save state.
- No dock approach was unreachable in tours; Marisol/Vera docks are 79px
  apart — E-talk picks nearest, offset-retry used in browser driver.
