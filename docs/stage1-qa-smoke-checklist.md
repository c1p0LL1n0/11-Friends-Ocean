# Stage 1 QA smoke checklist — data-driven refactor

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA this stage**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Gate: verifier-accept on the exact coder commit, then FREEZE. Do not start Stage 2 before that.

## Scope under test (Stage 1, estimate.agentic)

Refactor the single hardcoded `friend` / `islands` / `questPearls` in `game.js` into:

1. Data-driven `friends[]` + `islands[]` arrays.
2. Per-friend quest state machine: `notMet -> active -> ready -> done` (generalized, per friend).
3. Generic hearts/friend HUD (not Mira-only).
4. Parameterized friend drawing/portrait data.

Preserve existing behavior end-to-end. Later stages must be able to add
10 friends / more islands without code forks — Stage 1 does **not** need that content.

## Baseline traced (commit f20ed5b, verified in source)

| Item | Baseline value |
|---|---|
| Islands | 3: Mira's Isle (700,700), Palm Rest (1950,500), Rocky Cay (2120,1420) |
| Friend | Mira, dock at islands[0]+(235,118) = (935,818), `hearts: 0` |
| Quest pearls | 3 Moon Pearls at (520,430), (1180,520), (1010,1010) |
| States | `notMet -> active -> ready -> done`; `ready` after 3rd pearl |
| Reward (`ready -> done`) | +10 pearls on `pearlCount`, `hearts = 1`, HUD hearts `♡♡♡ -> ♥♡♡` |
| HUD texts | notMet: "Sail to Mira's dock…"; active: "collect Moon Pearls n/3"; ready: "return to Mira"; done: "Mira trusts you (+1 heart)…" |
| Dialogue radii | auto-open < 118 (re-armed only after leaving > 170), Talk/E < 190 |
| Spawn | boat (300,760) |

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record for each run: commit hash, browser + version, viewport/OS, date, tester.
**Skipped / not-run is reported as skipped — never counted as pass.**

## A. Data & contract checks (code + runtime)

- [ ] A1 `friends[]` is an array; Mira is an entry with `name`, position, `state`,
      `hearts`, quest progress, and portrait/drawing parameters (skin/hair/shirt/
      accessory-style fields or equivalent) — no remaining singleton `friend{}` logic
      driving dialogue, HUD, approach, drawing, or minimap.
- [ ] A2 `islands[]` still holds the same 3 islands with identical name/x/y/rx/ry/palms
      (content preserved); shore collision, current, drawing, minimap, and pearl
      scatter all iterate the array generically.
- [ ] A3 Quest pearls belong to the friend's quest data (per-friend), count = 3 for Mira,
      positions unchanged from baseline table above.
- [ ] A4 Each friend entry carries its **own** state/questGot/hearts/armed flag —
      mutating one friend's state must not mutate another's (verify by inspection;
      add a throwaway second data entry locally if needed, do not commit it).
- [ ] A5 No runtime external/CDN assets: grep `game.js`/`index.html`/`style.css` for
      `http://`, `https://`, `cdn`, external `<script src>`/fonts/images; network tab
      during play shows only local files. No secrets in repo.
- [ ] A6 Portrait/drawing reads parameters from friend data (changing a data value
      changes the drawing) instead of a Mira-hardcoded draw function.

## B. Primary journey (must pass start-to-finish, Mira)

- [ ] B1 Load: no console errors, canvas/HUD/minimap/compass + touch controls render,
      HUD shows Pearls 0, hearts `♡♡♡`, notMet quest text.
- [ ] B2 Sail (WASD/arrows) to Mira's dock: dialogue auto-opens < 118 (or Talk/E < 190),
      dialogue name shown is Mira's.
- [ ] B3 Accept quest → state `active`; HUD "collect Moon Pearls 0/3"; violet beacons
      on quest pearls (world + minimap dots).
- [ ] B4 Collect Moon Pearl 1 → `1/3`, floater shows 1/3; repeat → `2/3` (still `active`).
- [ ] B5 Collect Moon Pearl 3 → state `ready`; HUD "return to Mira at the dock".
- [ ] B6 Return to dock, open dialogue, choose "Finish quest (+10 pearls)" →
      `pearlCount` increases by **exactly 10** vs. value recorded just before finishing,
      hearts `♥♡♡` (+1 heart), state `done`, quest-complete sound/no error.
- [ ] B7 After done: HUD done text; talking again shows the done/wave dialogue and
      awards **nothing further** (pearls/hearts unchanged).
- [ ] B8 Regular pearls still collectible for +1 each; pause (P/Esc/button), mute (M),
      resume all work; shore slowdown with no damage; world bounds hold.

## C. Negative & boundary cases

- [ ] C1 Close the first dialogue without Accept → stays `notMet`, quest pearls not
      collectible-counted, HUD unchanged.
- [ ] C2 Sail over a quest-pearl position **before** accepting → not counted
      (collection gated on `active`); after accepting, that pearl still counts once.
- [ ] C3 Revisit an already-taken pearl → no double count, questGot never exceeds 3.
- [ ] C4 At `2/3`, returning to Mira shows progress dialogue only — no finish option,
      no reward.
- [ ] C5 At `ready`, Close (not Finish) → still `ready`, no reward; Finish later works.
- [ ] C6 Dialogue re-arm: closing dialogue while still at the dock does not instantly
      reopen; sailing > 170 away and back re-triggers it.
- [ ] C7 Reload mid-quest → clean reset to spawn/notMet/0 pearls (no save exists in
      Stage 1; no stale state carried over).
- [ ] C8 Boundary radii: Talk works at < 190 and not beyond; auto-open at < 118.

## D. Generic HUD checks

- [ ] D1 Hearts HUD renders from the current/nearest friend's data (name label +
      filled/empty hearts from that friend's `hearts`), not a Mira-string literal
      wired to a singleton.
- [ ] D2 Quest HUD text follows the active friend's state/progress generically
      (same matrix as B1/B3/B5/B7, driven by data).
- [ ] D3 Dialogue name/portrait come from the friend entry being talked to.

## E. Performance smoke (60fps budget, GAME.md)

Budget: smooth 60fps on a mid-range laptop, delta-time movement. Report percentiles
and sample size — averages alone are not a result.

- [ ] E1 Desktop: >= 10 s of continuous sailing (open water + near islands + minimap
      updating) sampling `requestAnimationFrame` frame times. Record browser/OS,
      sample count, p50 / p95 / p99 frame ms, % frames > 16.7 ms and > 33.3 ms.
      Flag vs. budget: p95 <= 16.7 ms target; report honestly if the test machine
      class differs from "mid-range laptop".
- [ ] E2 60 s soak sailing in a loop: no growing lag, no console-error flood,
      particles/floaters do not accumulate unboundedly.
- [ ] E3 Note any frame-time regression vs. baseline f20ed5b measured the same way
      on the same machine (before/after, identical route).

## F. Mobile / touch smoke

- [ ] F1 Narrow/mobile viewport (or device emulation + one real device if available):
      layout usable, touch clusters visible, canvas resizes without errors.
- [ ] F2 Each touch button (left/right/forward/back hold-to-sail, Talk) works;
      Talk near dock opens dialogue and buttons are tappable.
- [ ] F3 No console errors on the touch journey spawn → talk.

## G. Mutation sanity (proves the suite can fail)

- [ ] G1 Deliberately break one expectation locally (e.g. quest pearl count 3 → 2 in a
      scratch copy, NOT committed): B4/B5/C3 must go red. Restore before reporting.
      Report the mutation and the observed failure in evidence.

## Evidence required in coder handoff (per DSL: coder -> planner, then planner -> reviewer)

- Exact commit hash + changed file list; A-check results with file/line references.
- B/C/D/F results per ID: pass/fail/skipped with counts (e.g. "B: 8/8 pass, 0 skipped").
- Console-error log for the primary journey (must be empty) and E1 percentiles + sample size.
- Any fail routes back through planner to coder before verifier-accept; no Stage 2 start.
