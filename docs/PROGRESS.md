# PROGRESS

## Done
- sim/chernobyl_sim.py: added az5_time / test_time / t_end options; retuned graphite-tip worth.
- sim/export_timeline.py: writes data/timeline.json (historical night + 267 early-AZ-5 scenarios).
- docs/DESIGN.md: full design.
- Milestone 1: room blockout, first-person controls, SIUR desk with live power meter and wall clock from timeline.json.
- Design update (16 Dec): tasks (§11), tension levels (§12), procedural figures with intercom (§13), legal HL1-style audio (§7), dimmer room and props (§2), new milestone order (§9).

- Milestone 2 room pass (16 Dec): dimmer lighting (ambient 0.4, 3 point lights, some dead tubes), props in
  props.js (mugs, logbooks, test program, clipboards, phones, chairs, cable trays, panel plates, door, scuffs),
  static batching (batch.js). Draw calls 245 -> 36 for the whole scene.
- Milestone 2 playback (16 Dec): speed/segment skip in playback.js, event dispatcher (events.js), debug keys
  with ?debug=1 (N, ], [), displays: SIUR rho/period + chart recorder (log scale), 211-lamp rod panel,
  SIB pumps/flow/pressure, SIT turbine/test lamps, SKALA CRT on the side table; annunciator strip with lamp
  test (E on the SIB desk button, interact.js); event log (Tab, L for RU/EN).
- Sim/export: pump_counts() in the sim; main timeline has pumps / pumps_coast columns.
- Milestone 2b (16 Dec): job sheet (J) with tasks from §11 (test program, 4 readings typed into the
  sheet and checked ±5 %, 3 phone calls relayed on the intercom, SKALA printout to the supervisor desk,
  oscillograph button); tension 0–3 (§12) driving annunciator blink rate and a red light at 2+;
  diary on the SKALA terminal (localStorage, pixel canvas, hidden textarea for input);
  8 readable documents incl. 2 classified (§14), L switches RU/EN. New: intercom, SKALA printer.
- Milestone 3 (17 Dec): AZ-5 sealed cover (az5.js), early-AZ-5 scenario switch (story/scenarios.js),
  hidden sequence S1–S5 (story/sequence.js: test program approvals page, ECCS panel, shift
  logbook, Ministry line key), decision call at 4× (story/decision.js), three endings with
  fade, message, test log and cards (story/endings.js), door swing + onSavedDoorOpen() hook,
  ?debug=seq. All three endings checked headless (Playwright); DESIGN §5/§6 updated.
- Milestone 4 part 1 (17 Dec): audio engine (game/src/audio/), buses sfx/ambience/alarms/voice/music,
  Kenney samples with HL1 processing (22.05 kHz, 10-bit), synthesized room tone, panel beeps, relays,
  phone ring, printer, pump whine, rumble, chime, klaxon, explosion (siren only at the actual
  explosion, second thump, power dies, ringing), footsteps (1 per 1.2 m). Game actions reach audio
  via cues.js. M mutes. CREDITS.md added.
- Milestone 4 part 2 (17 Dec): music bus. Desk radio on the SIB desk (radio.js): power knob and next
  button, shuffled playlist probed from audio/music/radio/radioN.mp3, static bursts, small-speaker
  filter, ducked under phone ring and call/intercom lines, pauses with the game, dies at the second
  thump, fades with the ending. Ending songs by ending id (music.js, streamed via media elements),
  start 2 s into the fade, ringing ducked under them, 1 s fade on restart. Debug K skips to a
  song's end. DESIGN §7 "Music" updated.

- Milestone 4 part 3 (25 Dec): voiced phone and intercom lines. game/audio/voice/lines.json is the
  single source of line text (3 task calls, Ministry exchange, 2 decision calls, Akimov «Нажимаю
  АЗ-5!»), each phone line with a "БЩУ-4, …" intercom variant. tools/gen_voices.py (Piper; denis,
  dmitri, ruslan) writes committed wavs. voice.js: phone and intercom chains, queued lines, radio
  ducking, pause, stop at the explosion. ui/subtitles.js: RU + EN always; L = log and documents only.
  Relaying a call on the intercom now plays the caller's intercom variant (old player relay text
  removed). Debug V cycles lines through both chains.
- Decision scene rework (25 Dec): player is Марченко Олег Петрович (story/player.js; lines use
  {surname}/{name}). Two separate calls (First Department, then the department head), each
  answered on the phone or falling back to the intercom after 20 s; 10 s at 4×, 1× from the first
  ring until call 2 ends, 10 s gap, then 4×. AZ-5 unlocks only after call 2. Checked headless
  (Playwright, S4 at 00:29): answered → saved ending; ignored → intercom, silence ending.
- Design update (25 Dec): main menu (§16) and sandbox mode (§17); milestones 4c–4e added, 4b postponed (§9).
  Sandbox physics checked in a throwaway JS prototype (not in the repo): matches the Python night
  (ORM 6.6 at 01:22:30, fuel melts 4.05 s after AZ-5), ~9 µs per step on a desktop-class CPU.
- Milestone 4c (25 Dec): main menu (ui/menu.js; text in ui/menupages.js, pixel canvas in ui/pixelscreen.js)
  over the room from a fixed camera, rendered once, not per frame. Controls and Credits pages (CREDITS.md
  through a symlink in game/), sandbox greyed out, Esc pause screen (Resume / Main menu), last ending
  screen → menu. Reset = page load: toMenu() reloads without URL parameters, so every run starts from
  freshly built state; the diary stays in localStorage. Modes start through startMode(id) in main.js.
  lock.js retries the pointer lock (Chrome refuses it for ~1 s after Esc). ?debug=1 / ?debug=seq skip the
  menu but keep "click to start" (the browser needs a click for the pointer and audio). Checked headless
  (Playwright): start, pause, menu, start again; historical and saved endings → menu → start; debug URLs.
- Menu sound (25 Dec): "press any key" start screen (ui/menu.js 'start'), shown only if the AudioContext, now
  built at page load, isn't running after 400 ms. Room tone fades in over 1.5 s and carries on into the game
  (same nodes). Cues menu.move / menu.select / menu.off in sounds.js; M mutes in the main menu. The pause
  menu is silent (its context is suspended). Checked headless (Playwright): cue counts, start, pause, back
  to the menu, debug URLs.
- Radio (25 Dec): song count is fixed (SONG_COUNT in audio/radio.js, now 6) instead of probing for files at
  load, which logged a 404. Update it when adding radioN.mp3 files.
- Design (25 Dec): DESIGN §5, §7, §9 and §16 brought in line with the code.

## Next
- Milestone 4d part 1: sandbox model in Python, JS port, parity test (§17).
- Milestone 4d part 2: sandbox controls and live displays.
- Milestone 4d part 3: orders, rounds, faults, meltdown, incident report.
- Milestone 4e: sandbox plant side.
- Milestone 5: intro, finale effects. Screen shake and flickering lights (§6, §8) are not in the code yet.
- Postponed: milestone 4b, figures (§13), incl. the two agents via onSavedDoorOpen().
- CLAUDE.md: the sandbox exception is in the physics rule, but the end of the old rule is still under it; remove it.


## Known issues
- The night plays in ~8.5 min, not ~10: main ends at the explosion, ~16 s into the slow-motion segment.
- Which pump numbers coast (13, 14, 23, 24) is a cosmetic choice; counts come from the sim.
- Phone call times and messages (23:12, 00:05, 01:10) and reading windows are design choices, untuned.
- Diary entries are per browser and per address (localhost vs 127.0.0.1 differ); no file export.
- Export: run with OPENBLAS_NUM_THREADS=1, otherwise 8 workers x 8 BLAS threads thrash (~9 min when set).
- No intro yet; playback starts at 23:10 when the pointer locks after the menu.
- Menu: real Esc key and the quick Esc → Resume retry not checked in a real browser (headless Chromium
  ignores Esc for pointer lock); not run on the i3 yet.
- Menu sounds: levels set without listening; the start screen ignores Esc (Chrome doesn't count it as input).
  The mute is not kept when returning to the menu (page load).
- After a code change the browser may mix cached and new files (python's http.server sends no cache headers)
  and hang on "Loading…". Hard reload (Ctrl+Shift+R), or keep DevTools > Network > Disable cache on.
- Sandbox trip limits, rod speed, fault timing and dry-out values are untuned design choices (§17).
- Safe early-AZ-5 scenarios still log a boom-level "PROMPT CRITICAL" event (e.g. press at 00:32), so
  annunciators blink at boom rate in the saved ending. Comes from the sim; decide whether to retune.
- Untuned: S3 accepts P within ±5 % over the last 90 sim s; DECISION_RATE 4; ¼× then 1× after an
  early press; decision RING_DELAY 10 s, CALL_GAP 10 s, ANSWER_WINDOW 20 s.
- With S4 at ~00:29, call 2 ends ~00:30:30–00:31:15; a late finish lands in the 00:31:00–00:31:30
  damaged window, so AZ-5 stays locked until 00:32.
- Second thump uses a fixed 3 s (SECOND_THUMP_S): the timeline has no second-explosion event.
  meta.times.explosion2 is used if the sim export adds it.
- ruslan voice (electrical shop, department head) is CC BY-NC-SA 4.0: fine for a free release with
  credit; swap to denis/dmitri if the game is ever sold.
- Task calls still go "missed" if unanswered; only the decision call falls back to the intercom.
- The Ministry exchange's intercom variants (ministry_hello_ic, ministry_ack_ic) are generated but unused.
- Voice tuning (pitch offsets, effect levels) only checked in a desktop Chrome, not on the i3.
- The saved-ending corridor is a painted plane; the back wall has no real opening (needed for §15).
