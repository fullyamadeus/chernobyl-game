// Alarms bus (DESIGN §7, §12): chime on `warn`, klaxon on `alarm` from the annunciator strip
// (its nearest point to the player), relay clicks on `info` from a random panel. The bus
// follows tension. explode(delay) runs the explosion: first thump and the siren now; after
// `delay` real s the second thump, the power dies (siren winds down, onPowerDown(t) fades
// room sound), the door rattles, then only a RING_HZ tone fading over RING_S.
// Skipped events (after a jump) make no sound. `boom` events have no sound of their own.
// duckRinging(on): the ringing tone drops RING_DUCK_DB under an ending song.
import { onArc } from '../layout.js';
import { SOUNDS } from './sounds.js';
import { SYNTH, thump } from './synth.js';

export const ALARM_GAIN = [0.7, 0.78, 0.87, 1];                // by tension 0..3
const KLAXON_GAP = 0.8, STRIP_Y = 2.92, STRIP_HALF = 11;
const SIREN_HZ = 520, SIREN_SWEEP = 220, SIREN_LFO = 0.3, SIREN_GAIN = 0.22;
const RING_HZ = 3500, RING_GAIN = 0.05, RING_S = 20, RING_DUCK_DB = -12;

export function makeAlarms(engine, ctx, samples, { door, onPowerDown }) {
  const bus = engine.buses.alarms;
  bus.gain.value = ALARM_GAIN[0];
  const strip = engine.panner({ x: 0, y: STRIP_Y, z: -5 }, bus);
  const panel = engine.panner({ x: 0, y: 1.5, z: -5 }, 'sfx');
  const ringOut = new GainNode(ctx);
  ringOut.connect(bus);
  let lastKlaxon = -1, lastLevel = 0, exploded = false;

  function onEvent(e, { skipped }) {
    if (skipped) return;
    const s = SOUNDS[`event.${e.level}`];
    if (!s) return;
    const now = ctx.currentTime;
    if (e.level === 'info') {
      const p = onArc((Math.random() - 0.5) * 2 * STRIP_HALF, 0.3);
      engine.move(panel, { x: p.x, y: 1.4, z: p.z });
      SYNTH[s.synth](ctx, panel, now, s.gain);
      return;
    }
    if (e.level === 'alarm') { if (now - lastKlaxon < KLAXON_GAP) return; lastKlaxon = now; }
    SYNTH[s.synth](ctx, strip, now, s.gain);
  }

  function siren(t, t2) {
    const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 200 });
    o.frequency.setTargetAtTime(SIREN_HZ, t, 0.5);                // wind up
    const lfo = new OscillatorNode(ctx, { frequency: SIREN_LFO });
    const sweep = new GainNode(ctx, { gain: SIREN_SWEEP });
    lfo.connect(sweep).connect(o.frequency);
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setTargetAtTime(SIREN_GAIN, t, 0.4);
    o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1800 })).connect(g).connect(strip);
    // Power dies: the sweep stops, pitch drops, then silence.
    sweep.gain.setTargetAtTime(0, t2, 0.2);
    o.frequency.cancelScheduledValues(t2);
    o.frequency.setTargetAtTime(55, t2, 0.6);
    g.gain.setTargetAtTime(0, t2 + 0.5, 0.5);
    for (const n of [o, lfo]) { n.start(t); n.stop(t2 + 5); }
  }

  function ringing(t) {
    const o = new OscillatorNode(ctx, { frequency: RING_HZ });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(RING_GAIN, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + RING_S);
    o.connect(g).connect(ringOut);
    o.start(t); o.stop(t + RING_S + 0.1);
  }

  function rattle(t) {
    const p = engine.panner(door, bus), names = SOUNDS['door.rattle'].samples;
    [0, 0.11, 0.27, 0.5].forEach((dt, i) => samples.play(names[i % names.length], p,
      { when: t + dt, rate: 0.9 + Math.random() * 0.25, gain: SOUNDS['door.rattle'].gain * (1 - i * 0.2) }));
  }

  return {
    onEvent,
    get exploded() { return exploded; },
    duckRinging(on) { ringOut.gain.setTargetAtTime(on ? 10 ** (RING_DUCK_DB / 20) : 1, ctx.currentTime, 0.3); },
    update(level, camera) {
      if (level !== lastLevel) { bus.gain.setTargetAtTime(ALARM_GAIN[level], ctx.currentTime, 1); lastLevel = level; }
      const p = onArc(Math.max(-STRIP_HALF, Math.min(STRIP_HALF, camera.position.x)), 0.25);
      engine.move(strip, { x: p.x, y: STRIP_Y, z: p.z });
    },
    explode(delay) {
      if (exploded) return;
      exploded = true;
      const t = ctx.currentTime, t2 = t + delay;
      thump(ctx, bus, t, 1);
      siren(t, t2);
      thump(ctx, bus, t2, 1.2);
      rattle(t2 + 0.1);
      onPowerDown(t2);
      ringing(t2 + 1.2);
    },
  };
}
