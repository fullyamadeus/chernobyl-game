# PROGRESS

## Done
- sim/chernobyl_sim.py: added az5_time / test_time / t_end options; retuned graphite-tip worth.
- sim/export_timeline.py: writes data/timeline.json (historical night + 267 early-AZ-5 scenarios).
- docs/DESIGN.md: full design.
- Milestone 1 (game/): room blockout with curved panel wall, first-person controls
  (pointer lock, WASD, Shift, collision), SIUR desk with live power meter (P + setpoint)
  and wall clock, playback by `schedule` (log interpolation for P). Esc pauses.
  URL params: `?t=<sim s>` start time, `?debug` shows time/segment/P.
  Verified by headless Firefox render only; walking and collision not tested by hand yet.

## Next
- Play-test M1 by hand (movement, collision around desks, framerate on target laptop).
- Milestone 2: all displays, rod position display, annunciators, Tab event log.

## Known issues
- game/data is a symlink to ../data; itch.io build will need a real copy.
- Three.js loads from jsDelivr CDN (needs network on first load).
- Rod position display placeholder disk is partly hidden behind the SIUR desk riser.
- Headless Firefox `--screenshot` doesn't capture WebGL; use canvas.toDataURL for test renders.
