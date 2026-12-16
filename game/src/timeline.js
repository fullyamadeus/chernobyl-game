// Loads data/timeline.json and samples its columnar series.
// Linear interpolation, except P, which is interpolated in log space.

export async function loadTimeline(url = 'data/timeline.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`timeline: HTTP ${res.status}`);
  return res.json();
}

// Returns sample(field, t) for a columnar block like timeline.main.
export function makeSampler(cols) {
  const ts = cols.t;
  const last = ts.length - 1;

  function index(t) {
    if (t <= ts[0]) return 0;
    if (t >= ts[last]) return last - 1;
    let lo = 0, hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ts[mid] <= t) lo = mid; else hi = mid;
    }
    return lo;
  }

  return function sample(field, t) {
    const v = cols[field];
    const i = index(t);
    const f = Math.min(1, Math.max(0, (t - ts[i]) / (ts[i + 1] - ts[i])));
    const a = v[i], b = v[i + 1];
    if (field === 'P') {
      const la = Math.log(Math.max(a, 1e-6)), lb = Math.log(Math.max(b, 1e-6));
      return Math.exp(la + (lb - la) * f);
    }
    return a + (b - a) * f;
  };
}
