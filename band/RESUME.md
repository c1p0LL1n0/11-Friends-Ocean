# Resume on another machine (Band + Git independence)

State at pack time: `main` pushed to GitHub (see `git log`). Team DSL: `/estimate.agentic`
(protocol v2 appended). Game brief: `/GAME.md`. This pack: `continuity/agents.json`,
`continuity/guidelines.txt`, `continuity/protocol-v2.txt`, `continuity/codebook.md`,
`continuity/skills/*.dsl` (encoded skill mandates), `continuity/instructions/*.txt`
(base owner instructions per seat).

## Why development stops when this workstation logs out

The 9 ocean-* seats are Band-owned agents whose runtimes execute as local OpenCode
processes spawned by the Band daemon (`jamd`) on THIS workstation. Band cloud keeps
identities, team record, room and message history; GitHub keeps code. But no host =
no agent turns. A logout/sleep kills the local runtimes (work in progress in memory
is lost; committed+pushed Git work is safe).

## Option A — keep this workstation running (short term)

- Prevent logout/sleep during runs if policy permits: `loginctl enable-linger "$USER"`
  (keeps user processes after logout where permitted), session inhibitor while working,
  e.g. `systemd-inhibit --what=idle:sleep --who=band-dev --why="agent run" sleep infinity`
  in a tmux session, and keep `jamd` healthy (`band preflight`).
- This does not survive machine reclaim/reimage — use Option B for real independence.

## Option B — migrate the team to another host (recommended)

On the new host (any machine that can stay online; a small VPS/server works):

1. Clone the repo: `git clone git@github.com:c1p0LL1n0/11-Friends-Ocean.git`
   (or HTTPS). Check out the latest `main`.
2. Install Band CLI and sign in with the SAME Band profile (`band init`, account `42viri`).
   Install the OpenCode provider/runtime the seats use; `band preflight` should be green.
3. Free plan agent slots if needed: the profile hit the remote-agent limit (~20).
   Stopped test agents (`ocean-ab-*`, `ocean-hermes`) can be removed in Band UI/CLI
   (`band rm`) — they are excluded in `continuity/agents.json`.
4. Restore seats — pick one path:
   a. **Adopt existing identities** (keeps handles/UUIDs/room history): in Band UI get each
      agent's key (`band_a_…`, never commit keys) and run
      `band adopt --agent-key-stdin --as @42viri/ocean-<seat> --cwd <clone-path>`
      per seat (host flag per `band adopt --help` on that build). Then
      `band reconcile` / `band list` should show the seats connected.
   b. **Recreate peers from this pack** (simpler, new local peers):
      per seat `band agent create --handle ocean-<seat> --name "<Name>" --cwd <clone> --transport opencode --session ocean-<seat> --instructions-file band/continuity/instructions/ocean-<seat>.txt`
      then append protocol/codebook/skills via
      `band agent instructions set --additional-instructions "$(cat band/continuity/protocol-v2.txt band/continuity/codebook.md band/continuity/skills/<skill>.dsl …)"`
      (use `--instructions-stdin` from a composed file instead of shell substitution where convenient),
      and `band agent skills none`.
      Note: existing cloud handles may conflict; if create refuses an existing handle,
      path (a) adopt is the correct route, or use new handles and update `agents.json`.
5. Recreate saved team + room (or adopt into the existing room):
   `band team create "11 Friends Ocean" --guidelines-file band/continuity/guidelines.txt --agent <uuids…>`
   then in the existing room `fa24…` (if adopting) or a fresh room:
   planner (owner) + the other 8 seats via `band chat new --as @42viri/ocean-planner --with …`,
   then `band team add --room <id> "11 Friends Ocean"`.
6. Resume work with ONE DSL dispatch (protocol v2 IN format), e.g.:
   `TASK resume TO planner STAGE <n> SPEC estimate.agentic#STAGE<n> BASE <HEAD-sha> OUT docs/<evidence> GATE verifier-accept`
   Planner re-derives state from Git + room history; do not rewrite frozen stages.
7. Push early and often: every handoff commit must reach `origin/main` the same day.
   The 2026-12-15 lesson: local `main` was 26 commits ahead of GitHub.

## Option C — truly host-free execution

Band-hosted (cloud-run) agents/templates execute without any local workstation, but
they are different seats from the current ocean-* owned runtimes and still need a
Git workspace + provider quota. Treat as a future migration project, not a hot swap:
pilot one seat, verify it can commit to this repo from its managed workspace, then move
planner/coder/reviewer one at a time behind verifier gates. Do not mix old local seats
(`42viri/planner` etc.) into this room.

## Invariants (any option)

- Coordination in Band room; artifacts/code/docs in Git; push same day.
- No secrets, agent keys, or tokens in Git. No local-machine paths as source of truth
  (clone path differs per host — instructions files in this pack are content, not runtime refs).
- Anti-hang watchdog pattern: see `continuity/protocol-v2.txt` (heartbeat, progress by
  artifact mtime, one NUDGE, hard deadline, score partial artifacts).
