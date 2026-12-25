// Audio wiring (DESIGN §7). Nothing is built until the first start(): at page load for the main
// menu, or the pointer-lock click with ?debug. start(fadeIn): s to fade the room tone in, only
// used when that call builds it; later calls just make sure the context runs.
// Hooks: cues.js (game actions, radio controls, voice lines, ending fade/restart), events.on
// (timeline events), pointer lock (pause suspends the context and pauses media elements),
// ui 'ending' (room sound fades with the 2 s fade to black). With debug, K seeks the radio
// song to END_SEEK s before its end, or plays it at 16x if the server can't seek (python's
// http.server doesn't serve byte ranges); V plays the next voice line, through the phone and
// then the intercom chain, in lines.json order.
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
import { makeRadio } from './radio.js';
import { makeTrack, pauseAll, resumeAll } from './music.js';
import { makeVoice } from './voice.js';
import { makeSubtitles } from '../ui/subtitles.js';

const SECOND_THUMP_S = 3;        // used when meta.times has no explosion2
const FADE_S = 2, EPS = 0.01;    // main ends at the explosion to float precision
const END_SONG = (id) => `audio/music/end_${id}.mp3`, END_GAIN = 0.9, END_SEEK = 4;
const END_DELAY = 2;             // s after the fade to black starts
const DIAL_ON = 0xffd890, DIAL_OFF = 0x3a3428;

export function makeAudio({ camera, plc, events, data, scenarios, props, tasks, debug = false }) {
  const { times } = data.meta;
  const engine = makeEngine();
  const at = (spot) => new THREE.Vector3().setFromMatrixPosition(spot.matrix);
  const sib = onArc(DESKS.sib, 2.2);
  const pos = {
    phone: at(props.spots.phone), printer: at(props.spots.printer),
    sib: { x: sib.x, y: 1.0, z: sib.z }, door: { x: DOOR.x, y: 1.1, z: DOOR.z - 0.1 },
    radio: props.radioDial.getWorldPosition(new THREE.Vector3()),
    intercom: at(props.spots.intercom),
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
    const radio = makeRadio(engine, ctx, pos.radio,
      (on) => props.radioDial.material.color.setHex(on ? DIAL_ON : DIAL_OFF));
    const alarms = makeAlarms(engine, ctx, samples, {
      door: pos.door,
      onPowerDown(t) { ambience.powerDown(t); effects.powerDown(t); radio.powerDown(t); },
    });
    const steps = makeFootsteps(ctx, samples, engine.buses.sfx);
    const voice = makeVoice(engine, ctx, {
      intercomAt: pos.intercom,
      subtitles: makeSubtitles(document.getElementById('voicesub')),
    });
    // Ending song: non-positional, no filter; the ringing tone ducks under it while it plays.
    const endGain = new GainNode(ctx, { gain: END_GAIN });
    endGain.connect(engine.buses.music);
    const endSong = makeTrack(ctx, endGain);
    endSong.el.addEventListener('playing', () => alarms.duckRinging(true));
    for (const ev of ['ended', 'error']) endSong.el.addEventListener(ev, () => alarms.duckRinging(false));
    p = { ctx, samples, ambience, effects, alarms, steps, radio, voice, endSong, endGain };
  });

  // Explosion time: main timeline, or the active scenario's boom_t (null = no explosion).
  function explosionT() {
    const a = scenarios.active;
    if (!a) return times.explosion;
    return a.scenario.boom_t === null ? null : a.scenario.boom_t + a.offset;
  }

  // Voice lines, radio controls, ending song.
  cues.on((name, where, info) => {
    if (name === 'voice') {
      if (p) p.voice.playLine(info.id, info.via).then(info.done); else info.done();
      return;
    }
    if (!p) return;
    const now = p.ctx.currentTime;
    if (name === 'radio.power') p.radio.power();
    else if (name === 'radio.next') p.radio.next();
    else if (name === 'ending.fade') {
      p.radio.fadeOut(FADE_S);
      setTimeout(() => p.endSong.play(END_SONG(info.id)), END_DELAY * 1000);
    } else if (name === 'ending.restart') {
      p.endGain.gain.setValueAtTime(p.endGain.gain.value, now);
      p.endGain.gain.linearRampToValueAtTime(0, now + info.seconds);
    }
  });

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
    if (s.synth) SYNTH[s.synth](p.ctx, out, now + 0.01, s.synthGain);
  });
  events.on((e, info) => { if (p) p.alarms.onEvent(e, info); });
  plc.addEventListener('lock', () => { engine.resume(); resumeAll(); });
  plc.addEventListener('unlock', () => { if (ui.mode !== 'ending') { engine.suspend(); pauseAll(); } });
  if (debug) {
    let nextLine = 0;
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || !ui.free || !p) return;
      const ids = p.voice.ids, n = nextLine++ % (ids.length * 2);
      const id = ids[Math.floor(n / 2)], via = n % 2 ? 'intercom' : 'phone';
      console.log(`voice: ${id} (${via})`);
      p.voice.playLine(id, via);
    });
    addEventListener('keydown', (e) => {
      const el = p && p.radio.track.el;
      if (e.code !== 'KeyK' || !ui.free || !el || !el.duration) return;
      const s = el.seekable;
      if (s.length && s.end(s.length - 1) >= el.duration - 0.5) el.currentTime = Math.max(0, el.duration - END_SEEK);
      else el.playbackRate = 16;                  // reset by the next song's load
    });
  }
  ui.onChange((mode) => {
    if (mode !== 'ending' || !p) return;
    const now = p.ctx.currentTime;
    const fade = [engine.buses.sfx, engine.buses.ambience, engine.buses.voice];
    if (explosionT() === null) fade.push(engine.buses.alarms);    // saved: nothing left to hear
    for (const b of fade) {
      b.gain.cancelScheduledValues(now);
      b.gain.setValueAtTime(b.gain.value, now);
      b.gain.linearRampToValueAtTime(0, now + FADE_S);
    }
    setTimeout(() => p.voice.stop(), FADE_S * 1000);   // no subtitles over the ending screens
  });

  return {
    engine,
    get radio() { return p && p.radio; },        // debug
    get voice() { return p && p.voice; },        // debug
    start(fadeIn = 0) {
      const first = !p;
      engine.start();
      if (first && fadeIn) p.ambience.fadeIn(fadeIn);
    },
    frame(t) {
      if (!p) return;
      engine.listen(camera);
      p.steps.update(camera, plc.isLocked && ui.free);
      p.voice.update();
      if (prevT !== null && prevT < times.orm_printout && t >= times.orm_printout
        && t - times.orm_printout < 5 && !scenarios.active) p.effects.printout();
      const ex = explosionT();
      if (ex !== null && prevT !== null && prevT < ex - EPS && t >= ex - EPS && t - ex < 1) {
        p.alarms.explode(secondDelay);
        p.voice.stop();
      }
      prevT = t;
    },
    update(state, level) {
      if (!p) return;
      if (ui.mode === 'ending') return;                 // the ending fade owns the bus gains
      p.ambience.update(level);
      p.effects.update(state, tasks.phoneRinging, times.test_start);
      p.alarms.update(level, camera);
      p.radio.ducker.duck('phone', tasks.phoneRinging);
      p.radio.ducker.duck('voice', p.voice.active);
      p.radio.ducker.update();
    },
  };
}
