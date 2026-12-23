# 11 Friends Ocean

An open-world ocean adventure in the browser: captain a sailboat between
eleven islands, help eleven friends, collect pearls, and chart the archipelago.

Built for the **Ultimate AI Game Hackathon** (Starfield Labs, Nov 30 2026 –
Jan 31 2027). Inspired by the freedom of GTA-style open worlds; all code,
art, names, text and sound are original works created for this project
(no assets from any existing game).

Design brief: [GAME.md](GAME.md) · Build task in Agentic DSL: [task.md](task.md)

## Play

Serve the repository root with any static file server, for example:

```sh
python3 -m http.server <port>
```

then open `http://127.0.0.1:<port>/` in a browser (it serves `index.html`).

No build step and no runtime downloads: everything the game loads comes from
this repository (`index.html` + `style.css` + `game.js`, all relative paths).

Current build is the complete game (`index.html`, `style.css`, `game.js`):
sail a canvas ocean world (2600x1900, larger than the screen) with wind,
current and gentle shore collision across 11 islands. Help all 11 friends
in unlock order — fetch, deliver, race, explore and escort quests earn
pearls and friendship hearts; finishing every quest shows the win banner.
Day-cycle tint, weather gusts, localStorage save and synthesized WebAudio
(waves/gulls/plucks, **M** to mute) are included. See
`docs/stage7-evidence.md` for the final playtest and balance evidence.

Controls: **WASD / arrow keys** or on-screen touch buttons to sail
(W/up throttle, S/down brake/reverse, A/D turn), **E** / Talk near a
friend's dock, **P** or **Esc** pause/help, **M** mute. HUD shows speed, heading,
wind arrow + speed and world position, plus a minimap and compass ribbon.
Sail downwind (brown arrow on the compass) for a fuller sail; shores only
slow you down.

## How AI was used

Per hackathon rules, tools/models and what each one did are recorded here and
kept current as the build progresses:

| Tool / model | What it did |
|---|---|
| Band Desktop agent band (Planner seat, OpenCode / NVIDIA Mistral) | decomposition, sequencing, handoff discipline, freeze/report |
| Band Coder seat (OpenCode / NVIDIA Mistral) | Increment 1 playable prototype per the task #1 handoff: `index.html`, `style.css`, `game.js` at repo root, acceptance checks A1–A5, this commit (completed from the in-repo draft) |
| Earlier OpenCode session for this repo (Muse Ember 1.1 Free) | drafted the first prototype files and `docs/` in this repo before the Band handoff; the Coder seat completed and committed them as Increment 1 |
| Band Reviewer seat (OpenCode / NVIDIA Nemotron) | independent verification: playable-build checks, browser smokes |
| Band Hermes seat (local Hermes Agent / NVIDIA Mistral) | advisory: dependency/tooling update decisions (non-critical) |
| Band Watcher seat (OpenCode / NVIDIA Nemotron) | seat model/quota health monitoring |
| Band Coder seat, parallel session (OpenCode) | Stages 2–6 implementation; Stage 7 segmented browser playtest and fixes (escort stuck guard, touch-path audio resume, wind-floor balance), Stage 7 evidence + playtest log (commit `c0dfd49`) |
| Band Coder seat, continuation session (OpenCode / Muse Ember 1.1 Free) | Stage 7 browser-drive harness iterations and pointer-path audio spy (`docs/stage7-smoke.js`), README completion (`b32c1b2`); Stage 8 submission pack: `gh-pages` site branch, PDF presentation, captioned trailer video, submission checklist + form-fields draft |
| Band Reviewer seat (OpenCode / NVIDIA Nemotron) | Stage 7 independent verdict: accept @ `b32c1b2` (clean-archive S1–S7 rerun, real-Chrome chain, touch journey, perf/soak; task #23) |

All gameplay code, art (drawn in code) and audio (synthesized in code) are
original to this repository. No credentials or key material are committed;
use environment variables for any local tooling.

## Submission checklist (Ultimate AI Game Hackathon)

- [x] Playable build (web link via GitHub Pages or download) playable for free — live at https://c1p0ll1n0.github.io/11-Friends-Ocean/ (see `docs/submission-checklist.md` item 2)
- [x] This README: run instructions + AI-use disclosure (above)
- [x] Public GitHub repository (this repo)
- [x] Video ≤ 5 min: `docs/submission-video.mp4` (53s captioned trailer)
- [x] PDF presentation for the submission form: `docs/presentation.pdf`
- [x] Team name / project description for the form: draft in `docs/submission-checklist.md`

Deadline: **31 January 2027, 23:59 CET**.
