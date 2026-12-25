# DESIGN — Chernobyl Unit 4: The Last Two Hours

## 1. Concept
A first-person, low-poly (Half-Life 1 style) web game. The player stands in the
unit 4 control room (БЩУ-4) of the Chernobyl NPP from 23:10 on 25 April to
01:23:44 on 26 April 1986 and watches the night unfold. About 10 minutes real time.

- The player is a fictional engineer from the turbine test team (Dontekhenergo),
  in the room for the turbine rundown test. They can walk, look, press buttons,
  switches and phones, and do small tasks that fit their role (section 11).
  Tasks never change the physics. Almost nothing changes history.
- One thing can: a hidden sequence ending in AZ-5 inside the safe window (section 6).
- Every number shown comes from `data/timeline.json`, produced by
  `sim/chernobyl_sim.py` through `sim/export_timeline.py`. The game never invents numbers.
- The game has two modes, chosen in the main menu (section 16): "26 April 1986"
  and "Sandbox" (section 17). Sections 1–15 describe the 26 April mode. Sandbox
  reuses the room, displays, audio and radio, but runs a live reactor model.

Tone: procedural and tense, with tension rising in steps that follow the history
(section 12). Hum, relays, printers, phone calls, the shift talking over the
intercom. No music until the end, except a radio the player can turn on
(section 7). 4–6 procedural low-poly figures work in the
room (section 13); people outside the room speak over the intercom and phones.

## 2. The room (БЩУ-4)
A long, windowless room with a curved bank of panels along one wall and the
operators' desks in front of it. Fluorescent ceiling, grey-green panels, cream
desks, linoleum floor. Approximate layout, left to right along the panel wall:

| Zone | Contents | Data shown |
|---|---|---|
| Reactor operator (СИУР) desk | Rod-control keys, AZ-5 button under a sealed cover, power meters | `P`, `setp`, `rho`, `period` |
| Rod position display | Round panel of 211 dial lamps (one per rod); number of "out" lamps follows ORM | `orm`, `depth` after AZ-5 |
| Unit operator (СИБ) desk | 8 main circulation pump indicators, drum level, feedwater | `flow`, `patm`, pump count by time |
| Turbine operator (СИТ) desk | Turbine 8 status, stop-valve lamps, test oscillograph | test start at `times.test_start` |
| Shift supervisor desk | Phones (with a Ministry duty officer line button), the test program on paper, shift operations logbook, intercom | events |
| ECCS (САОР) panel | Valve lamps and a plate showing the system disconnected since 14:00 25.04 | — (historical, static) |
| SKALA printer and terminal | Prints the ORM printout at 01:22:30; CRT with readouts | `orm`, `xe`, `void`, `tfmax`, spectrum |
| Annunciator strip | Rows of backlit alarm tiles that blink with events of level warn/alarm/boom | events |

There's a door to the corridor at the back. It is locked and rattles at the
explosion. It opens in the "saved" ending (section 6) and in the future
post-explosion level (section 15).
Room size is about 25 × 12 m, ceiling 4 m.

Lighting is dimmer than the real room (an artistic choice; the real БЩУ was
brightly lit). Props: mugs, paper logbooks, the printed test program,
clipboards, desk phones, chairs, cable trays, numbered panel plates, a door
with a push bar and a small wired-glass window.

## 3. Time and playback
Sim time t = 0 is 23:10:00. The game plays the night by segments, using the
`schedule` array in timeline.json:

| Segment | Sim time | Real seconds | Speed |
|---|---|---|---|
| Power reduction | 23:10:00 → 00:28:00 | 150 | ~31× |
| Power collapse | 00:28:00 → 01:00:00 | 120 | 16× |
| Xenon pit | 01:00:00 → 01:22:30 | 150 | 9× |
| ORM printout | 01:22:30 → 01:23:04 | 34 | 1× |
| The test | 01:23:04 → 01:23:40 | 36 | 1× |
| AZ-5 | 01:23:40 → end | 120 for 30 sim s (stops at the explosion, ~4 s) | ¼× slow motion |

Exception: while the decision scene is open (section 6), playback runs at 4×
(a named constant, tuned in playtests), except from the first ring of the first
call until the second call ends, which runs at 1× (real time).

Plus about 45 s of intro (boot/login screen, walking in) and the ending
(section 6). Total is about 10 minutes.

Interpolation: linear between samples, except `P`, which is interpolated in log space.
The clock shown on the wall clock and the SKALA display is `clock_start + t`.

## 4. Data contract (data/timeline.json)
- `meta`: constants, key times (`meta.times.*`, in sim seconds), outcome windows, field descriptions.
- `schedule`: the segments above.
- `main`: historical night, columnar: `main.P[i]` is power at `main.t[i]`.
  Fields: `t P setp k rho orm xe void tf tfmax flow depth patm period spec_fast spec_epi spec_th`.
  Sampled every 1 s, every 0.05 s from 01:23:00, every 0.005 s after AZ-5.
- `events`: `{t, level, ru, en}` with level `info | warn | alarm | boom`.
- `scenarios`: one per early AZ-5 time on a 30 s grid:
  `{az5, outcome, p_max, boom_t, data, events}`, where `outcome` is `safe | damaged | explosion`.
  `data` holds `t P k rho void tf tfmax depth patm period` from az5 to az5+30 s (or the explosion).
  For `orm xe flow setp spec_*`, hold the last value from `main`.

## 5. Interactions
Controls: WASD + mouse, Shift = walk faster, E = interact, J = job sheet, Tab =
event log overlay, L = log and document language (RU/EN), M = mute, Esc = pause (resume, or back to the main menu, section 16). Hover shows
a small label (RU name + EN translation).

Cosmetic (do not change the data):
- Phones ring at events; picking up plays the caller's voiced line on the handset
  (section 7 "Voices"). Relaying a task call on the intercom plays the caller's
  "БЩУ-4, …" variant over the ceiling speaker.
- Lamp test button: all annunciator tiles light for 2 s.
- Tear off the SKALA printout at 01:22:30: a paper sheet showing "ОЗР = 6.6".
- Chart recorder paper scrolls with power.
- Switches on the turbine desk click but do nothing ("not your desk, comrade").
- Tasks from the player's job sheet (section 11).
- Readable documents (section 14).

The one real choice, **AZ-5**:
1. The cover is sealed and locked by default. E shows "Не ваш пульт, товарищ /
   Not your desk, comrade." It unlocks only when all are true:
   - the hidden sequence (section 6) has reached its last step,
   - the second decision call (section 6) has ended (it stays locked during
     both calls, even with S4 done), and
   - the scenario for the current sim time has outcome `safe`.
   It relocks when either stops being true (a lifted cover drops back; a broken
   seal stays broken). "Safe" is judged by the same rule as step 3: the
   scenario with the latest `az5` ≤ now. From the first scenario after the last
   safe one (currently 00:43:30) it stays locked for the rest of the night.
2. When unlocked: first E breaks the seal and lifts the cover, with a warning
   tooltip. Second E presses the button.
3. Choose the scenario with the latest `az5` ≤ press time. Continue the
   display from the press time, offsetting the scenario's clock by
   (press time − az5). The grid error is at most 30 s.
4. Switch to slow motion (¼×) for the first 10 real s after the press, as in the
   finale, then 1×. The event log and annunciators switch to the scenario's
   events (same clock offset); fields the scenario lacks hold their main value
   at the press time. Tension follows section 12 (early AZ-5).
5. If the player hasn't pressed AZ-5 by 01:23:40, Akimov presses it (historical):
   the intercom says «Нажимаю АЗ-5! / Pressing AZ-5!» (voiced), the button goes down
   and the main timeline continues.

Code: `game/src/az5.js` (button), `game/src/story/` (scenarios, sequence,
decision, endings, door, and the S2–S4 props), wired in `story/story.js`.

## 6. Endings
Three endings. Every ending fades to black (2 s), shows its own message, then
the player's test log (section 11), then text cards.

| Ending | How | Physics | Message |
|---|---|---|---|
| historical | The player does not finish step S4 | Main timeline, explosion | "26.04.1986, 01:23:44" |
| silence | S4 done, then no AZ-5 press before the safe window ends | Main timeline, explosion | "Вы знали. / You knew." |
| saved | S5: AZ-5 pressed inside the safe window | `safe` scenario | "Реактор остановлен в {press clock}. Испытание отложено. Вас больше никто не видел. / The reactor was shut down at {press clock}. The test was postponed. No one saw you again." |

- **historical** and **silence**: the finale (screen shake, the log floods,
  lights fail, the explosion, silence, black screen), then text cards with the
  historical facts. Later these two endings lead into the post-explosion level
  (section 15).
- The historical message's time comes from `meta.times.explosion`.
- **saved**: rods reach the bottom, power falls. 20 real s after the press the
  back door unlocks and swings open into the room (corridor light, an empty
  lit corridor painted in the doorway). From milestone 4b, two KGB agents walk
  in (hook `onSavedDoorOpen(fn)` in `story/endings.js`). 3 s later, fade to black.
- Ending timers count play time: they stop while the game is paused.
- Screens turn with Space / Enter / E / click; the last one returns to the main
  menu (section 16).
  One card states the fiction plainly: "This ending is fiction. Shutting the
  reactor down was an operator's duty, not treason. The flaw in the rod tips
  had already shown up in 1983 and was still in every RBMK reactor."

### Hidden sequence
The steps must be done in order. A later step done early does nothing (no
reset, no feedback). It is not on the job sheet. State is kept in memory only
and resets on restart. The steps never change `timeline.json`.

| Step | Where | Action | Not before |
|---|---|---|---|
| S1 | Test program, supervisor desk | Read to its last page, "Согласования / Approvals": only the plant chief engineer has signed; the chief designer and state regulator fields are blank | 23:10 |
| S2 | ECCS (САОР) panel | Inspect: valves closed since 14:00 25.04 | after S1 |
| S3 | Power meter, then the shift operations logbook | Read the power and write it in the logbook (reuses the reading mechanic; not a job-sheet task) | 00:28 power collapse event (`meta.times.regulator_fault`) |
| S4 | Supervisor phone | Press the line button "ДЕЖ. МИНЭНЕРГО" (Ministry duty officer) 3 times; a short report line plays | after S3 |
| S5 | AZ-5 | Break the seal, press (section 5) | AZ-5 unlocked |

Details:
- Steps are data in `story/sequence.js`: `{id, target, action ('use' | 'useN'
  + count), notBefore}`; `notBefore` is sim seconds or a `meta.times` key.
- S1 counts when the approvals page is shown. The test program stays on the
  desk after the job-sheet task, so it can be read again.
- S3: the logbook opens in the document reader with a number entry. Every
  entry stays in the book. It counts when the value is within ±5 % of P at any
  moment of the last 90 sim s (the meter is ~8 m away and P keeps drifting
  after the collapse; tune in playtests).
- S4: presses count only while S4 is the current step. Every press answers
  "ringing" unless it completes the step; then the report line plays.
- Debug: `?debug=seq` jumps to 00:27 with S1–S2 done (debug keys on too).

### Decision scene (after S4)
The player character is Марченко Олег Петрович (Marchenko Oleg Petrovich),
fictional, a Dontekhenergo test engineer (`PLAYER` in `story/player.js`; voice
lines use `{surname}` and `{name}`). After S4 two calls come on the supervisor
phone, one after the other. All timers count play time (they stop on pause).

| Step | Duration | Playback |
|---|---|---|
| Wait | 10 real s | 4× (`DECISION_RATE`) |
| Call 1 rings, then plays | up to 20 real s ringing, then the line | 1× |
| Gap | 10 real s | 1× |
| Call 2 rings, then plays | as call 1 | 1× |
| After call 2 | until AZ-5 or 00:43:30 | 4× |

- Each call: picked up within 20 real s → the voiced line on the handset
  (section 7 "Voices"); otherwise its «БЩУ-4, …» variant plays over the intercom.
- AZ-5 stays locked during both calls; it can unlock only after call 2 ends
  (section 5, item 1).
- Normal speed resumes when AZ-5 is pressed or the last safe window ends
  (00:43:30, see section 5); then AZ-5 relocks for good. If the window ends
  during the calls, they finish at 1×, then normal speed.
- If S4 is done after 00:43:30, both calls still come, with no 1× and no 4×,
  and AZ-5 never unlocks.
- Tension base 2 from S4 until normal speed resumes.

Call 1, First Department (fictional voice):
  RU «Товарищ Марченко, говорит первый отдел. Если испытание остановят, нам это
  не понравится. Пойдут слухи, люди начнут волноваться, а в министерстве ещё
  одно сорванное испытание никого не обрадует. В интересах партии, чтобы всё
  прошло гладко. Сделать вам лучше мы не можем. А вот хуже — вполне, товарищ
  Марченко.»
  EN "Comrade Marchenko, this is the First Department. If the test is stopped,
  we will not be pleased. Rumours will spread, people will get nervous, and the
  Ministry will not welcome another failed test. It is in the Party's interest
  that this goes smoothly. We can't make things better for you. We can
  certainly make them worse, Comrade Marchenko."

Call 2, the player's department head at Dontekhenergo (fictional, a different voice):
  RU «Олег, слушай. Если испытание сегодня пройдёт, я ухожу в Киев, в Минэнерго
  республики. Моё место займёт Гончаренко, его — Савчук, а я замолвлю слово,
  чтобы тебя поставили на место Савчука — руководителем группы испытаний.
  Только не делай глупостей.»
  EN "Oleg, listen. If the test goes through tonight, I'm off to Kyiv, to the
  republic's Ministry of Energy. Goncharenko takes my place, Savchuk takes his,
  and I'll put in a word so you get Savchuk's: head of the test group. Just
  don't do anything rash."

History vs fiction:
- Historical: every Soviet plant had a First Department (a secrecy office tied
  to the KGB). The test had failed before (1982, 1984, 1985), and the planned
  maintenance shutdown meant the next chance was a year away. The test program
  was not approved by the reactor's designer or the state regulator. The ECCS
  was disconnected at 14:00 on 25 April.
- Fiction: the threat, the promotion offer and the arrest. Pressing AZ-5 was a
  normal operator action. These lines are never put in the mouth of a real
  person (Dyatlov, Fomin, Bryukhanov). The names Марченко (the player),
  Гончаренко and Савчук are fictional.

### Outcome windows (physics)
AZ-5 unlocks only where the scenario outcome is `safe`. The current windows
(see `meta.outcome_windows`; rerun the export after any sim change):

| AZ-5 pressed | Outcome |
|---|---|
| 23:10:30 – 00:30:30 | safe |
| 00:31:00 – 00:31:30 | damaged (regulator pulling rods hard after the collapse) |
| 00:32:00 – 00:43:00 | safe |
| 00:43:30 – 01:07:30 | damaged |
| 01:08:00 – 01:18:30 | explosion |
| 01:19:00 – 01:21:30 | damaged |
| 01:22:00 – 01:23:40 | explosion (includes the historical press) |

Since S3 can't happen before 00:28, the player's real window is 00:28–00:30:30
and 00:32–00:43. The `damaged` and early `explosion` scenarios stay in the data
but the player can't reach them.

The key lesson: by the 01:22:30 printout there was no safe button left. The
only way out was earlier, when the operators followed the regulations and
stopped instead of pulling rods to recover power.

## 7. Audio
Engine: Web Audio, one AudioContext, built at page load for the main menu and
running from the first click or key press the browser accepts (section 16); with
`?debug` it is built by the click that starts the game. M mutes; the mute is not
kept across page loads. Pause suspends the context. Buses:
sfx, ambience, alarms, voice, music, into a master gain. Ambience and alarm
volume follow tension (section 12). Positional sounds use a PannerNode with
`equalpower` panning (not HRTF, for the i3); the listener follows the camera.

Sources:
- Synthesized in code, no files: room tone (50 Hz hum, fluorescent buzz,
  ventilation), panel beeps, relay clicks, SKALA printer, phone ring,
  annunciator chime (warn), klaxon (alarm), siren, pump coast-down whine (from
  `pumps_coast`), low rumble after AZ-5 (follows `P`), explosion thumps and the
  ringing tone.
- Samples, CC0 (Kenney RPG Audio), in `game/audio/sfx/`: footsteps
  (`sfx/footsteps/`), and page, door and metal-click sounds (`sfx/foley/`) for
  documents, the back door, switches and the AZ-5 seal. Listed in CREDITS.md.
  No Half-Life (Valve) assets.
- HL1 feel: samples are resampled to 22.05 kHz with light bit-crushing once, at
  load time.
- Footsteps: one material (linoleum), one step per 1.2 m walked (tuned),
  random variant, ±5 % pitch.

Events:
- Relay click on `info` events, chime on `warn`, klaxon on `alarm`.
- The siren starts only at the actual explosion (`meta.times.explosion`, or the
  scenario's `boom_t`), never on the `boom` level alone: safe early-AZ-5
  scenarios log a boom-level "PROMPT CRITICAL" event.
- Explosion: two thumps (the steam explosion, then the second explosion), then
  the ventilation stops and only a ringing tone remains.

Music (local only, not in git):
- Files in `game/audio/music/`: `end_historical.mp3`
  (Molchat Doma, Судно), `end_silence.mp3` (Molchat Doma, Клетка),
  `end_saved.mp3` (the player's choice), each ~30 s; radio songs in
  `game/audio/music/radio/` as `radio1.mp3`, `radio2.mp3`, … numbered without
  gaps (their number is `SONG_COUNT` in `game/src/audio/radio.js`). A
  missing file is skipped silently.
- Radio on a desk with two controls: a power knob (on/off) and a "next" button.
  Songs play in shuffled order without repeats, each from the start; when one
  ends the next plays; after the last, reshuffle. A short burst of static on
  power-on and on "next". Positional, small-speaker filter, quieter while a
  phone rings or a call plays, pauses with the game, stops at the explosion
  (power fails) and fades out with the fade to black.
- Ending songs start 2 s after the fade to black begins and play once under the message,
  test log and cards; silence after. They fade out on restart. Streamed
  through a media element, not decoded into memory.

Voices:
- Every phone and intercom line is voiced in Russian. `game/audio/voice/lines.json`
  is the only source of their text: one entry per line, `{id, speaker, ru, en, tts}`.
  `ru`/`en` are the subtitles; `tts` is what Piper reads (same as `ru`, respelled or
  stress-marked where Piper gets it wrong; empty = no audio, subtitles only, used for
  the player's own words: the player never speaks).
- Generated offline with Piper (`tools/gen_voices.py`, Russian voices denis, dmitri,
  ruslan; one voice and a fixed pitch offset per speaker, slight per-line tempo
  variation) into `game/audio/voice/<id>.wav`, mono 22.05 kHz, committed. Any wav can
  be replaced by a real recording. Licences in CREDITS.md.
- Every phone line has an intercom variant `<id>_ic`, its own file in the same voice,
  prefixed «БЩУ-4, … / Control room, …». It plays when the player relays a task call on
  the intercom and when an unanswered call falls back to the intercom.
- Runtime effects in Web Audio (`game/src/audio/voice.js`), two chains:
  - phone (handset, not positional): 8 kHz / 8-bit degradation, band 300–3400 Hz,
    carbon-mic peak ~1.8 kHz, soft clip, slow gain wobble, line hiss and 50 Hz hum while
    the line is open, rare crackles, pickup and hang-up clicks.
  - intercom (positional ceiling speaker above the supervisor desk, louder): band
    400–4000 Hz, metallic resonance ~1 kHz, hard clip, short room reverb, open/close
    clicks with a burst of hiss.
  Lines queue and never overlap; back-to-back lines on the same chain share one open
  line. They duck the radio, pause with the game and stop at the explosion.
- Subtitles (`game/src/ui/subtitles.js`): bottom centre, RU line with the EN line under
  it, always both. Long lines are split by sentence, timed in proportion to length.
  L affects only the event log and documents.
- Debug (`?debug=1`): V plays the next line, through the phone then the intercom chain.
- Character lines (e.g. "Не ваш пульт, товарищ") come with the figures in
  milestone 4b, positional.

## 8. Visual style and performance
- Low-poly geometry built in code (boxes, cylinders, extruded panels), low-res
  textures with NearestFilter, a slight colour palette shift, fog off.
- No real-time shadows. Lighting is baked into vertex colours or simple ambient + 2–3 point lights.
- Displays are canvas textures redrawn at ≤10 fps.
- Target: 60 fps at 1280×720 on an Intel i3 with integrated graphics; pixel ratio capped at 1.
- After AZ-5: screen shake from `P`, lights flicker when `P > 3200`.
- Base lighting stays dim. At tension 2+, blinking annunciators cast red light
  on the panels. No red emergency lighting before the explosion.

## 9. Milestones
1. Room blockout, first-person controls, one desk with a live power meter and clock from `main`. (done)
2. Full playback: schedule, interpolation, all displays, annunciators, event log (Tab).
   Plus a room detail pass: dimmer lighting, props (section 2). (done)
2b. Tasks and diary (section 11), tension levels (section 12), interactive documents (section 14). (done)
3. AZ-5, hidden sequence, decision scene, three endings with fade and message (sections 5, 6). (done)
4. Audio (section 7), in three parts: engine, room sound, effects, alarms and
   footsteps; music (radio and ending songs); phone and intercom voices (Piper). (done)
4b. Figures (section 13), including the two agents in the "saved" ending. (postponed)
4c. Main menu with sound, start screen, pause screen (section 16). (done)
4d. Sandbox, reactor side (section 17), in three parts: (1) Python model, JS port
   and parity test; (2) controls and live displays; (3) dispatcher orders,
   rounds, faults, meltdown and incident report.
4e. Sandbox, plant side: feedwater, drum level, turbines, steam dump, ECCS (section 17).
5. Intro (SKALA boot/login), finale effects, ending screens.
6. Polish, test on the target laptop, publish to itch.io (replace the private
   songs first, section 7).
7. (Future, not scheduled) After the explosion: walk out of the room (section 15).

## 10. Accuracy notes
- This is a toy model (one delayed-neutron group, a three-group neutron
  matrix, a lumped core), not an engineering analysis. Event times and the
  sequence are historical; magnitudes are plausible.
- The graphite-tip worth was retuned (`tip_worth = max(0.3, 2.5 − 0.08·ORM)` β), so
  a scram during normal operation gives only a small bump, as real RBMK scrams did.
  The historical run still goes prompt critical 1.9 s after AZ-5, and the fuel reaches
  melting 4.05 s after (01:23:44.05), with rods at 1.6 m.
- The intro card says so in one line: "Based on a simplified physics model. The
  sequence of events is historical."
- The hidden sequence, the decision scene and the "saved" ending are fiction
  built on historical facts (section 6, "History vs fiction").
- Sandbox is an ordinary fictional shift. Its extra physics (decay heat, dry-out)
  and trip limits are tuned model values, not plant data (section 17).

## 11. Tasks
The player has a job sheet (J opens it, a clipboard in the hand). Tasks fit a
turbine-test engineer: nothing on the reactor desk.

| Sim time | Task |
|---|---|
| 23:10 | Take the test program from the shift supervisor desk. |
| ~4 times (e.g. 23:40, 00:20, 00:50, 01:15) | Write readings into the test log: go to the named instrument, read it, type the value. |
| At phone events | Answer the phone, then relay the message on the intercom. |
| 01:22:30 | Tear off the SKALA printout and bring it to the shift supervisor desk. |
| 01:23:04 | Start the oscillograph on the turbine desk when the test begins. |

Special subtask — diary:
- On the table with the computer, pressing E on the computer
  opens a diary. The player can start a new entry or read earlier ones.
  Entries are stored so they are kept when the game restarts.
- The diary UI is a very simple text editor: typing, backspace and new line
  only. No fonts, headings or images. A side bar lists earlier entries.
- Use a pixelated font that fits the aesthetic.

Rules:
- Tasks are optional. No fail state. Time never pauses for a task.
- Tasks never change `timeline.json` or the outcome.
- Typed readings are compared with the timeline value (±5 %) and marked
  right or wrong; wrong values stay in the log. Missed tasks are marked missed.
- The player's test log is shown before the ending text cards.
- Reading times are design choices, tuned in playtests.
- The hidden sequence (section 6) is not a task and never appears on the job sheet.

## 12. Tension
One value, 0–3, that drives annunciator blink rate, alarm and room volume
(milestone 4), figure behaviour (section 13) and intercom pacing. Base level by
sim time; the levels are a design choice that follows the historical sequence,
not model output:

| Sim time | Base | Historical basis |
|---|---|---|
| 23:10 – 00:28 | 0 calm | Routine power reduction |
| 00:28 – 00:45 | 2 tense | Power collapse, argument over raising power again |
| 00:45 – 01:22:30 | 1 uneasy | Low power, xenon pit, drum level and feedwater alarms |
| 01:22:30 – 01:23:40 | 2 tense | ORM printout, the test starts |
| 01:23:40 → | 3 panic | AZ-5, power excursion |

- Events add spikes: `warn` +1 for 10 real s, `alarm` +1 for 20 real s.
  Before AZ-5 the level is capped at 2; panic happens only after AZ-5.
- Decision scene open (section 6): base 2.
- Early AZ-5: level 3 for 10 s, then `safe` → 1, `damaged`/`explosion` → 3.
- Sirens only from the actual explosion (section 7). Before that, chimes and klaxons only.

## 13. Characters
- 4–6 procedural low-poly figures (boxes and cylinders, shared geometry),
  HL1-scientist feel: white coats, dark trousers, ties, some glasses, white
  caps. Inspired by HL1, not copied: no Valve models or textures, no copies
  of specific HL characters.
- Faces: 32×32 canvas textures generated from a seed (skin tone, hair,
  eyebrows, moustache, glasses), NearestFilter. Seeded, so the same each run.
- Names: the event log names real people (Akimov, Toptunov, Dyatlov). Figures
  at their desks show only their role on hover (e.g. "СИУР / reactor
  operator"). Random names (seeded, from common Russian and Ukrainian names)
  go only on extra fictional staff.
- Behaviour by tension: 0 seated or standing, small idle moves; 1 more
  looking at panels; 2 walking between desks, leaning over the SIUR desk;
  3 fast moves and arms raised. Keep moves small so they don't look comic.
- No speech animation; voices come through the phones and the intercom.
- "Saved" ending: two agents in dark coats enter through the back door
  (section 6). Fictional, no names.

## 14. Filler objects and interactivity
- To make the room feel alive, clipboards and other notes on the tables are
  clickable and open documents: earlier test logs, orders, reports and so on.
- They are purely cosmetic and change nothing. They are not tasks (section 11).
  The diary in section 11 is separate: the player writes in it, while these
  documents are read-only.
- The UI is a normal in-game document reader: the page takes up the centre of
  the screen, with the room still visible around it. E opens and closes it.
- The documents look like 1980s Soviet bureaucratic papers, with some
  crossed-out words here and there.
- Some documents can't be opened and say "СЕКРЕТНО / Classified". A character
  will also say so once figures are added (section 13).
- The test program used in step S1 (section 6) uses this reader.

## 15. Future update: after the explosion (not scheduled)
Applies to the two endings where the reactor explodes (historical and silence).
Instead of fading to black at once, the game goes on:
- The back door opens. The player walks out into dark corridors: power partly
  lost, emergency lighting, dust, steam, water on the floor, fallen ceiling panels.
- Goal: reach a point where the destroyed reactor hall is visible (glow, smoke,
  debris). Historical basis: Akimov sent two trainees to lower the rods by hand;
  they reached the reactor hall area, saw the destroyed reactor, and both died of
  acute radiation syndrome.
- Found on the way: graphite blocks and fuel debris, anonymous injured staff
  (fictional, unnamed; no real victim is portrayed). Show what is true for the
  first hour: steam scalds, thermal burns, vomiting. Radiation skin burns appeared
  days later.
- Sound: fire engine and ambulance sirens in the distance (historical: the first
  fire crews arrived within minutes, around 01:28).
- Prop idea: a dosimeter that pegs at its scale limit (historical: the dosimeters
  at hand topped out at 1000 µR/s, 3.6 R/h).
- Numbers: the sim ends at the explosion. Any dose rate shown must come from a
  cited historical estimate, kept in its own data file and labelled as historical.
- Ends with a fade to black at the viewpoint (or after a time limit), then that
  ending's text cards.
- Scope: a new small level (corridors, stairwell, viewpoint), emergency lighting,
  same i3 performance budget.

## 16. Main menu
- Shown on load, before anything plays. Background: the real control room scene
  from one fixed camera, dim, with no playback running.
- Text in the pixel font, RU with EN under it. Mouse, or arrow keys + Enter.

| Item | Action |
|---|---|
| 26 апреля 1986 / 26 April 1986 | Starts the 26 April mode at 23:10 |
| Песочница / Sandbox | Starts sandbox. Greyed out, "В разработке / In development", until milestone 4d part 2 |
| Управление / Controls | Key list |
| Авторы / Credits | Contents of CREDITS.md, and the "simplified physics model" line (section 10) |

- Start screen: browsers block sound until the player clicks or presses a key, so
  the first load shows "Нажмите любую клавишу / Press any key" over the room. That
  input starts the AudioContext and opens the menu, and never selects an item. Esc
  is ignored here: Chrome doesn't count it as input that allows sound. Skipped when
  the context is already allowed to run (e.g. on returning to the menu); the game
  waits up to 400 ms at load to find out.
- Menu sounds: the room tone (section 7) at tension 0, fading in over 1–2 s; a
  quiet relay click when the highlight moves to another item (mouse or arrows,
  once per change, not while the mouse stays on it); a heavier switch click on
  select. Clicking a greyed-out item gives a dull click; the arrow keys skip it. M
  mutes. No panel beeps, no music. The Controls and Credits pages scroll and close
  silently.
- The click that starts a mode also locks the pointer. The room tone carries on
  into the game without a gap.
- Esc in game: pause with "Продолжить / Resume" and "Главное меню / Main menu".
  Leaving a run discards it; the diary is kept. The pause screen is silent.
- A mode always starts from a clean state, also after an ending or an abandoned run:
  returning to the menu reloads the page.
- `?debug=1` and `?debug=seq` skip the menu and start the 26 April mode.
- The boot/login intro (milestone 5) plays after "26 April 1986" is chosen.

## 17. Sandbox mode
An ordinary shift at a working RBMK. Nothing is scripted: no historical events, no
regulator fault, no turbine test, nobody presses AZ-5 for the player, no story
endings. The player runs the reactor and can wreck it.

### Setting
- The same room, on a fictional ordinary day: Tuesday 12 March 1985, from 08:00.
  No shift end; the clock just runs.
- The player is the reactor operator (СИУР), unnamed, not Marchenko. They also
  work the pump desk (a simplification: really a separate operator).
- Start: steady 3200 MW, xenon in equilibrium, ORM 29.3, 6 pumps running, 2 on standby.
- Remove or swap everything tied to 26 April: test program, turbine-test job sheet,
  shift logbook entries, test documents, the Ministry line, the hidden sequence,
  decision calls, and the ECCS plate "disconnected since 14:00 25.04" (ECCS shows ready).

### Physics
- Live, not played back. Python stays the source of truth: `sim/sandbox_sim.py`
  imports the constants and functions of `chernobyl_sim.py` and adds a
  `step(state, inputs, dt)`. `chernobyl_sim.py` and `timeline.json` do not change.
- `sim/export_sandbox.py` writes `data/sandbox.json` (constants, start state) and
  `data/sandbox_tests.json` (reference runs). `game/src/sandbox/reactor.js` is a port
  of the same step and must match the reference runs. No physics constant is typed in JS.
- Same reactor as the 26 April model (same structural absorption).
- Step: 0.05 s (up to 0.1 s at 60×); 0.0005 s while ρ > 0.5 β. In the matrix
  exponential, accumulate exp(M) − I while squaring, to limit round-off.

Additions to the model (tuned values, not plant data):

| Addition | Rule |
|---|---|
| Decay heat | 6.6 % of power at equilibrium, in 5 groups: share 1.6 / 1.7 / 1.3 / 1.2 / 0.8 %, time constant 10 / 100 / 1000 / 2·10⁴ / 3·10⁵ s. Heat = 93.4 % of fission power + the groups |
| Dry-out | Fuel-to-water heat transfer × (1 − 0.98·smoothstep(void from 0.80 to 0.93)) |
| Pump changes | Flow follows the running pump count with a 30 s time constant |
| Natural circulation | Flow never below 4 % of 6-pump flow |
| Setpoint | Moves at no more than 5 MW/s (10 MW/s trips the reactor) |
| Rods | ORM is limited to 0–211 equivalent rods |
| Manual → auto | No jump: the regulator restarts from the current ORM, and the setpoint is set to the current power |
| Drum pressure | The `chernobyl_sim.py` formula for before the test (turbine valves hold ~70 atm) |
| Shutdown | Once fission power falls below 1 MW it is latched at zero for good; decay heat and xenon keep running |

### Controls
| Desk | Control |
|---|---|
| Reactor (СИУР) | Regulator auto / manual; power setpoint up / down; rods in / out while held (manual only, 0.1 equivalent rod/s); AZ-5 (cover not sealed); two protection bypass keys under covers |
| Pumps (СИБ) | On / off for each of the 8 pumps |
| Wall clock | Time speed 1× / 10× / 60×; drops to 1× on any `alarm` |

- Other switches stay decorative. All existing displays read the live state.
- Every state change has a lamp or gauge the player can see from the control.

### Protections
| Trip | Limit | Action |
|---|---|---|
| Power (АЗМ) | above 110 % of the setpoint | AZ-5 |
| Period (АЗС) | shorter than 20 s (1 s smoothing) | AZ-5 |

- Each has a warning first: power above 105 %, period below 40 s, ORM below 15 rods.
- Low ORM never trips the reactor; it only warns. Same trap as in 1986.
- With both protections on, no single mistake at normal ORM destroys the reactor.
  Destroying it takes a bypass, or AZ-5 with almost no rods left.
- After AZ-5, or if xenon kills the chain reaction, the reactor stays shut down.
  The player can stay in the room, or start a new shift from the pause menu.
  Restarting the reactor is not modelled (the model has no neutron source).

### Destruction
Both happen when the hottest fuel reaches 3100 K:
- **Explosion**: ρ reached 1 β, or power passed 10× nominal. Uses the 26 April finale.
- **Meltdown**: anything slower. Channels rupture one by one: alarms flood, rumble,
  steam, lights fail, no blast. Then a fade.

Then an incident report on one typed page: time, type, the player's last actions
with times, protections bypassed, limits crossed, and what would have prevented it.
Built by rules from the recorded actions, never invented. Then restart or menu.

### Tasks
A switch on the sandbox start screen: "Задания / Tasks" on or off. Off = free play
with no orders, rounds or random faults. Nothing is a fail state; ignored tasks are
only marked missed.

- **Dispatcher orders** (phone): change power to X by a time, hold for N hours.
  Normal orders: 2000–3200 MW, at most 800 MW/h, hold 2–4 h; ORM stays above 17.
  Rarely, an order for 1600 MW for 4 h: ORM would fall to about 10, so the right
  answer is to refuse by phone. Power is thermal MW until milestone 4e.
- **Rounds**: log readings (section 11 mechanic), take a SKALA printout, check ORM.
- **Random faults**, one at a time, always recoverable: one pump trips (the
  regulator copes); two pumps trip (start the standby pumps within about 30 s at
  full power); the regulator drops to manual; the power meter sticks (compare with SKALA).

Tension (section 12) follows the live state: 0 normal, 1 warning, 2 alarm, 3 after a
trip with rising power or once destruction starts.

### Reference results (prototype, 25 Dec 2026)
The Python model must reproduce these within a few percent:

| Run from steady 3200 MW, unless stated | Result |
|---|---|
| Nothing touched, 1 h | Stays at 3200 MW, ORM 29.3 |
| 1 pump lost, regulator on | Peak 3370 MW, no trip |
| 2 pumps lost, nothing done | Power trip after about 33 s |
| 2 pumps lost, 2 standby started after 30 s | Peak 3504 MW, no trip |
| Rods out 0.1/s, protections on | Power trip after 10 s |
| Rods out 0.1/s, protections off | Meltdown after about 75 s |
| All pumps off, protections off, regulator on | Meltdown after about 75 s |
| All pumps off and AZ-5 at once | Survives, hottest fuel 1843 K |
| To 2400 MW at 800 MW/h, hold 4 h | Lowest ORM 22.6 |
| To 1600 MW at 800 MW/h, hold 4 h | Lowest ORM 10.2 |
| To 200 MW at 6000 MW/h, AZ-5 after 1.5 h in total, protections off | ORM 0, explosion |

### Not in the first version (milestone 4e or later)
Feedwater, drum level, turbine load and electrical MW, steam dump, ECCS, cold
start-up, refuelling, flux shape (the model is a point reactor).
