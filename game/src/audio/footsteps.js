// Footsteps (DESIGN §7): one step per STEP_M walked, only while moving and in no UI or
// reader. Random variant (never the same twice in a row), ±RATE_VAR playback rate, slight
// alternating left/right pan. Non-positional, sfx bus.
import { FOOTSTEPS } from './sounds.js';

export const STEP_M = 0.6;
const RATE_VAR = 0.05, PAN = 0.12, GAIN = 0.45, TELEPORT = 1;

export function makeFootsteps(ctx, samples, bus) {
  const sides = [-PAN, PAN].map((pan) => { const p = new StereoPannerNode(ctx, { pan }); p.connect(bus); return p; });
  let lastX = null, lastZ = 0, acc = 0, side = 0, last = -1;

  return {
    update(camera, active) {
      const { x, z } = camera.position;
      const d = lastX === null ? 0 : Math.hypot(x - lastX, z - lastZ);
      lastX = x; lastZ = z;
      if (!active || d > TELEPORT) return;
      if (d === 0) { acc = Math.max(acc, STEP_M * 0.7); return; }   // first step comes soon
      acc += d;
      if (acc < STEP_M) return;
      acc -= STEP_M;
      let i = Math.floor(Math.random() * (FOOTSTEPS.length - (last < 0 ? 0 : 1)));
      if (last >= 0 && i >= last) i++;                               // never the same twice
      last = i;
      samples.play(FOOTSTEPS[i], sides[side], { rate: 1 + (Math.random() * 2 - 1) * RATE_VAR, gain: GAIN });
      side = 1 - side;
    },
  };
}
