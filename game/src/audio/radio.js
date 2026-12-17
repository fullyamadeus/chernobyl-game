// Desk radio (DESIGN §7 "Music"). Songs game/audio/music/radio/radio1.mp3, radio2.mp3, … are
// found by probing upward until the first missing number; none means static only.
// power(): on = static burst, then the current song from its start; off = stop.
// next(): only while on: static burst, then the next song from its start.
// Shuffled order without repeats; a finished song moves on; after the last, reshuffle (the new
// list never starts with the song just played). Positional, small-speaker filter, ducked via
// duck (music.js). powerDown(t): dead at ctx time t. fadeOut(s): for the ending fade.
import { makeTrack, exists, makeDucker } from './music.js';
import { noiseSource } from './synth.js';

const DIR = 'audio/music/radio/', MAX_SONGS = 99;
export const SPEAKER_LOW = 200, SPEAKER_HIGH = 4000, DRIVE = 2.5;    // band-pass Hz, saturation
// Half the level up close (-6 dB), same level from ~4 m on: lower gain, larger refDistance.
const SONG_GAIN = 0.3, STATIC_GAIN = 0.15, STATIC_IDLE = 0.04, STATIC_S = 0.4, REF_DISTANCE = 4;

function saturation(drive) {
  const n = 1024, curve = new Float32Array(n), norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) curve[i] = Math.tanh(drive * (i / (n - 1) * 2 - 1)) / norm;
  return curve;
}

function shuffle(list, avoidFirst) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.length > 1 && a[0] === avoidFirst) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

export function makeRadio(engine, ctx, at, onChange = () => {}) {
  // Speaker chain: band-pass, saturation, volume, duck, power -> panner -> music bus.
  const input = new BiquadFilterNode(ctx, { type: 'highpass', frequency: SPEAKER_LOW });
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: SPEAKER_HIGH });
  const shaper = new WaveShaperNode(ctx, { curve: saturation(DRIVE), oversample: 'none' });
  const duckGain = new GainNode(ctx), power = new GainNode(ctx);
  input.connect(lp).connect(shaper).connect(duckGain).connect(power).connect(engine.panner(at, 'music', { refDistance: REF_DISTANCE }));
  const ducker = makeDucker(ctx, duckGain);

  const songGain = new GainNode(ctx, { gain: SONG_GAIN });
  songGain.connect(input);
  const track = makeTrack(ctx, songGain);
  const staticGain = new GainNode(ctx, { gain: 0 });
  staticGain.connect(input);
  const hiss = noiseSource(ctx, 'white');
  hiss.connect(staticGain);
  hiss.start();

  let songs = [], order = [], pos = 0, on = false, dead = false, pending = null;
  (async () => {
    for (let i = 1; i <= MAX_SONGS && await exists(`${DIR}radio${i}.mp3`); i++) songs.push(`${DIR}radio${i}.mp3`);
    order = shuffle(songs);
  })();

  function burst() {
    const t = ctx.currentTime, g = staticGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(STATIC_GAIN, t);
    g.setValueAtTime(songs.length ? 0 : STATIC_IDLE, t + STATIC_S);
  }

  function playCurrent() {
    clearTimeout(pending);
    track.stop();
    burst();
    if (!songs.length) return;
    pending = setTimeout(() => { if (on) track.play(order[pos]); }, STATIC_S * 1000);
  }

  function advance() {
    pos++;
    if (pos >= order.length) { order = shuffle(songs, order[order.length - 1]); pos = 0; }
  }

  track.onEnded(() => { if (!on) return; advance(); track.play(order[pos]); });

  const api = {
    get on() { return on; },
    get song() { return order[pos] || null; },
    get order() { return order; },
    track,
    ducker,
    power() {
      if (dead) return;
      on = !on;
      if (on) playCurrent();
      else {
        clearTimeout(pending);
        track.stop();
        staticGain.gain.cancelScheduledValues(ctx.currentTime);
        staticGain.gain.setValueAtTime(0, ctx.currentTime);
      }
      onChange(on);
    },
    next() {
      if (!on || dead) return;
      advance();
      playCurrent();
    },
    // The power dies at ctx time t: silent exactly then, the element stops right after.
    powerDown(t) {
      dead = true;
      power.gain.setValueAtTime(0, t);
      setTimeout(() => { clearTimeout(pending); track.stop(); on = false; onChange(false); },
        Math.max(0, (t - ctx.currentTime) * 1000 + 50));
    },
    fadeOut(seconds) {
      const t = ctx.currentTime;
      power.gain.cancelScheduledValues(t);
      power.gain.setValueAtTime(power.gain.value, t);
      power.gain.linearRampToValueAtTime(0, t + seconds);
      setTimeout(() => { dead = true; clearTimeout(pending); track.stop(); }, seconds * 1000 + 50);
    },
  };
  return api;
}
