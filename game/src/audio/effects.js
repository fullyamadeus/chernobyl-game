// Continuous effects on the sfx bus (DESIGN §7): phone ring (bell partials, TREMOLO Hz,
// RING_ON s on / RING_OFF s off, from the phone), SKALA printer clatter (from the printer),
// pump coast-down whine from the test start (pitch = flow / flow at test start, gain by
// pumps_coast, from the SIB desk) and the low rumble after AZ-5 (gain from log10 P).
// Nodes are built once; update() only moves AudioParams.
import { noiseSource } from './synth.js';

const BELL = [[700, 1], [1150, 0.55], [1720, 0.3], [2600, 0.15]], BELL_GAIN = 0.09;
const TREMOLO = 20, RING_ON = 1, RING_OFF = 3, RING_CYCLES = 60;
export const PRINT_S = 6;                                       // printout clatter, real s
const PRINT_HZ = 14, PRINT_GAIN = 0.35;
const WHINE_HZ = 180, WHINE_GAIN = 0.12, PUMPS = 4;
const RUMBLE_MAX = 0.5, RUMBLE_LOG0 = 2, RUMBLE_SPAN = 2.5;      // log10 P 2..4.5 -> 0..1

export function makeEffects(engine, ctx, { phone, printer, sib, flow0 }) {
  const sfx = engine.buses.sfx;

  // Phone: bells always running into a cadence gate.
  const gate = new GainNode(ctx, { gain: 0 });
  const trem = new GainNode(ctx, { gain: 0.5 });
  const lfo = new OscillatorNode(ctx, { frequency: TREMOLO });
  lfo.connect(new GainNode(ctx, { gain: 0.5 })).connect(trem.gain);
  trem.connect(gate).connect(engine.panner(phone));
  const bells = BELL.map(([f, a]) => {
    const o = new OscillatorNode(ctx, { frequency: f });
    o.connect(new GainNode(ctx, { gain: a * BELL_GAIN })).connect(trem);
    return o;
  });
  let ringing = false;

  // Pump whine.
  const whine = new OscillatorNode(ctx, { type: 'sawtooth', frequency: WHINE_HZ });
  const whineGain = new GainNode(ctx, { gain: 0 });
  whine.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1400 })).connect(whineGain)
    .connect(engine.panner(sib));

  // Rumble: low-passed noise plus a 35 Hz sine, non-positional.
  const rumble = new GainNode(ctx, { gain: 0 });
  rumble.connect(sfx);
  const rn = noiseSource(ctx, 'brown');
  rn.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 90 })).connect(rumble);
  const sub = new OscillatorNode(ctx, { frequency: 35 });
  sub.connect(new GainNode(ctx, { gain: 0.6 })).connect(rumble);

  const printerIn = engine.panner(printer);
  for (const s of [lfo, ...bells, whine, rn, sub]) s.start();
  let dead = false;

  function ring(on) {
    if (on === ringing) return;
    ringing = on;
    const now = ctx.currentTime, g = gate.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (!on) { g.setTargetAtTime(0, now, 0.01); return; }
    for (let i = 0; i < RING_CYCLES; i++) {
      const t = now + i * (RING_ON + RING_OFF);
      g.setTargetAtTime(1, t, 0.01);
      g.setTargetAtTime(0, t + RING_ON, 0.02);
    }
  }

  return {
    printout() {
      const t = ctx.currentTime;
      const n = noiseSource(ctx, 'white');
      const env = new GainNode(ctx, { gain: 0 });
      n.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 3200, Q: 0.9 })).connect(env).connect(printerIn);
      for (let k = 0, at = 0; at < PRINT_S; k++, at = k / PRINT_HZ) {
        if (k % 22 > 18) continue;                                // line feed pause
        env.gain.setValueAtTime(PRINT_GAIN * (0.5 + Math.random() * 0.5), t + at);
        env.gain.setTargetAtTime(0, t + at + 0.002, 0.012);
      }
      n.start(t, Math.random()); n.stop(t + PRINT_S + 0.2);
    },
    // state: the display state (t, flow, pumps_coast, P, depth); testStart: sim s.
    update(state, phoneRinging, testStart) {
      if (dead) return;
      ring(phoneRinging);
      const now = ctx.currentTime;
      const on = state.t >= testStart && state.pumps_coast > 0;
      whineGain.gain.setTargetAtTime(on ? WHINE_GAIN * state.pumps_coast / PUMPS : 0, now, 0.2);
      if (on) whine.frequency.setTargetAtTime(WHINE_HZ * state.flow / flow0, now, 0.2);
      const r = state.depth >= 0 ? (Math.log10(Math.max(state.P, 1)) - RUMBLE_LOG0) / RUMBLE_SPAN : 0;
      rumble.gain.setTargetAtTime(RUMBLE_MAX * Math.min(1, Math.max(0, r)), now, 0.15);
    },
    powerDown(t) {
      dead = true;
      ring(false);
      for (const g of [whineGain.gain, rumble.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.12); }
    },
  };
}
