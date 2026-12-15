# Stage 3 QA smoke checklist — content for all 11 friends

Owner: Ocean QA Engineer (@42viri/ocean-qa) — prepared in parallel, **no game code edited by QA**.
Builder: @42viri/ocean-coder · Verifier: @42viri/ocean-reviewer · Lead: @42viri/ocean-planner
Baseline: FREEZE `26f9627205d28fa4038ac57089bc948ea7304abb` · Gate: verifier-accept, then planner FREEZE. Stage 4 stays closed.

## Scope under test (Stage 3, estimate.agentic lines 74–78)

Friend **content** only on the frozen generic systems — no quest-type variety (Stage 4), no new mechanics/HUD layout:

1. **10 new friends, 11 total, exactly one per island** (Mira unchanged on mira-isle; one new friend on each other island incl. palm-rest and rocky-cay), each a data entry in the existing shape: stable unique id, original name, personality in data/dialogue voice, `islandId` + `dockOffset`-derived dock position (no hardcoded world coords), portrait params, dialogue lines, quest config.
2. **Portraits** `{skin, hair, shirt, accessory}` per friend: distinct colour combos across the 11; accessory is one small generic enum implemented once in `drawFriend` (≤ ~4 kinds, code-drawn, colour from portrait data). Dialogue CSS vars continue from portrait data.
3. **Dialogue** greeting/accepted/active/ready/finished/farewell per friend, personality-distinct, all name/item/count/reward values through the existing `fillText` templating — no per-friend logic branches, original texts only.
4. **Fetch-config quests** for every new friend via existing helpers: distinct `itemName`, 2–3 items in open water near home isle (clearance vs all 11 ellipses asserted), `rewardPearls` 7–12 in data, `rewardHearts` 1. Mira's quest/data unchanged.
5. **HUD/interaction unchanged**: focused-friend settlement, per-friend armed/beacons/minimap loops — verified with 11, nothing forked.

Serve statically for every run: `python3 -m http.server` in repo root, open `index.html`.
Record per run: commit hash, browser + version, viewport/OS, date, tester.
**Skipped/partial is reported as such — never counted as pass.** Constants marked † are read from
coder evidence (`docs/stage3-evidence.md`) and checked against actual behaviour.

## Baseline traced at FREEZE 26f9627 (verified in source)

| Item | Baseline |
|---|---|
| Friends | 1 literal entry (Mira): id `mira`, islandId mira-isle, dockOffset (235,118) ⇒ derived (935,818); portrait {skin #f2c79b, hair #7a4a21, shirt #14919b} — no factory function in shipped code; uniform entry shape is the baseline |
| Quest (Mira) | fetch, Moon Pearls ×3 at (520,430)/(1180,520)/(1010,1010), +10 pearls/+1 heart, states notMet→active→ready→done via guarded `startQuest/collectQuestItem/completeQuest` |
| Dialogue | lines greeting/accepted/active/ready/finished/farewell, `{name}/{itemName}/{itemSingular}/{got}/{total}/{totalWord}/{rewardPearls}/{rewardHearts}` via `fillText`; dialogue CSS vars `--portrait-skin/hair/shirt` from portrait data |
| HUD/interaction | focused = most-recently-talked; fallback ready>active>notMet>first; per-friend armed (auto <118, re-arm >170, E/Talk <190); gold beacon notMet/ready, violet items+minimap dots when active |
| Islands | 11 entries (Stage 2 freeze list); regular scatter 18 attempt-seeded clear of all 11 |

## A. Friend roster & data shape

- [ ] A1 Count = 11 friends. Friends array order keeps Mira first (initial focused HUD remains Mira before any talk).
- [ ] A2 Mira entry unchanged vs freeze in every field (id, islandId, dockOffset, portrait colours, quest type/items/reward, all dialogue texts).
- [ ] A3 Exactly one friend per island: the 11 `islandId` values are exactly the 11 island ids, each once — incl. one on palm-rest and one on rocky-cay.
- [ ] A4 Ids unique/stable-style and names unique across all 11; names are original/invented (record the 10 new names; no existing-game/copyrighted names).
- [ ] A5 Dock positions derived, none hardcoded: every entry carries islandId+dockOffset and runtime x/y equals home-isle centre+offset; derived dock lies in-world, outside its home ellipse (normalized ≥1.0) and outside every other island ellipse, near the home dock (normalized ≤1.8; measured angle to home dockDir reported).
- [ ] A6 Uniform shape: all 11 entries carry the same field set as Mira's (id, islandId, dockOffset, portrait, state/hearts/armed runtime fields, quest config, lines with all six keys) plus personality data † (a personality field or personality-distinct lines per friend); any factory/`makeFriend` applies uniformly to all 11; no per-friend logic branches (grep logic for friend-name/id literals outside data).

## B. Portraits & accessory

- [ ] B1 Every friend has portrait {skin, hair, shirt, accessory}: colours are valid colour strings; accessory ∈ the implemented enum † (≤ ~4 kinds total, enum listed in evidence).
- [ ] B2 Colour combos distinct: the 11 (skin,hair,shirt) tuples are pairwise distinct; accessory distribution reported (kinds used ≤ enum size).
- [ ] B3 `drawFriend` is generic: colours read from `friend.portrait.*`, accessory drawn by one branch on `friend.portrait.accessory` (no per-name branches); different accessory kinds produce visibly different canvas drawings (call-trace or screenshot evidence at ≥2 kinds).
- [ ] B4 Dialogue portrait follows data: opening dialogue sets `--portrait-skin/hair/shirt` CSS vars from that friend's portrait (plus accessory colour var † if implemented); verified per driven meeting in §E/F, incl. a friend whose colours differ from Mira's.

## C. Dialogue & templating

- [ ] C1 All six line keys (greeting, accepted, active, ready, finished, farewell) present and non-empty for all 11 friends.
- [ ] C2 Templating renders from own data: driven meetings show the friend's own name/itemName/counts/rewards substituted (active line shows own got/total); no raw `{placeholder}` text ever visible; greetings driven at ≥3 new friends + Mira.
- [ ] C3 Personality-distinct: no two friends share an identical dialogue template (per line key, compare template strings); rendered greetings differ beyond name/item substitution.
- [ ] C4 State-appropriate lines: accepted line after Accept, active progress line while hunting, ready praise at full count, finished line after Finish, farewell on done re-talk — driven for ≥1 new friend end-to-end and spot-driven (greeting/active) for others.

## D. Fetch quests (content baseline)

- [ ] D1 Config per new friend: type `fetch`, distinct `itemName` across all 11 friends, 2–3 items, `rewardPearls` in 7–12, `rewardHearts` = 1 (table in evidence † matches data).
- [ ] D2 Item placement: every quest item (all friends) lies outside all 11 island ellipses (independent normalized check ≥1.0 vs each; minimum reported) and near home: within sailing reach of the home isle (centre distance reported per item; flag any >1000u outlier against evidence † claim).
- [ ] D3 Completable, exactly once: evidence harness drives **every** new friend start→collect-all→ready→Finish with pearl delta exactly `rewardPearls` and hearts +1, double-click/Enter guards on Accept and Finish (no double award/advance).
- [ ] D4 Isolation: finishing friend X leaves every other friend's state/hearts/progress untouched; collecting X's items never advances Y; all quest item coordinates across friends are distinct (no shared item positions).
- [ ] D5 Pre-accept and retake guards: sailing over a new friend's item before Accept does not count; revisiting a taken item does not double-count (driven for ≥2 new friends; generic helper governs all).
- [ ] D6 No Stage 4 leakage: no deliver/race/escort/explore mechanics, cargo, timers, or new quest types in code/data (`quest.type` is `fetch` for all 11).

## E. HUD & interaction with 11 friends

- [ ] E1 Focused HUD switches on dialogue open to the talked-to friend (label, hearts glyphs, sr hearts text, quest line all that friend's) — driven rotating among ≥3 friends incl. switching back to Mira; no lag/staleness (the Stage 1 probe-B defect stays fixed).
- [ ] E2 Fallback order intact when none focused: ready > active > notMet > first (inspection of `getFocusedFriend` + initial HUD driven; scratch preset-state probe if harness allows).
- [ ] E3 Per-friend armed: closing dialogue at friend A does not auto-reopen until boat leaves >170 from A and returns; friend B's proximity/dialogue is independent (driven A→B sequence).
- [ ] E4 Beacons & minimap at 11: gold beacon at notMet/ready friends, violet item beacons + minimap dots only for active owners' items; two simultaneously-active quests show both progressions independently (driven); minimap has a marker per friend.
- [ ] E5 Talk radii spot-check at a new friend: auto-open <118, E/Talk <190 only (no-op beyond), re-arm >170 — boundary behaviour matches Mira's (driven, distances logged).

## F. Regression: Mira, Stage 1 & Stage 2 systems

- [ ] F1 `node --check game.js` PASS; shipped `docs/stage1-smoke.js` PASS (full Mira journey unchanged with 11 friends present).
- [ ] F2 Shipped `docs/stage1-probeB.js` PASS (focused-HUD switch both ways still holds in the 11-friend roster).
- [ ] F3 Shipped `docs/stage2-smoke.js` PASS (11 islands unchanged vs Stage 2 freeze — data compare; regular scatter still 18 clear of all 11; charted markers still work). Regular pearls ≠ quest items: counts reported separately.
- [ ] F4 Real browser: static serve 200s; headless Chrome zero console errors; meetings driven at ≥3 new friends (dialogue name, portrait vars, HUD switch observed in DOM/screenshot); pause/mute still respond.

## G. Performance & mobile

- [ ] G1 Frame sample same method as Stages 1–2: ≥600 rAF intervals over ~10s real Chrome (now drawing 11 friends + up to 33 quest items); report n, p50/p95/p99/max, % >16.7/>33.3ms, environment. Stage 2 reference: n=661 p95=16.70ms headless-idle caveat. Averages alone are not a result.
- [ ] G2 Mobile emulation (e.g. 390×844): loads with no console errors, dialogue + portrait + focused HUD render, touch Talk/controls present (known 390px HUD/minimap overlap from Stage 2 — recheck/report, don't silently pass).
- [ ] G3 (expected skip unless driven) 60s soak / real-device touch journey — honest skip, Stage 7 scope.

## H. Mutation sanity

- [ ] H1 One deliberate scratch mutation (disposable copy only, never committed) — e.g. duplicate a friend's islandId (two friends, one island) or set an accessory outside the enum — turns the Stage 3 smoke red with exit ≠ 0 at the relevant assert. Mutation + red output reported; copy restored.

## I. Hygiene & evidence completeness

- [ ] I1 Commit(s) on Stage 2 FREEZE `26f9627`, touching only `game.js` + `docs/` (`git show --stat`); `style.css` only if a portrait var truly needs it, with the reason stated in evidence; foreign dirty index.html/css/js untouched and unstaged.
- [ ] I2 No external/CDN assets (grep + serve log local-only), no secrets, all names/texts original.
- [ ] I3 Evidence states every † constant: accessory enum + per-friend portrait/quest table (itemName, item count, reward), dock offsets, item-placement clearance minima. Claims match rerun output.
- [ ] I4 Rerunnable `docs/stage3-smoke.js` (or extended harness) proves the all-11 completable claim itself — sampling presented as sampling, skips listed (which friends driven in-browser vs harness).

## Evidence required in coder handoff (coder → planner → reviewer)

Exact commit hash + `git show --stat`; per-ID pass/fail/partial/skipped counts (never silencing skips);
friend/portrait/quest table; clearance minima; all-11 completion + isolation outputs; regression results;
console log (empty on primary journeys); frame percentiles + sample size. Any fail routes planner → coder
before FREEZE; Stage 4 does not start yet.
