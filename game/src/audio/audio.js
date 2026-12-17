// Audio wiring (DESIGN §7). Nothing is built until start() (the pointer-lock click).
// Hooks: cues.js (game actions), events.on (timeline events), pointer lock (pause suspends
// the context), ui 'ending' (room sound fades with the 2 s fade to black).
// frame(t) every frame: listener, footsteps, printer and explosion triggers.
// update(state, level) at display rate.
import * as THREE from 'three';
import { cues } from '../cues.js';
import { ui } from '../ui.js';
import { onArc, DESKS } from '../layout.js';
import { DOOR } from '../props.js';
import { makeEngine } from './engine.js';
import { makeSamples } from './samples.js';
import { SOUNDS, ALL_SAMPLES } from './sounds.js';
import { SYNTH } from './synth.js';
import { makeAmbience } from './ambience.js';
import { makeEffects } from './effects.js';
import { makeAlarms } from './alarms.js';
import { makeFootsteps } from './footsteps.js';

const SECOND_THUMP_S = 3;        // used when meta.times has no explosion2
const FADE_S = 2, EPS = 0.01;    // main ends at the explosion to float precision

export function makeAudio({ camera, plc, events, data, scenarios, props, tasks }) {
  const { times } = data.meta;
  const engine = makeEngine();
  const at = (spot) => new THREE.Vector3().setFromMatrixPosition(spot.matrix);
  const sib = onArc(DESKS.sib, 2.2);
  const pos = {
    phone: at(props.spots.phone), printer: at(props.spots.printer),
    sib: { x: sib.x, y: 1.0, z: sib.z }, door: { x: DOOR.x, y: 1.1, z: DOOR.z - 0.1 },
  };
  // Second thump: the sim's second explosion if the export ever names one, else a constant.
  const seg = data.schedule.find((s) => times.explosion >= s.from && times.explosion < s.to);
  const secondDelay = times.explosion2 ? (times.explosion2 - times.explosion) * seg.real / (seg.to - seg.from)
    : SECOND_THUMP_S;
  let p = null, prevT = null;
  const tmp = new THREE.Vector3();

  engine.onStart((ctx) => {
    const samples = makeSamples(ctx);
    samples.load(ALL_SAMPLES);
    const ambience = makeAmbience(engine, ctx);
    const effects = makeEffects(engine, ctx, { ...pos, flow0: scenarios.sample('flow', times.test_start) });
    const alarms = makeAlarms(engine, ctx, samples, {
      door: pos.door,
      onPowerDown(t) { ambience.powerDown(t); effects.powerDown(t); },
    });
    const steps = makeFootsteps(ctx, samples, engine.buses.sfx);
    p = { ctx, samples, ambience, effects, alarms, steps };
  });

  // Explosion time: main timeline, or the active scenario's boom_t (null = no explosion).
  function explosionT() {
    const a = scenarios.active;
    if (!a) return times.explosion;
    return a.scenario.boom_t === null ? null : a.scenario.boom_t + a.offset;
  }

  cues.on((name, where) => {
    const s = SOUNDS[name];
    if (!p || !s) return;
    let out = engine.buses.sfx;
    if (where) {
      if (where.getWorldPosition) where.getWorldPosition(tmp); else tmp.copy(where);
      out = engine.panner(tmp);
    }
    const now = p.ctx.currentTime;
    if (s.samples) {
      const name1 = s.samples[Math.floor(Math.random() * s.samples.length)];
      p.samples.play(name1, out, { rate: s.rate || 1, gain: s.gain ?? 1 });
    }
    if (s.synth) SYNTH[s.synth](p.ctx, out, now + 0.01);
  });
  events.on((e, info) => { if (p) p.alarms.onEvent(e, info); });
  plc.addEventListener('lock', () => engine.resume());
  plc.addEventListener('unlock', () => { if (ui.mode !== 'ending') engine.suspend(); });
  ui.onChange((mode) => {
    if (mode !== 'ending' || !p) return;
    const now = p.ctx.currentTime;
    const fade = [engine.buses.sfx, engine.buses.ambience];
    if (explosionT() === null) fade.push(engine.buses.alarms);    // saved: nothing left to hear
    for (const b of fade) {
      b.gain.cancelScheduledValues(now);
      b.gain.setValueAtTime(b.gain.value, now);
      b.gain.linearRampToValueAtTime(0, now + FADE_S);
    }
  });

  return {
    engine,
    start: () => engine.start(),
    frame(t) {
      if (!p) return;
      engine.listen(camera);
      p.steps.update(camera, plc.isLocked && ui.free);
      if (prevT !== null && prevT < times.orm_printout && t >= times.orm_printout
        && t - times.orm_printout < 5 && !scenarios.active) p.effects.printout();
      const ex = explosionT();
      if (ex !== null && prevT !== null && prevT < ex - EPS && t >= ex - EPS && t - ex < 1) p.alarms.explode(secondDelay);
      prevT = t;
    },
    update(state, level) {
      if (!p) return;
      if (ui.mode === 'ending') return;                 // the ending fade owns the bus gains
      p.ambience.update(level);
      p.effects.update(state, tasks.phoneRinging, times.test_start);
      p.alarms.update(level, camera);
    },
  };
}
