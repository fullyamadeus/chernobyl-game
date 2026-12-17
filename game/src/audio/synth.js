// Generated sounds, no files (DESIGN §7). One-shots build their few nodes when played and
// let them end; noise buffers are made once per context and reused. No ScriptProcessor,
// nothing allocated per frame. Each one-shot: fn(ctx, out, t, gain).

const NOISE_S = 4;
const cache = new WeakMap();

// { white, brown } looping noise buffers, generated once.
export function noise(ctx) {
  let n = cache.get(ctx);
  if (n) return n;
  const len = ctx.sampleRate * NOISE_S;
  const white = new AudioBuffer({ length: len, sampleRate: ctx.sampleRate });
  const brown = new AudioBuffer({ length: len, sampleRate: ctx.sampleRate });
  const w = white.getChannelData(0), b = brown.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    w[i] = Math.random() * 2 - 1;
    last = (last + 0.02 * w[i]) / 1.02;
    b[i] = last * 3.5;
  }
  n = { white, brown };
  cache.set(ctx, n);
  return n;
}

export const noiseSource = (ctx, kind = 'white', loop = true) =>
  new AudioBufferSourceNode(ctx, { buffer: noise(ctx)[kind], loop });

// Envelope gain node: 0 until t, then each [dt, level] is struck and decays with tc.
function strikes(ctx, t, hits, tc) {
  const g = new GainNode(ctx, { gain: 0 });
  for (const [dt, level] of hits) {
    g.gain.setValueAtTime(level, t + dt);
    g.gain.setTargetAtTime(0, t + dt + 0.002, tc);
  }
  return g;
}

// Relay behind the panel: two contact clicks 18 ms apart.
export function relay(ctx, out, t, gain = 0.6) {
  const src = noiseSource(ctx, 'white', false);
  const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2200, Q: 1.5 });
  src.connect(bp).connect(strikes(ctx, t, [[0, gain], [0.018, gain * 0.55]], 0.004)).connect(out);
  src.start(t, Math.random() * (NOISE_S - 0.2));
  src.stop(t + 0.1);
}

// Soft panel beep.
export function beep(ctx, out, t, gain = 0.08, freq = 1200) {
  const o = new OscillatorNode(ctx, { frequency: freq });
  o.connect(strikes(ctx, t, [[0, gain]], 0.05)).connect(out);
  o.start(t); o.stop(t + 0.4);
}

// Annunciator chime (warn): two bell tones, high then low.
export function chime(ctx, out, t, gain = 0.35) {
  for (const [dt, f] of [[0, 784], [0.38, 622]]) {
    for (const [mul, a] of [[1, 1], [2, 0.3], [3, 0.12]]) {
      const o = new OscillatorNode(ctx, { frequency: f * mul });
      o.connect(strikes(ctx, t + dt, [[0, gain * a]], 0.35 / mul)).connect(out);
      o.start(t + dt); o.stop(t + dt + 2.5);
    }
  }
}

// Klaxon (alarm): low pulsed square, two detuned voices, three pulses.
export function klaxon(ctx, out, t, gain = 0.25) {
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1200 });
  const g = new GainNode(ctx, { gain: 0 });
  for (let i = 0; i < 3; i++) {
    const on = t + i * 0.45;
    g.gain.setTargetAtTime(gain, on, 0.01);
    g.gain.setTargetAtTime(0, on + 0.3, 0.015);
  }
  lp.connect(g).connect(out);
  for (const f of [150, 156]) {
    const o = new OscillatorNode(ctx, { type: 'square', frequency: f });
    o.connect(lp); o.start(t); o.stop(t + 1.5);
  }
}

// Explosion thump: falling low sine plus a low-passed noise burst.
export function thump(ctx, out, t, gain = 1) {
  const o = new OscillatorNode(ctx, { frequency: 75 });
  o.frequency.setValueAtTime(75, t);
  o.frequency.exponentialRampToValueAtTime(24, t + 0.9);
  o.connect(strikes(ctx, t, [[0, gain]], 0.6)).connect(out);
  o.start(t); o.stop(t + 4);
  const n = noiseSource(ctx, 'brown', false);
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700 });
  n.connect(lp).connect(strikes(ctx, t, [[0, gain * 0.9]], 0.4)).connect(out);
  n.start(t, Math.random() * (NOISE_S - 3)); n.stop(t + 3);
}

export const SYNTH = { relay, beep, chime, klaxon, thump };
