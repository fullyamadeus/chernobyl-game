// Maps real seconds to sim seconds using timeline.schedule.

export function makePlayback(schedule) {
  let acc = 0;
  const segs = schedule.map(s => {
    const seg = { ...s, realStart: acc, rate: (s.to - s.from) / s.real };
    acc += s.real;
    return seg;
  });
  const realEnd = acc;
  let real = 0;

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
    advance(dt) { real = Math.min(realEnd, real + dt); },
    seek(simT) { real = realAt(simT); },
    get real() { return real; },
    get time() { return simAt(real); },
    get segment() { return segmentAt(real); },
    get finished() { return real >= realEnd; },
  };
}
