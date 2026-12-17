// Sample loader (DESIGN §7): .ogg files from game/audio/sfx/, given as 'foley/bookOpen'.
// HL1 processing once at load: resample to 22.05 kHz (OfflineAudioContext), then quantize to
// BITS bits. A missing or undecodable file warns once and is skipped (play() does nothing).
const DIR = 'audio/sfx/';
export const RATE = 22050, BITS = 10;

async function hl1(buf) {
  const off = new OfflineAudioContext(buf.numberOfChannels, Math.ceil(buf.duration * RATE), RATE);
  const src = new AudioBufferSourceNode(off, { buffer: buf });
  src.connect(off.destination);
  src.start();
  const out = await off.startRendering();
  const q = 2 ** (BITS - 1);
  for (let c = 0; c < out.numberOfChannels; c++) {
    const d = out.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = Math.round(d[i] * q) / q;
  }
  return out;
}

export function makeSamples(ctx) {
  const buffers = new Map(), warned = new Set();

  async function loadOne(name) {
    try {
      const res = await fetch(`${DIR}${name}.ogg`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buffers.set(name, await hl1(await ctx.decodeAudioData(await res.arrayBuffer())));
    } catch (e) {
      if (!warned.has(name)) { warned.add(name); console.warn(`audio: skipped ${name}.ogg (${e.message})`); }
    }
  }

  return {
    load: (names) => Promise.all([...new Set(names)].map(loadOne)),
    // Plays into dest at ctx time `when`; returns the source, or null if not loaded.
    play(name, dest, { rate = 1, gain = 1, when = ctx.currentTime } = {}) {
      const buffer = buffers.get(name);
      if (!buffer) return null;
      const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
      const g = new GainNode(ctx, { gain });
      src.connect(g).connect(dest);
      src.start(when);
      return src;
    },
  };
}
