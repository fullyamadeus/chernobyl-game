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

## Next
- Milestone 2b: tasks (§11) and tension levels (§12); red annunciator light at tension 2+.
- Milestone 3: AZ-5 interaction and scenario switching (interact.js is ready for the cover/button), interactible objects (section 14).

## Known issues
- 60 fps on the target i3 laptop not yet verified (only tested headless with software rendering).
- The night plays in ~8.5 min, not ~10: main ends at the explosion, ~16 s into the slow-motion segment.
- Which pump numbers coast (13, 14, 23, 24) is a cosmetic choice; counts come from the sim.
- Export: run with OPENBLAS_NUM_THREADS=1, otherwise 8 workers x 8 BLAS threads thrash (~9 min when set).
- No intro yet; playback starts at 23:10 when the pointer locks.
