# Stage 1 evidence — data-driven friends[]/islands[] refactor

Builder: Ocean GameDev Coder (@42viri/ocean-coder) · Lead: Ocean Planner · Verifier: Ocean Validator
Baseline: `f20ed5b` · Stage 1 commit: the commit introducing this file (hash in coder→planner handoff)
Checklist: `docs/stage1-qa-smoke-checklist.md` (QA, parallel) · Contracts: `docs/architect-stage1.md`, designer state list.

## What changed (3 game files + evidence)
- `game.js`: `islands[]` entries gained `dockDir` + `landmark` (no `index===` branches in `drawIsland`);
  singleton `friend{}` → `friends[]` (Mira only, same position/portrait colours/texts);
  global `questPearls` → per-friend `quest.items[]` with `rewardPearls/rewardHearts`;
  per-friend `state/hearts/armed`; `showDialogue(friend,...)`, `drawFriend(friend)` use friend data;
  Accept/Finish actions guarded by state (double-click cannot double-award);
  focused-friend HUD: most recently talked to, else first active/ready, else first notMet, else first.
- `index.html`: hearts row label is generic `#friendLabel` set by JS (no hardcoded name);
  added screen-reader `#friendHeartsText` ("Mira hearts: 0 of 3"); dialogue default name generic;
  help-overlay quest line genericized.
- `style.css`: dialogue portrait uses `var(--portrait-skin/hair, <Mira defaults>)`; `.sr-only` helper.
- `docs/stage1-smoke.js`: rerunnable headless playthrough harness (see below).
- Follow-up hardening (same stage, superseding hash in handoff): stable `id`s on
  islands/friends, friend `islandId` + `dockOffset` with position derived from the
  home isle, and named guarded transitions `startQuest` / `collectQuestItem` /
  `completeQuest` operating on a friend object. Smoke re-run after this change: PASS.

## Checks run by coder (2026-12-15, this machine)
1. `node --check game.js` — PASS (syntax).
2. `node docs/stage1-smoke.js` — PASS, end-to-end on the real `game.js` via DOM/canvas stub
   with synthetic keyboard steering (boat pos/heading recovered from canvas calls):
   - Initial HUD: label `Mira` (from data), `♡♡♡`, sr text `Mira hearts: 0 of 3`, notMet quest line. (B1/D1/D2)
   - Quest pearl sailed over BEFORE accepting does not count; after Accept HUD is `0/3`. (C2)
   - Auto-open <118px at dock: greeting text, primary Accept, portrait CSS vars set (`--portrait-skin #f2c79b` etc.). (B2/D3/A6)
   - Accept → `active`, accepted line, HUD `collect Moon Pearls 0/3`. (B3)
   - Collect 3 Moon Pearls at baseline positions (520,430),(1180,520),(1010,1010) → HUD 1/3, 2/3, then `ready` line. (B4/B5)
   - Return → ready praise, button `Finish quest (+10 pearls)`; double-click Finish → reward applied once (+10 delta exactly). (B6, architect R2)
   - After finish: hearts `♥♡♡`, sr `Mira hearts: 1 of 3`, done HUD line, finished dialogue. (B6/B7/D1)
   - Close, sail >170px away and back → dialogue re-opens with farewell (per-friend re-arm). (C6/B7)
   - E-talk within 190px opens dialogue. (C8 partial: in-range side)
3. Static serve: `python3 -m http.server` → `index.html`, `game.js`, `style.css` all HTTP 200. PASS (A5 partial)
4. Real browser: headless Chrome 1280×800 screenshot + `--dump-dom` — renders baseline framing
   (cottage island, dock, Mira with gold `!`, violet quest pearls, minimap gold dot, compass/wind,
   touch controls); rendered HUD shows focused label/hearts/quest line as above; no console errors in Chrome log. PASS (B1 visual)
5. Grep self-containment: no `http://`, `https://`, CDN refs in `index.html`/`style.css`/`game.js`. PASS (A5)
6. Grep contract: no global `questPearls`, no singleton `friend{}` driving logic, no `index===`
   landmark/dock branches; `Mira` literals remain only in friend/island data definitions
   (plus one pre-JS placeholder line in `index.html` quest row, overwritten on load). PASS (A1–A3 inspection)

## Not run by coder (reported skipped, not pass) — for verifier/QA
- E1–E3 browser frame-time percentiles / 60s soak: SKIPPED (needs real browser timing run; stub is not wall-clock).
- F1–F3 touch-control journey on device/emulation: SKIPPED (touch buttons render in screenshot; hold-to-sail logic unchanged from baseline).
- G1 mutation sanity: SKIPPED by coder (QA/verifier item).
- C1/C3/C4/C5/C7 partial: covered by preserved baseline logic + stub evidence above (taken-flag gating,
  active-only collection, close-without-accept leaves state, reload resets — no save in Stage 1); not each driven explicitly.

## Reviewer rejection fix (task #3, probe B)
Verdict on `f75cea5`: REJECTED — one blocking defect: opening a dialogue set
`focusedFriend` but never called `updateHUD()`, so with a second friend the HUD
label/hearts stayed on the previous friend while their dialogue was open.
Fix: `showDialogue` now calls `updateHUD()` after setting `focusedFriend`
(single choke point for auto-open, E/Talk, Accept and Finish paths).
Re-verification by coder: shipped smoke PASS; probe B replicated with a scratch
data-only second friend (Testa, palm-rest, +7 reward, 2 items): on Testa auto-open
HUD switches to Testa, sailing back to Mira switches HUD back on open — PASS.
Same probe on pre-fix `ba9c3f4` code FAILS at the HUD-label assert (expected
`Testa`, got `Mira`), confirming the probe catches the defect. The probe is
committed rerunnable as `docs/stage1-probeB.js` (`node docs/stage1-probeB.js`:
PASS on the fix, exit 1 on `ba9c3f4`).

## Scope fence
No new islands/friends/content, no new quest types, no save/day-cycle/audio work (Stages 2–6).
Radii (118/170/190), rewards (+10 pearls, +1 heart), positions and Mira texts preserved.
