// Maps real seconds to sim seconds using timeline.schedule. Stops at tEnd (end of main).
// speed multiplies real time (debug only); skipSegment jumps to the next segment start.
// rate (sim s per real s) overrides the schedule while set (decision scene, early AZ-5);
// null returns to the schedule.

export function makePlayback(schedule, tEnd = Infinity) {
  let acc = 0;
  const segs = schedule.map(s => {
    const seg = { ...s, realStart: acc, rate: (s.to - s.from) / s.real };
    acc += s.real;
    return seg;
  });
  const realEnd = acc;
  let real = 0, speed = 1, rate = null;

  function simAt(r) {
    for (const s of segs) {
      if (r < s.realStart + s.real) return s.from + (Math.max(0, r - s.realStart)) * s.rate;
    }
    return segs[segs.length - 1].to;
  }

  function realAt(t) {
    for (const s of segs) {
      if (t < s.to) return s.realStart + Math.max(0, t - s.from) / s.rate;
    }
    return realEnd;
  }

  function segmentAt(r) {
    return segs.find(s => r < s.realStart + s.real) || segs[segs.length - 1];
  }

  return {
    advance(dt) {
      const t = simAt(real);
      if (t >= tEnd) return;
      if (rate === null) real = Math.min(realEnd, real + dt * speed);
      else real = realAt(Math.min(tEnd, t + dt * speed * rate));
    },
    seek(simT) { real = realAt(simT); },
    skipSegment() {
      const next = segs.find(s => s.realStart > real);
      if (next) real = next.realStart;
    },
    get rate() { return rate; },
    set rate(v) { rate = v; },
    get speed() { return speed; },
    set speed(v) { speed = v; },
    get real() { return real; },
    get time() { return Math.min(tEnd, simAt(real)); },
    get segment() { return segmentAt(real); },
    get finished() { return simAt(real) >= tEnd || real >= realEnd; },
  };
}
