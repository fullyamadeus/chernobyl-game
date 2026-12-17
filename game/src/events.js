// Event dispatcher: fires each timeline event exactly once when sim time passes it.
// After a jump (debug skip or ?t= seek), everything passed fires in order with { skipped: true }.
// switchTo(events, t) replaces the pending list (early AZ-5 scenario): only events after t fire.

export function makeEvents(events) {
  let list = [...events].sort((a, b) => a.t - b.t);
  const subs = [];
  let next = 0;
  return {
    on(fn) { subs.push(fn); },
    switchTo(events, t) {
      list = events.filter((e) => e.t >= t).sort((a, b) => a.t - b.t);
      next = 0;
    },
    update(t, jumped = false) {
      while (next < list.length && list[next].t <= t) {
        const e = list[next++];
        for (const fn of subs) fn(e, { skipped: jumped });
      }
    },
  };
}
