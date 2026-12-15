# 11 Friends Ocean

An open-world ocean adventure in the browser: captain a sailboat between
eleven islands, help eleven friends, collect pearls, and chart the archipelago.

Built for the **Ultimate AI Game Hackathon** (Starfield Labs, Nov 30 2026 –
Jan 31 2027). Inspired by the freedom of GTA-style open worlds; all code,
art, names, text and sound are original works created for this project
(no assets from any existing game).

Design brief: [GAME.md](GAME.md)

## Play

```sh
python3 -m http.server 8080
# open http://127.0.0.1:8080
```

No build step and no runtime downloads: everything the game loads comes from
this repository. (Final packaging instructions are updated as the build lands;
see the band's commits.)

## How AI was used

Per hackathon rules, tools/models and what each one did are recorded here and
kept current as the build progresses:

| Tool / model | What it did |
|---|---|
| Band Desktop agent band (Planner seat, OpenCode / NVIDIA Mistral) | decomposition, sequencing, handoff discipline, freeze/report |
| Band Coder seat (OpenCode / NVIDIA Mistral) | game implementation, tests, commits |
| Band Reviewer seat (OpenCode / NVIDIA Nemotron) | independent verification: playable-build checks, browser smokes |
| Band Hermes seat (local Hermes Agent / NVIDIA Mistral) | advisory: dependency/tooling update decisions (non-critical) |
| Band Watcher seat (OpenCode / NVIDIA Nemotron) | seat model/quota health monitoring |

All gameplay code, art (drawn in code) and audio (synthesized in code) are
original to this repository. No API keys or credentials are committed; use
environment variables for any local tooling secrets.

## Submission checklist (Ultimate AI Game Hackathon)

- [ ] Playable build (web link via GitHub Pages or download) playable for free
- [ ] This README: run instructions + AI-use disclosure (above)
- [ ] Public GitHub repository (this repo)
- [ ] Video ≤ 5 min: trailer/gameplay + short build walkthrough
- [ ] PDF presentation for the submission form
- [ ] Team name / project description for the form

Deadline: **31 January 2027, 23:59 CET**.
