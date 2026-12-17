// Song streaming (DESIGN §7 "Music"): an HTMLAudioElement through a MediaElementAudioSourceNode,
// so songs stream instead of being decoded into memory. A missing or broken file warns once
// and is skipped. pauseAll()/resumeAll() follow the game pause: the engine suspends the
// AudioContext, but media elements would keep running. makeDucker(): one duck for the radio
// that phones, lines and (part 3) voices all call.
const warned = new Set();
const tracks = new Set();

export const exists = (url) => fetch(url, { method: 'HEAD' }).then((r) => r.ok, () => false);

// One element, played into `out`. play(url) starts it from the beginning; onEnded(fn).
export function makeTrack(ctx, out) {
  const el = new Audio();
  el.preload = 'auto';
  new MediaElementAudioSourceNode(ctx, { mediaElement: el }).connect(out);
  let ended = null, wasPlaying = false;
  const fail = () => {
    const url = el.getAttribute('src');
    if (url && !warned.has(url)) { warned.add(url); console.warn(`music: skipped ${url}`); }
  };
  el.addEventListener('error', fail);
  el.addEventListener('ended', () => { if (ended) ended(); });

  const track = {
    el,
    onEnded(fn) { ended = fn; },
    play(url) {
      el.src = url;
      el.currentTime = 0;
      el.play().catch(fail);
    },
    stop() { el.pause(); el.removeAttribute('src'); el.load(); },
    get playing() { return !el.paused && !el.ended && !!el.getAttribute('src'); },
    pause() { wasPlaying = track.playing; el.pause(); },
    resume() { if (wasPlaying) el.play().catch(fail); wasPlaying = false; },
  };
  tracks.add(track);
  return track;
}

export const pauseAll = () => { for (const t of tracks) t.pause(); };
export const resumeAll = () => { for (const t of tracks) t.resume(); };

// duck(reason, on) or duckFor(reason, seconds): the gain drops by DUCK_DB while any reason
// is active. update() applies it (call at display rate).
export const DUCK_DB = -10;
export function makeDucker(ctx, gain) {
  const on = new Map();          // reason -> true or ctx time it holds until
  let active = false;
  return {
    duck(reason, value) { if (value) on.set(reason, true); else on.delete(reason); },
    duckFor(reason, seconds) { on.set(reason, ctx.currentTime + seconds); },
    update() {
      const now = ctx.currentTime;
      let any = false;
      for (const [k, v] of on) { if (v === true || v > now) any = true; else on.delete(k); }
      if (any === active) return;
      active = any;
      gain.gain.setTargetAtTime(any ? 10 ** (DUCK_DB / 20) : 1, now, 0.15);
    },
  };
}
