# Video script draft — 11 Friends Ocean (≤ 5 min)

Submission video: short trailer/gameplay + build walkthrough. Record only
once the final build is playable start-to-finish. Total target **≈ 4:30**
(cap 5:00). Replace bracketed placeholders with the actual build's content
at recording time; show real gameplay capture, no mocked-up footage.

## Recording checklist

- Fresh browser, static server or deployed link, window sized for capture
- Game audio audible (WebAudio synth: waves, jingles, quest chime)
- Plan the sailing route beforehand so no dead transit time in the cut
- Captions/on-screen text for every narration claim

## Structure

### 0:00–0:25 — Hook (gameplay cold open)

- Fast montage of the best sailing moments: leaving a dock, catching wind,
  a time-trial ring run, a quest delivery landing.
- On-screen title: **11 Friends Ocean** — "Sail to eleven friends. Earn
  their trust. Become the archipelago's most trusted captain."
- Voiceover (one line): "An open-world ocean adventure in your browser —
  wind, cargo, quests, and eleven friends waiting on eleven isles."

### 0:25–1:40 — Core loop: sail → meet → quest → pearls

- Spawn and sail out: show steering, sail trim against the wind indicator,
  drift/current near shore (slowdown, no damage bashing).
- Dock at island 1, meet friend 1: portrait, greeting line, quest offer.
- Accept a delivery/fetch quest; show the cargo hold slot filling.
- Sail the route (minimap/compass visible), deliver, quest-complete chime,
  pearls + friendship star awarded on screen.
- One line of narration tying it to the 30-second loop from GAME.md.

### 1:40–2:50 — World and the eleven friends showcase

- Quick tour: [3–4] more isles with beaches, palms, docks, landmarks;
  day-cycle tint shifting (dawn → day → dusk) if time compressed.
- Show 2–3 different friend personalities/quest types (race, escort,
  explore) with their greeting/farewell lines and heart tracker updating.
- Show an optional time-trial ring and a weather gust affecting the boat.
- Mention scale honestly from the build: world larger than the screen,
  camera follow with lookahead.

### 2:50–3:40 — Controls and presentation

- Keyboard (WASD/arrows) and on-screen touch buttons in one continuous take.
- Pause/help overlay and mute toggle (audio stops audibly).
- Note: no downloads to play — serve the folder statically, open `index.html`.

### 3:40–4:30 — How it was built (with Band agents)

- Brief walkthrough of the build pipeline actually used, matching the
  README AI-use table (update names/models to the final disclosure):
  Planner decomposed increments → Coder implemented and committed →
  Reviewer independently verified each playable build → final report.
- Show the repo structure briefly: original code, art drawn in code,
  audio synthesized in code at runtime — no assets from any existing game.
- Optional B-roll: terminal/commit view or board tasks, if capture is clean.

### 4:30–5:00 — Close

- Return to gameplay: sunset sail toward the next friend's isle.
- End card: title, playable link, GitHub repo link, "Built for the
  Ultimate AI Game Hackathon (Starfield Labs)".
- Final voiceover: "Eleven isles, eleven friends, one little sailboat.
  Thanks for watching — come sail."

## Notes

- Keep every claim in the video matched by visible footage and by README.
- If a feature is cut before submission, cut its segment too — do not
  narrate unshipped mechanics.
- Export ≤ 5:00 total including end card; add the link to
  [submission-checklist.md](submission-checklist.md) when uploaded.
