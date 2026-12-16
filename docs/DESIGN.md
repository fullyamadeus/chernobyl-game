# DESIGN — Chernobyl Unit 4: The Last Two Hours

## 1. Concept
A first-person, low-poly (Half-Life 1 style) web game. The player stands in the
unit 4 control room (БЩУ-4) of the Chernobyl NPP from 23:10 on 25 April to
01:23:44 on 26 April 1986 and watches the night unfold. About 10 minutes real time.

- The player is a fictional engineer from the turbine test team (Dontekhenergo),
  in the room for the turbine rundown test. They can walk, look, press buttons,
  switches and phones, and do small tasks that fit their role (section 11).
  Tasks never change the physics. Almost nothing changes history.
- One thing can: the AZ-5 emergency button. Pressing it early runs a
  precomputed physics scenario, and the physics decides the ending (section 6).
- Every number shown comes from `data/timeline.json`, produced by
  `sim/chernobyl_sim.py` through `sim/export_timeline.py`. The game never invents numbers.

Tone: procedural and tense, with tension rising in steps that follow the history
(section 12). Hum, relays, printers, phone calls, the shift talking over the
intercom. No music until the end. 4–6 procedural low-poly figures work in the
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
| Shift supervisor desk | Phones, the test program on paper, intercom | events |
| SKALA printer and terminal | Prints the ORM printout at 01:22:30; CRT with readouts | `orm`, `xe`, `void`, `tfmax`, spectrum |
| Annunciator strip | Rows of backlit alarm tiles that blink with events of level warn/alarm/boom | events |

There's a door to the corridor at the back (locked, only rattles at the explosion).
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
Controls: WASD + mouse, E = interact, Tab = event log overlay, L = log language
(RU/EN), Esc = pause. Hover shows a small label (RU name + EN translation).

Cosmetic (do not change the data):
- Phones ring at events; picking up plays a short line (intercom style).
- Lamp test button: all annunciator tiles light for 2 s.
- Tear off the SKALA printout at 01:22:30: a paper sheet showing "ОЗР = 6.6".
- Chart recorder paper scrolls with power.
- Switches on the turbine desk click but do nothing ("not your desk, comrade").
- Tasks from the player's job sheet (section 11).

The one real choice, **AZ-5**:
1. Lift the sealed cover (first E), with a warning tooltip.
2. Press the button (second E).
3. Choose the scenario with the latest `az5` ≤ press time. Continue the
   display from the press time, offsetting the scenario's clock by
   (press time − az5). The grid error is at most 30 s.
4. Switch to slow motion (¼×) for the first 10 s after the press, as in the finale.
5. If the player hasn't pressed AZ-5 by 01:23:40, Akimov presses it (historical):
   the intercom says "АЗ-5!" and the main timeline continues.

## 6. Endings
The outcome comes from the physics. The current windows (see
`meta.outcome_windows`; rerun the export after any sim change):

| AZ-5 pressed | Outcome |
|---|---|
| 23:10:30 – 00:30:30 | safe |
| 00:31:00 – 00:31:30 | damaged (regulator pulling rods hard after the collapse) |
| 00:32:00 – 00:43:00 | safe |
| 00:43:30 – 01:07:30 | damaged |
| 01:08:00 – 01:18:30 | explosion |
| 01:19:00 – 01:21:30 | damaged |
| 01:22:00 – 01:23:40 | explosion (includes the historical press) |

- **safe**: AZ-5 pressed during normal operation, or right after the 00:28 power
  collapse while the regulator still has rods in. Rods reach the bottom, power falls.
  Ending: the test is postponed and the reactor is shut down. Text cards on what
  that night would have meant, and why the design flaw still had to be fixed.
- **damaged**: the power excursion goes above nominal but the fuel doesn't reach
  melting. Ending: the reactor is badly damaged and an investigation follows. The
  graphite-tip flaw is revealed without a catastrophe.
- **explosion**: historical, or AZ-5 pressed with too few rods in. Ending: the
  finale (screen shake, the log floods, lights fail, the explosion, silence, black
  screen), then text cards with the historical facts.

The key lesson: by the 01:22:30 printout there was no safe button left. The
only way out was earlier, when the operators followed the regulations and
stopped instead of pulling rods to recover power.

## 7. Audio
A mix: Web Audio synthesis for continuous sounds (hum, buzz, ventilation,
drones), recorded samples for short sounds (relays, phones, klaxons, printer,
switches). Only CC0 or royalty-free sources, each listed in CREDITS.md. No
Half-Life (Valve) assets. For the HL1 feel, samples are resampled to 22.05 kHz
with light bit-crushing. Volume of alarms and room sound follows the tension
level (section 12). Sounds:
- Room tone: 50 Hz hum, fluorescent buzz, ventilation noise.
- Relay clicks on events, the teletype/printer for SKALA, phone ring, buttons and switches.
- Alarms: annunciator chime (warn), klaxon (alarm), continuous siren (boom).
- Pump coast-down whine after the test starts, rising low rumble after AZ-5.
- Explosion: two thumps (the steam explosion, then the second explosion), then
  the ventilation stops and only a ringing tone remains.
- Intercom voices: text plus a radio filter for now. Recorded Russian lines later if possible.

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
   Plus a room detail pass: dimmer lighting, props (section 2).
2b. Tasks and diary(section 11), tension levels (section 12), interactive documents (section 14).
3. AZ-5 interaction and scenario switching; all three endings as text cards,  interactive documents (section 14).
4. Audio (section 7).
4b. Figures (section 13).
5. Intro (SKALA boot/login), finale effects, ending screens.
6. Polish, test on the target laptop, publish to itch.io.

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

//Special subtask - Journal
-On the table with the computer rightt by the door, sitting on a computer (clicking e) should open a diary which the player can open and write anything he wants. The player can start a new diary entry, or he can select to read previous ones. Previous one should be stored somehwere so even when the game re starts theyre kept.
-The UI of the diary should resemble a very simple text editor where the player can write. No need for fonts, headings, images or anything. Just typing and back space and new line. Also a side bar for displaying earlier entries. 
-Use a pixalated font fitting the aesthetic

Rules:
- Tasks are optional. No fail state. Time never pauses for a task.
- Tasks never change `timeline.json` or the outcome.
- Typed readings are compared with the timeline value (±5 %) and marked
  right or wrong; wrong values stay in the log. Missed tasks are marked missed.
- The player's test log is shown before the ending text cards.
- Reading times are design choices, tuned in playtests.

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
- Early AZ-5: level 3 for 10 s, then `safe` → 1, `damaged`/`explosion` → 3.
- Sirens only from the explosion (`boom`). Before that, chimes and klaxons only.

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
- No speech animation; voices come through the intercom style text.

## 14. Filler objects and interactibility 
- In order to make the game feel more alive, make the clipboards and other notes found in the room and tables clickable, revealing files that are filled with stuff like previous logs of tests, orders, reports etc. 
-They are purely cosmetic and dont alter anything, nor are they part of a task like in §11. The diary in 11 is also a seperate thing which you can write into, while these cosmetic docs and files will only be readable.
-The UI should resemble a normal file reading in a game, where the letter takes up the centre of the screen while the background is still visable around the letter. You open and close a letter with E
- The look of the letters and files should resemble 1980s soviet burocratic documents, also include some crossed out words here and there.
- Some documents should not be opened and should say "classafied", which will also be said by a charachter when we add them (§13).