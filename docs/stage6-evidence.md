# Stage 6 evidence — audio completion (WebAudio only)

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: Stage 5 freeze at `1ff2fad` · Scope per DSL Stage 6 + task #17 SPEC lines.

## What changed (`game.js` only, plus harness/evidence docs)
- **Master chain**: all sound (loops + jingles) routes through one
  `masterGain` -> destination. `setMuted` ramps master gain to 0/1
  (0.05s time constant) and the existing `tone()` muted guard remains, so
  mute is a true master-off for loops and jingles; unmute restores the same
  running loops (no restart/duplication).
- **Waves**: 2s code-generated white-noise buffer, looping source into a
  480Hz lowpass (Q 0.6) into a gain (0.055) whose gain is breathed by a
  0.13Hz LFO (±0.025). No audio files.
- **Pluck loop**: pentatonic (C major) triangle plucks, pattern of 12 steps
  every 0.42s game-time, peak gain 0.11 with 0.38s decay, through the master
  gain. Scheduling lives in `update()` after the pause/dialogue early
  return, so pause/dialogue freeze the loop cleanly.
- **Gulls**: every 4-13s of game time (randomized at runtime), 2-3
  descending sine chirps (start 2100-2600Hz, exponential ramp to x0.62 over
  0.16s, peak gain 0.045). Code-only, no files.
- **Gesture start + safe no-op**: the context and loops are created lazily
  by `ensureAudio()` from existing key/button handlers; unavailable or
  throwing WebAudio leaves `audioCtx` null and every entry point no-ops.
  Suspended contexts resume through the existing keydown resume path.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS.
2. `node docs/stage6-smoke.js` — PASS (real `game.js` under a recording fake
   WebAudio; full Mira journey as the drive vehicle):
   - Loops start on first gesture: master gain connected to destination,
     looping generated noise buffer (>=1.9s) started through a lowpass.
   - During the journey: >=10 pentatonic pluck notes scheduled (94 recorded)
     and >=1 descending gull chirp (15 recorded: ramp to <75% of start freq).
   - Mute: master gain 0, zero pluck notes scheduled while muted over 240
     frames; unmute restores gain 1 and pluck scheduling resumes.
   - `STAGE6_PHASE=noaudio` child phase: full journey completes with no
     WebAudio available (safe no-op).
3. Regressions: stage1-smoke, stage1-probeB, stage2-smoke, stage3-smoke
   (updated), stage4-smoke, stage5-smoke (incl. save child phases) — ALL PASS.
4. Real Chrome (CDP, clean serve): keydown gesture starts the real
   AudioContext loops, mute button label toggles On->Off->On via M key,
   zero console errors/exceptions; screenshot inspected.

## Not run by coder (reported skipped, not pass)
- Audible human listening check: SKIPPED (headless environment; node-graph
  assertions + real-context no-error drive instead).
- Frame percentiles / soak / touch: SKIPPED (Stage 7 scope).

## Constants (QA †)
Master gain mute ramp TC 0.05s; wave buffer 2s loop, lowpass 480Hz Q0.6,
gain 0.055 ± LFO 0.025 @ 0.13Hz; pluck step 0.42s, peak 0.11, decay 0.38s,
scale C-pentatonic; gull interval 4-13s random, chirps 2-3, 2100-2600Hz
start -> x0.62. Excluded: external audio files, voice (per spec).
