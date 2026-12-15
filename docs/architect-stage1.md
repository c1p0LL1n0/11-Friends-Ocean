# Stage 1 architecture — design-notes + risk-list

Owner: Ocean Architect (@42viri/ocean-architect) → Ocean Planner (@42viri/ocean-planner)
Baseline: `f20ed5b` (single `friend{}` Mira, `islands[3]`, global `questPearls[3]`).
Scope of this note: **Stage 1 only** — data-driven refactor, behavior preserved.
Later stages (11 islands, 11 friends, quest types) consume these contracts; they are not built here.

Note on counts: dispatch text says "10 friends / 8 islands"; `GAME.md` + `estimate.agentic`
Stages 2–3 say **11 friends / 11 islands**. Contracts below are sized for 11/11. Planner to confirm; not blocking Stage 1.

## 1. Context (text diagram)

```
index.html (HUD/dialogue DOM) ──> game.js IIFE (single writer, no modules, no network)
  style.css (portrait/HUD skins)     ├─ ISLAND_DEFS[]  (static authored data)
                                     ├─ FRIEND_DEFS[]  (static authored data)
                                     ├─ friends[]      (runtime state, factory-built from defs)
                                     ├─ boat, pearls[], particles[], floaters[] (existing)
                                     └─ render: canvas world + minimap + compass (existing)
Trust boundary: none new. No external assets, no storage in Stage 1 (save is Stage 5).
```

Hardcoded couplings in baseline that Stage 1 must remove (evidence: `game.js` as of f20ed5b):

| Coupling | Baseline location | Must become |
|---|---|---|
| Singleton `friend{}` + `friendArmed` | lines ~31-39, 85, 427-461 | `friends[]`, per-friend `armed` |
| Global `questPearls[3]`, `questGot>=3` | lines ~50-54, 447-461 | per-friend quest items + `def.quest.needed` |
| Mira-only HUD row + quest text | `index.html:16`, `updateHUD()` | generated rows from `friends[]` |
| `drawIsland` index branches (dockDir, cottage/lighthouse) | `drawIsland(isl,index)` | `isl.dockDir`, `isl.landmark` data |
| `drawFriend()` Mira colors/label | `drawFriend()` | `drawFriend(f)` using `f.palette`, `f.name` |
| CSS portrait hardcoded Mira skin/hair | `style.css #dialoguePortrait::before/::after` | CSS vars set from `f.palette` in `showDialogue(f,...)` |
| Minimap/beacons assume one friend/items | `render()`, `drawMinimap()` | loop `friends[]`; items only for `active` owner |

## 2. Contracts

### 2.1 Static definitions (never mutated at runtime)

```js
// ADR-1: ids are stable save keys (Stage 5). Never rename an id after it ships.
islands[]: {
  id: 'mira-isle',            // string, unique, immutable
  name: "Mira's Isle",
  x, y, rx, ry,               // world coords / ellipse radii (unchanged values Stage 1)
  palms: [[dx,dy], ...],      // offsets from (x,y), unchanged
  dockDir: {x:1, y:0.55},     // replaces index ternaries in drawIsland
  landmark: 'cottage'         // 'cottage' | 'lighthouse' | 'rocks' — replaces index===0/2 branches
}
FRIEND_DEFS[]: {
  id: 'mira',                 // string, unique, immutable
  islandId: 'mira-isle',      // must resolve in islands[] (see §2.5 guard)
  name: 'Mira',
  dockOffset: {dx:235, dy:118}, // friend pos = island.(x,y)+offset; PRESERVE these numbers Stage 1
  palette: { skin:'#f2c79b', hair:'#7a4a21', shirt:'#14919b' },
  quest: {
    type: 'fetch',            // Stage 1: only 'fetch' implemented. Other types are Stage 4.
    itemName: 'Moon Pearls',
    needed: 3,
    rewardPearls: 10,
    rewardHearts: 1,
    items: [{x:520,y:430,phase:0}, {x:1180,y:520,phase:2}, {x:1010,y:1010,phase:4}], // current coords verbatim
    dialogue: { greeting:'…', active:'…{got}/{needed}…', ready:'…', done:'…' }
  }
}
```

### 2.2 Runtime friend state (single writer: `update()` + dialogue actions only)

Factory `makeFriend(def)` → runtime object; defs themselves stay pristine (replay/reset-safe):

```js
{ id, def, x, y,                 // x,y derived once from island + dockOffset
  state: 'notMet',              // §2.3
  hearts: 0,                    // 0..3 display scale (existing ♥♥♡ convention)
  questGot: 0,                  // fetch progress, clamped 0..def.quest.needed
  armed: true,                  // re-arm auto-dialogue after leaving 170px (was global friendArmed)
  questItems: def.quest.items.map(i => ({x:i.x, y:i.y, phase:i.phase, taken:false, ownerId:def.id}))
}
```

Regular currency pearls (`pearls[]`, scatter, +1) are **not** quest items — keep separate, unchanged.

### 2.3 Quest state machine (per friend, forward-only, no skip)

```
notMet --[Accept button]--> active --[questGot >= needed]--> ready --[Finish button]--> done (terminal Stage 1)
```

Guards (idempotency — double-click / Enter-key / re-talk must never double-award):
- Accept action: no-op unless `state==='notMet'`.
- Item pickup: only when owner `state==='active'` and `!item.taken`; sets `taken`, `questGot++` (clamp).
- Finish action: no-op unless `state==='ready'`; then `state='done'`, `hearts += rewardHearts` (0+1=1, same visible result as baseline `=1`), `pearlCount += rewardPearls`, existing burst/floater/sound.
- `done`: re-talk shows done line only. No reset path in Stage 1.

### 2.4 Interaction + HUD + drawing (all take a friend, none assume Mira)

- **Proximity:** nearest friend by `distTo(boat, f)`. Auto-open dialogue when nearest `<118` and `f.armed` and no dialogue open; `f.armed=true` again when boat `>170` from that friend. `tryTalk()` (E / Talk button): nearest friend `<190`. No friend in range → no-op. Exactly one dialogue at a time (`dialogueOpen` global stays).
- **Dialogue:** `showDialogue(f, text, buttons)` sets name from `f`, and sets portrait CSS vars (`--friend-skin`, `--friend-hair`, `--friend-shirt`) on `#dialoguePortrait` from `f.palette`; `style.css` uses `var(--friend-skin, #f2c79b)` etc. in `::before/::after` (fallback = Mira colors, so no-JS-var case still renders).
- **Hearts HUD (reconciled with designer, supersedes generated-rows draft):** one *focused-friend* row. `focusedFriend` = most recently talked-to friend (set wherever dialogue opens); fallback when none yet: first `ready`, else first `active`, else first `notMet`, else `friends[0]`. `updateHUD()` renders name + `♥♡♡` for the focused friend only — name label text is set by JS (remove hardcoded `Mira` from `index.html`), hearts from `focusedFriend.hearts`. Generic because the render path takes any friend; all-friends overview (if ever wanted) is a Stage 3 designer layout decision, not Stage 1.
- **Quest HUD line:** same `focusedFriend` drives this line (never a different friend than the hearts row); text built from that friend's `def.quest` (itemName/got/needed), not literals. All-done summary only when every friend is `done` and none is focused.
- **Drawing:** `drawIsland(isl)` switches on `isl.landmark`, dock from `isl.dockDir`. `drawFriend(f)` uses `f.palette`, waves when boat near *that* friend, labels `f.name`. Beacons: per friend when `notMet|ready`; per quest item when owner `active`. Minimap: marker per friend; item dots only for `active` owners.
- **Help overlay text** (`index.html` "collect Mira's 3 Moon Pearls"): genericize to def-derived or plain "collect Moon Pearls" — no Mira literal outside `FRIEND_DEFS`/dialogue data.

### 2.5 Failure behaviour (Stage 1 minimal, no crash-to-blank)

- Friend def whose `islandId` doesn't resolve: `console.error` once at boot, skip that friend (game still loads). Duplicate island/friend `id`: `console.error`, first wins.
- Missing/unknown `quest.type` (future types leaking in early): treat as no-op quest (no items, no transitions) + `console.error`. Stage 4 owns new types.
- Audio failure: existing try/catch isolation stays; audio never blocks gameplay.

## 3. ADRs

- **ADR-1 — Data lives in `game.js` tables, no `data.js`/module split.** Static single-file build must work from `file://`/GitHub Pages with zero requests beyond the 3 repo files. Separate sections `ISLAND_DEFS`/`FRIEND_DEFS` keep the boundary. *Rejected:* ES modules / JSON fetch (extra request, `file://` CORS risk, build assumptions).
- **ADR-2 — Static defs vs runtime state via factory.** Defs immutable; `makeFriend()` copies mutable fields. Lets Stage 5 persist only runtime fields keyed by stable `id`. *Rejected:* one merged literal array (def mutation makes reset/save ambiguous).
- **ADR-3 — Keep state fields flat (`state/hearts/questGot`) and `type:'fetch'`-only.** Stage 4 adds types behind the same machine; Stage 1 does not build a generic quest engine. *Rejected:* generic event-bus quest framework (scope creep, untestable in 3–4h).
- **ADR-4 — Friend position from explicit per-def `dockOffset`,** preserved verbatim (235,118 for Mira). Dock drawing from `dockDir` must visually meet the friend; verify by screenshot, tolerance is visual only — radii (118/170/190) are gameplay, keep numbers.

## 4. Performance budget (GAME.md: 60fps mid-range laptop, delta-time)

- Frame budget 16.7ms; existing `dt` clamp 0.05s stays. No new per-frame allocations in `update()`/`render()` hot loops: plain `for` loops over `friends[]`/`questItems` (n=1 now, ≤11 later — trivial), no `.find/.filter/.map` per frame.
- Quest-pearl `shadowBlur` (expensive) stays limited to active fetch items (3 now). If Stage 4 pushes many simultaneous glowing items, re-budget then.
- Pearl scatter avoidance stays O(pearls × islands) at boot only.
- No images/fonts/network requests added. Canvas gradients as today.

## 5. What Stage 1 must NOT do (scope fence)

No new islands/friends/content, no deliver/race/escort/explore, no cargo, no save/localStorage,
no day-cycle/weather/audio work. Those are Stages 2–6 consuming §2 contracts.

## 6. Verifier checklist inputs (for planner → @42viri/ocean-reviewer)

1. Grep: `Mira` appears only in data defs (`ISLAND_DEFS` name / `FRIEND_DEFS` + its dialogue data; comments aside); no global `questPearls`, no singleton `friend.`, no `index===` landmark/dock branches.
2. Playable end-to-end: spawn → auto-dialogue at Mira dock → Accept (`active`) → collect 3 violet pearls (HUD `n/3`, minimap dots) → `ready` beacon → auto-dialogue at dock → Finish: `+10` pearls, hearts `♥♡♡`, floater/sound as baseline.
3. No double-award: double-click Finish, and re-talk after done (sail >170px away, return) → pearls/hearts unchanged.
4. Regression: regular pearls +1, shore slowdown, wind/compass, minimap, touch buttons, pause (P/Esc), mute (M), resize — all as baseline; zero console errors; works offline via static server.
5. Evidence travels with commit: smoke notes/screenshot(s) naming exact commit hash.

## 7. Risk list (likelihood × blast → cheapest mitigation / tripwire)

| # | Risk | L×B | Mitigation (Stage 1) |
|---|---|---|---|
| R1 | Auto-dialogue re-arm breaks when global `friendArmed` becomes per-friend (dialogue reopens instantly / never reopens) | M×H | Per-friend `armed`; test sail-away >170px → return, both directions |
| R2 | Double award via double-click/Enter on Finish or Accept | M×M | State guards §2.3; verifier double-clicks Finish |
| R3 | Dock/friend position drift breaks 118/170/190 radii or friend floats off dock end | M×H | Preserve `dockOffset` numbers; dock from same `dockDir`; screenshot vs baseline |
| R4 | Scope creep: coder "helpfully" adds Stage 2–4 content inside the refactor | H×M | §5 fence; reviewer diff-checks file scope + no new content |
| R5 | HUD rows overflow at 11 friends (later) | M×L (Stage 1: nil) | Focused-friend single row now (§2.4); designer owns any 11-friend overview in Stage 3 |
| R6 | Minimap/beacons leak inactive friends' quest items | L×M | Draw items only when owner `active` (§2.4) |
| R7 | `id` renamed later silently orphans Stage 5 saves | L×H (later) | ADR-1 comment in code: ids are save keys, never rename |
| R8 | Perf regression from per-frame array methods / many `shadowBlur` items | L×L now | §4 budget; plain loops, active-items-only glow |
| R9 | CSS portrait vars unsupported/mis-set → wrong/Mira portrait for other friends | L×L now | `var()` with Mira-color fallbacks; set vars in `showDialogue(f)` every open |
