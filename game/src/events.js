// Event dispatcher: fires each timeline event exactly once when sim time passes it.
// After a jump (debug skip or ?t= seek), everything passed fires in order with { skipped: true }.

export function makeEvents(events) {
  const list = [...events].sort((a, b) => a.t - b.t);
  const subs = [];
  let next = 0;
  return {
    on(fn) { subs.push(fn); },
    update(t, jumped = false) {
      while (next < list.length && list[next].t <= t) {
        const e = list[next++];
        for (const fn of subs) fn(e, { skipped: jumped });
      }
    },
  };
}
