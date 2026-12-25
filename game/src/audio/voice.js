// Phone and intercom voices (DESIGN §7 "Voices") on the voice bus. Text and ids come from
// audio/voice/lines.json; each line with a `tts` has audio/voice/<id>.wav (Piper, made by
// tools/gen_voices.py, or a real recording). A line without a wav (the player's own words, or
// a missing file) is silent: its subtitles show for a time from its length. {surname} etc. in
// the text are the player's name (story/player.js).
// playLine(id, 'phone' | 'intercom') queues the line and returns a promise that resolves when
// it ends. Lines never overlap. A line queued within GAP_S of the previous one on the same
// chain keeps the line open (no hang-up and pickup between them).
// Two chains:
// - phone (handset, not positional): 8 kHz / 8-bit degradation (applied to the clip once, at
//   load), band 300–3400 Hz, carbon-mic peak, soft clip, slow gain wobble, line hiss + 50 Hz
//   hum while open, rare crackles, pickup and hang-up clicks.
// - intercom (ceiling speaker, positional): band 400–4000 Hz, metallic resonance, hard clip,
//   short room reverb, open/close clicks with a burst of hiss.
// Everything runs on the audio clock, so lines and subtitles pause with the game (the engine
// suspends the context). stop() cuts everything (the explosion); later lines resolve at once.
// `active` is true while a line is open or queued (the radio ducks).
import { noiseSource } from './synth.js';
import { fillName } from '../story/player.js';

const DIR = 'audio/voice/';
const PHONE = {
  GAIN: 0.9, HIGHPASS: 300, LOWPASS: 3400, PEAK_HZ: 1800, PEAK_DB: 4, PEAK_Q: 1.2,
  DRIVE: 2.2,                     // soft clip (tanh)
  RATE: 8000, BITS: 8,            // sample-and-hold rate, quantization
  HISS: 0.010, HUM: 0.006,        // bed while the line is open
  WOBBLE_DB: 1.5, WOBBLE_S: 0.4,  // slow random gain wobble: ± dB, step
  CRACKLE_EVERY: 6, CRACKLE: 0.35, // mean s between crackles, level
  CLICK: 0.5, OPEN_S: 0.35,       // pickup click level, s from pickup to voice
};
const INTERCOM = {
  GAIN: 1.6, HIGHPASS: 400, LOWPASS: 4000, RES_HZ: 1000, RES_DB: 9, RES_Q: 8,
  DRIVE: 3,                       // hard clip: gain into a clamp
  REVERB_S: 0.45, WET: 0.3,       // synthesized room reverb
  HISS: 0.25, HISS_S: 0.25,       // burst at open/close: level, decay s
  CLICK: 0.6, OPEN_S: 0.3,
  HEIGHT: 3.8, REF_DISTANCE: 3,   // ceiling speaker above the supervisor desk
};
const GAP_S = 0.4;                // pause between lines on an open line
const CHARS_PER_S = 14, MIN_SILENT_S = 2;

const db = (x) => 10 ** (x / 20);

function curve(f, n = 2048) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = f(i / (n - 1) * 2 - 1);
  return c;
}

// Sample-and-hold to PHONE.RATE and quantize to PHONE.BITS, on a copy.
function degrade(buf) {
  const out = new AudioBuffer({ length: buf.length, sampleRate: buf.sampleRate, numberOfChannels: 1 });
  const a = buf.getChannelData(0), b = out.getChannelData(0);
  const step = buf.sampleRate / PHONE.RATE, q = 2 ** (PHONE.BITS - 1);
  let next = 0, held = 0;
  for (let i = 0; i < a.length; i++) {
    if (i >= next) { held = Math.round(a[i] * q) / q; next += step; }
    b[i] = held;
  }
  return out;
}

// One click: a few ms of noise and a low knock.
function clickBuffer(ctx) {
  const n = Math.floor(ctx.sampleRate * 0.04), buf = new AudioBuffer({ length: n, sampleRate: ctx.sampleRate });
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const t = i / ctx.sampleRate;
    d[i] = (Math.random() * 2 - 1) * Math.exp(-t / 0.002) + 0.6 * Math.sin(2 * Math.PI * 160 * t) * Math.exp(-t / 0.008);
  }
  return buf;
}

// Sparse pops for the crackles.
function crackleBuffer(ctx) {
  const n = Math.floor(ctx.sampleRate * 0.2), buf = new AudioBuffer({ length: n, sampleRate: ctx.sampleRate });
  const d = buf.getChannelData(0);
  let env = 0;
  for (let i = 0; i < n; i++) {
    if (Math.random() < 0.003) env = Math.random();
    env *= 0.97;
    d[i] = env * (Math.random() * 2 - 1);
  }
  return buf;
}

function reverbBuffer(ctx) {
  const n = Math.floor(ctx.sampleRate * INTERCOM.REVERB_S), buf = new AudioBuffer({ length: n, sampleRate: ctx.sampleRate });
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 6);
  return buf;
}

// intercomAt: the intercom unit on the supervisor desk; the speaker hangs above it.
export function makeVoice(engine, ctx, { intercomAt, subtitles }) {
  const bus = engine.buses.voice;
  const click = clickBuffer(ctx), crackle = crackleBuffer(ctx);
  const play = (buffer, out, t, gain, offset = 0, dur) => {
    const g = new GainNode(ctx, { gain });
    const s = new AudioBufferSourceNode(ctx, { buffer });
    s.connect(g).connect(out);
    s.start(t, offset, dur);
  };
  // Pause-safe timer on the audio clock.
  const after = (seconds, fn) => {
    const c = new ConstantSourceNode(ctx, { offset: 0 });
    c.connect(bus);
    c.onended = () => { c.disconnect(); fn(); };
    c.start();
    c.stop(ctx.currentTime + Math.max(0, seconds));
  };

  function phoneChain() {
    const P = PHONE;
    const input = new BiquadFilterNode(ctx, { type: 'highpass', frequency: P.HIGHPASS });
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: P.LOWPASS });
    const peak = new BiquadFilterNode(ctx, { type: 'peaking', frequency: P.PEAK_HZ, gain: P.PEAK_DB, Q: P.PEAK_Q });
    const norm = Math.tanh(P.DRIVE);
    const clip = new WaveShaperNode(ctx, { curve: curve((x) => Math.tanh(P.DRIVE * x) / norm) });
    const wobble = new GainNode(ctx);
    const out = new GainNode(ctx, { gain: P.GAIN });
    input.connect(lp).connect(peak).connect(clip).connect(wobble).connect(out).connect(bus);
    // Bed: hiss and hum, silent until the line opens.
    const bed = new GainNode(ctx, { gain: 0 });
    const hiss = noiseSource(ctx, 'white');
    const hissBand = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2500, Q: 0.6 });
    hiss.connect(hissBand).connect(new GainNode(ctx, { gain: P.HISS })).connect(bed);
    for (const [f, g] of [[50, P.HUM], [150, P.HUM * 0.4]]) {
      const o = new OscillatorNode(ctx, { frequency: f });
      o.connect(new GainNode(ctx, { gain: g })).connect(bed);
      o.start();
    }
    hiss.start();
    bed.connect(out);
    return {
      input, openS: P.OPEN_S, degrade: true,
      open(t) { play(click, out, t, P.CLICK); bed.gain.setTargetAtTime(1, t + 0.05, 0.03); },
      close(t) {
        play(click, out, t, P.CLICK * 0.8);
        play(click, out, t + 0.07, P.CLICK * 0.5);
        bed.gain.setTargetAtTime(0, t, 0.01);
      },
      during(t0, dur) {
        for (let t = t0; t < t0 + dur; t += P.WOBBLE_S) {
          wobble.gain.setTargetAtTime(db((Math.random() * 2 - 1) * P.WOBBLE_DB), t, P.WOBBLE_S / 2);
        }
        for (let t = t0 - Math.log(Math.random()) * P.CRACKLE_EVERY; t < t0 + dur; t -= Math.log(Math.random()) * P.CRACKLE_EVERY) {
          play(crackle, out, t, P.CRACKLE * (0.5 + Math.random() * 0.5), Math.random() * 0.12, 0.03 + Math.random() * 0.05);
        }
      },
      cut(t) { bed.gain.cancelScheduledValues(t); bed.gain.setValueAtTime(0, t); },
    };
  }

  function intercomChain() {
    const I = INTERCOM;
    const input = new BiquadFilterNode(ctx, { type: 'highpass', frequency: I.HIGHPASS });
    const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: I.LOWPASS });
    const res = new BiquadFilterNode(ctx, { type: 'peaking', frequency: I.RES_HZ, gain: I.RES_DB, Q: I.RES_Q });
    const clip = new WaveShaperNode(ctx, { curve: curve((x) => Math.max(-1, Math.min(1, I.DRIVE * x))) });
    const out = new GainNode(ctx, { gain: I.GAIN });
    const speaker = engine.panner({ x: intercomAt.x, y: I.HEIGHT, z: intercomAt.z }, bus, { refDistance: I.REF_DISTANCE });
    input.connect(lp).connect(res).connect(clip).connect(out);
    out.connect(speaker);
    out.connect(new ConvolverNode(ctx, { buffer: reverbBuffer(ctx) }))
      .connect(new GainNode(ctx, { gain: I.WET })).connect(speaker);
    const burst = new GainNode(ctx, { gain: 0 });
    const hiss = noiseSource(ctx, 'white');
    hiss.connect(burst).connect(input);
    hiss.start();
    const edge = (t) => {
      play(click, out, t, I.CLICK);
      burst.gain.setValueAtTime(I.HISS, t);
      burst.gain.setTargetAtTime(0, t + 0.02, I.HISS_S / 3);
    };
    return {
      input, openS: I.OPEN_S, degrade: false,
      open: edge, close: edge, during() {},
      cut(t) { burst.gain.cancelScheduledValues(t); burst.gain.setValueAtTime(0, t); },
    };
  }

  const chains = { phone: phoneChain(), intercom: intercomChain() };
  const lines = new Map(), clips = new Map();
  const ready = fetch(`${DIR}lines.json`).then((r) => r.json()).then((list) => {
    for (const l of list) {
      lines.set(l.id, { ...l, ru: fillName(l.ru, 'ru'), en: fillName(l.en, 'en') });
      if (l.tts) clips.set(l.id, load(l.id));
    }
  }).catch((e) => console.warn(`voice: ${DIR}lines.json: ${e.message}`));

  async function load(id) {
    try {
      const r = await fetch(`${DIR}${id}.wav`);
      if (!r.ok) throw new Error(r.status);
      const raw = await ctx.decodeAudioData(await r.arrayBuffer());
      return { raw, phone: degrade(raw) };
    } catch (e) {
      console.warn(`voice: no audio for ${id} (${e.message}), subtitles only`);
      return null;
    }
  }

  const queue = [];
  let current = null, open = null, gapWait = false, dead = false;

  async function next() {
    if (current || dead) return;
    const item = queue.shift();
    if (!item) { if (open) { open.close(ctx.currentTime); open = null; } return; }
    current = item;
    await ready;
    const line = lines.get(item.id), clip = await (clips.get(item.id) || null);
    if (dead || current !== item) return;
    if (!line) { console.warn(`voice: unknown line ${item.id}`); return finish(item, false); }
    const chain = chains[item.via] || chains.phone;
    let t = ctx.currentTime + 0.02;
    if (open && open !== chain) { open.close(t); open = null; t += 0.3; }
    if (!open) { chain.open(t); open = chain; t += chain.openS; }
    const dur = clip ? clip.raw.duration : Math.max(MIN_SILENT_S, line.ru.length / CHARS_PER_S);
    subtitles.play(line, t, dur);
    chain.during(t, dur);
    if (clip) {
      const src = new AudioBufferSourceNode(ctx, { buffer: chain.degrade ? clip.phone : clip.raw });
      src.connect(chain.input);
      src.onended = () => finish(item, true);
      src.start(t);
      item.src = src;
    } else after(t + dur - ctx.currentTime, () => finish(item, true));
  }

  function finish(item, gap) {
    if (current !== item) return;
    current = null;
    item.resolve();
    if (!gap) return next();
    gapWait = true;
    after(GAP_S, () => { gapWait = false; next(); });   // a follow-up queued meanwhile stays on the open line
  }

  return {
    get active() { return !!(current || open || queue.length); },
    get ids() { return [...lines.keys()]; },
    ready,
    playLine(id, via = 'phone') {
      return new Promise((resolve) => {
        if (dead) return resolve();
        queue.push({ id, via, resolve });
        if (!gapWait) next();
      });
    },
    update() { subtitles.update(ctx.currentTime); },
    // Cut everything now; later lines resolve at once.
    stop() {
      dead = true;
      const t = ctx.currentTime;
      if (current && current.src) current.src.stop();
      for (const item of [current, ...queue.splice(0)]) if (item) item.resolve();
      current = null; open = null;
      for (const c of Object.values(chains)) c.cut(t);
      subtitles.clear();
    },
  };
}
