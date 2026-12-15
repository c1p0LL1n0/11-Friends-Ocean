# Stage 5 evidence — day cycle, gusts, save, win state, unlock order

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: Stage 4 freeze chain at `1c49e31` (+ planner protocol commit `462b5ff`)
Scope per DSL Stage 5 + planner SPEC lines on task #14.

## What changed (`game.js`, `index.html` win banner, `style.css` banner style)
- **Day cycle (tint only)**: 120s period, phases dawn/day/dusk with smooth
  keyframe interpolation (`DAY_KEYS`, `dayTintColor`), applied as a full-canvas
  overlay after the world render. No gameplay effect.
- **Weather gusts**: 6s gust episodes every 25s (`gustStrength` sine envelope)
  swing `windAngle` by up to ±0.9 rad and boost `windFactor` up to +25%.
  No damage. The compass wind arrow draws `windAngle()`, so gusts are
  compass-reflected automatically.
- **Save/load**: versioned key `eleven-friends-ocean.save.v1`; fields =
  pearls, winShown, visited island ids, and per-friend state/hearts plus
  per-type progress (fetch itemsTaken, deliver loaded/delivered — i.e. cargo,
  race raceIndex, explore waypointsTaken, escort arrived). Saved on every
  quest transition, chart visit, pearl pickup and `beforeunload`. Load runs
  at boot with shape validation; corrupt/wrong-version/unavailable storage
  resets to defaults (no console errors). Escort active on load respawns
  its NPC at the giver dock; race timer restarts at 0; cargo capacity is
  re-enforced (max 2 loaded) against crafted saves.
- **Unlock order**: friends[] order is the chain. A friend is locked while
  their predecessor is not done: locked `notMet` dialogue shows their
  templated `lines.locked` with Close only (no Accept), and `startQuest`
  re-guards. The gold `!` beacon shows only on the current target (first
  not-done friend) when notMet/ready.
- **Win state**: when all 11 friends are done the win banner shows once
  (`winShown` persisted), dismissible via Keep sailing; free sail continues.
- No audio/content changes (Stage 6 / later). Mira entry and Stage 1-4
  quest configs untouched.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS.
2. `node docs/stage5-smoke.js` — PASS:
   - Tint at cycle positions: dawn `rgba(255,150,70,0.160)`, day
     `rgba(231,229,240,0.026)` (~45s), dusk `rgba(94,63,131,0.195)` (~85s) —
     three distinct phases of the 120s cycle, driven on the real renderer.
   - Gusts: compass wind-arrow rotation swings >0.4 rad between calm
     (cycle c≈0) and gust-peak (c≈3) windows.
   - Unlock: Pell dialogue before Mira done shows templated locked greeting
     (`mending nets`), HUD focus Pell, and NO Accept primary.
   - Array-order tour: all 11 quests completed in unlock order (fetch x3,
     deliver x3, race x2 incl. Wren timer expiry/restart, explore x2,
     escort trail/pause/arrival/cleanup) with exact rewards/hearts.
   - Win: banner appears after Elio (last friend) finishes, dismisses via
     Keep sailing.
   - Save round-trip (child process): tour save reloaded in a fresh game
     instance — pearls match (>=114 quest pearls), Mira hearts 1/3
     persisted, charted minimap markers persisted (>=3), win banner not
     reshown (winShown persisted). Corrupt-save child phase: defaults
     restored (0 pearls, Mira 0/3), no crash.
3. Regressions: stage1-smoke ALL PASS; stage1-probeB PASS; stage2-smoke PASS;
   stage3-smoke PASS (harness: Lumen seeded done in save so Coralie is
   unlocked; fetch asserts retained, non-fetch startability); stage4-smoke
   PASS (harness tour reordered to array/unlock order; per-type drives
   unchanged).
4. Mutation (scratch copy only): removing the unlock guard
   (`isLocked -> false`) turns stage5-smoke red at "locked dialogue has no
   Accept primary", exit 1.
5. Headless Chrome (static serve of the committed tree): spawn render with
   dawn tint, zero JS console errors.

## Not run by coder (reported skipped, not pass)
- Frame percentiles / 60s soak / real-device touch: SKIPPED (Stage 7 scope).
- Browser per-type sails and save-across-reload in a real browser profile:
  PARTIAL — save round-trip proven via fresh-instance child phases in the
  stub harness; real-browser persistence uses the same localStorage API.

## Constants summary (for QA † checks)
Day period 120s (40s/phase, interpolated; cycle restarts at dawn on load —
game time is not saved); gust cycle 25s/6s, swing ±0.9 rad, factor boost
x1.25 max, deterministic time-based (no RNG); save key
`eleven-friends-ocean.save.v1` version 1, triggers = every quest transition,
chart visit, pearl pickup, `beforeunload`; cargo capacity 2 (Stage 4;
crafted-save capacity child phase in stage5-smoke proves 2/2 persistence
across reload and slot freeing on delivery); unlock = friends[]
predecessor-done chain.
