// Tension 0..3 (DESIGN §12): a base level by sim time plus +1 while a recent warn
// (10 real s) or alarm (20 real s) is active. Capped at 2 until AZ-5 (depth >= 0).
// The 00:45 step is a design choice; the other steps are meta.times.
// decision = true sets base 2 (decision scene). earlyAz5(outcome) after an early press:
// 3 for 10 real s, then safe -> 1, damaged/explosion -> 3.

const SPIKE = { warn: 10, alarm: 20 };

export function makeTension(times) {
  const at0045 = 95 * 60;                       // 00:45 in sim seconds since 23:10
  const BASE = [[0, 0], [times.regulator_fault, 2], [at0045, 1], [times.orm_printout, 2], [times.az5, 3]];
  let spikeUntil = 0, now = 0, early = null;

  return {
    decision: false,
    earlyAz5(outcome) { early = { at: now, outcome }; },
    onEvent(e, { skipped }) {
      if (!skipped && SPIKE[e.level]) spikeUntil = Math.max(spikeUntil, now + SPIKE[e.level]);
    },
    // t: sim time, depth: AZ-5 rod depth (-1 = not pressed), realNow: real seconds.
    level(t, depth, realNow) {
      now = realNow;
      if (early) return realNow - early.at < 10 || early.outcome !== 'safe' ? 3 : 1;
      let base = 0;
      for (const [from, lv] of BASE) if (t >= from) base = lv;
      if (this.decision) base = 2;
      const lv = base + (realNow < spikeUntil ? 1 : 0);
      return Math.min(depth >= 0 ? 3 : 2, lv);
    },
  };
}
