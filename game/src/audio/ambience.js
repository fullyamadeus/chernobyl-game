// Room tone (DESIGN §7): 50 Hz mains hum with quiet 100/150 Hz harmonics, a very quiet
// fluorescent buzz, ventilation (brown noise low-passed at 400 Hz), and soft panel beeps from
// random panel positions every BEEP_MIN–BEEP_MAX real s, more often with tension. The
// ambience bus follows tension (§12). fadeIn(s) raises the room tone from silence (main menu;
// no beeps there, as update() only runs in the game). powerDown(t) fades it all out within ~0.5 s.
import { onArc } from '../layout.js';
import { noiseSource, beep } from './synth.js';

export const AMBIENCE_GAIN = [0.55, 0.6, 0.66, 0.72];        // by tension 0..3, subtle steps
const HUM = [[50, 0.05], [100, 0.016], [150, 0.008]];
const BUZZ = 0.005, VENT = 0.16, VENT_HZ = 400;
const BEEP_MIN = 5, BEEP_MAX = 20, BEEP_PER_LEVEL = 0.5;       // interval / (1 + 0.5 * level)

export function makeAmbience(engine, ctx) {
  const bus = engine.buses.ambience;
  bus.gain.value = AMBIENCE_GAIN[0];
  const room = new GainNode(ctx);
  room.connect(bus);
  const sources = [];
  for (const [f, g] of HUM) {
    const o = new OscillatorNode(ctx, { frequency: f });
    o.connect(new GainNode(ctx, { gain: g })).connect(room);
    sources.push(o);
  }
  const buzz = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 100 });
  buzz.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 900 }))
    .connect(new GainNode(ctx, { gain: BUZZ })).connect(room);
  const vent = noiseSource(ctx, 'brown');
  vent.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: VENT_HZ }))
    .connect(new GainNode(ctx, { gain: VENT })).connect(room);
  sources.push(buzz, vent);
  for (const s of sources) s.start();

  const beeps = engine.panner({ x: 0, y: 1.5, z: -5 }, bus);
  const interval = (level) => (BEEP_MIN + Math.random() * (BEEP_MAX - BEEP_MIN)) / (1 + BEEP_PER_LEVEL * level);
  let nextBeep = ctx.currentTime + interval(0), lastLevel = 0, dead = false;

  return {
    // Called at display rate (10 Hz) with the tension level.
    update(level) {
      if (dead) return;
      const now = ctx.currentTime;
      if (level !== lastLevel) { bus.gain.setTargetAtTime(AMBIENCE_GAIN[level], now, 1.5); lastLevel = level; }
      if (now > nextBeep + 1) nextBeep = now + interval(level);    // was in the menu
      if (now >= nextBeep) {
        const p = onArc((Math.random() - 0.5) * 22, 0.3);
        engine.move(beeps, { x: p.x, y: 0.9 + Math.random() * 1.5, z: p.z });
        beep(ctx, beeps, now, 0.05 + Math.random() * 0.04, [880, 1200, 1500][Math.floor(Math.random() * 3)]);
        nextBeep = now + interval(level);
      }
    },
    fadeIn(seconds) {
      const now = ctx.currentTime;
      room.gain.setValueAtTime(0, now);
      room.gain.linearRampToValueAtTime(1, now + seconds);
    },
    powerDown(t) {
      dead = true;
      room.gain.setTargetAtTime(0, t, 0.12);
      for (const s of sources) s.stop(t + 1.5);
    },
  };
}
