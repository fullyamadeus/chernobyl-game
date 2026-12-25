# Chernobyl Unit 4 — first-person web game
Scripted ~10 min real-time experience of 23:10–01:23:45 (25/26 Apr 1986),
viewed from the unit 4 control room. Player can press buttons/levers but
can't change history, except via one hidden ending (see docs/DESIGN.md).

## Stack
- Three.js via CDN import map, plain ES modules, no build step
- Run: `python -m http.server` in /game
- Low-poly Half-Life 1 style: procedural geometry, low-res textures, no shadows
- Must run smoothly on Intel i3 / 8GB / integrated GPU

## Rules
- Physics source of truth = the Python sims. The 26 April mode only plays back
  data/timeline.json. Sandbox runs a JS port of sim/sandbox_sim.py that must pass
  the parity test. Change physics only in the sims.;
  it plays back data/timeline.json. Change physics only in the sim.
- Keep files small and single-purpose.
- Edit files in place; never rewrite a whole file for a small change.
- Ask before refactors, new dependencies, or deleting files.
- Commit to git after each working change, with a short message.

## Replies
- Concise. No praise, no filler, no recaps of what I said.
- After a change: 1–3 lines on what changed and how to test it.
- If unsure about a design choice, ask one short question.

## Session end
Update docs/PROGRESS.md (done / next / bugs) when I say "wrap up".
