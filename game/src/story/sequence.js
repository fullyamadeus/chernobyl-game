// Hidden sequence (DESIGN §6): steps done in order. A step done out of turn, or before its
// notBefore, does nothing (no reset, no feedback). Memory only; never touches timeline.json.
// notBefore: sim seconds, or a key of meta.times (the timeline's named events).
// action 'use' = one use of the target; 'useN' = `count` uses while the step is current.

export const STEPS = [
  { id: 'S1', target: 'program-approvals', action: 'use' },      // test program, last page
  { id: 'S2', target: 'eccs', action: 'use' },                    // ECCS panel inspected
  { id: 'S3', target: 'opslog-power', action: 'use', notBefore: 'regulator_fault' },  // 00:28
  { id: 'S4', target: 'ministry', action: 'useN', count: 3 },     // Ministry duty line x3
  { id: 'S5', target: 'az5', action: 'use' },                     // AZ-5 pressed (az5.js)
];

export function makeSequence(times, steps = STEPS) {
  let i = 0, uses = 0;
  const subs = [];
  const notBefore = (s) => (typeof s.notBefore === 'string' ? times[s.notBefore] : s.notBefore ?? 0);
  const index = (id) => steps.findIndex((s) => s.id === id);

  return {
    get current() { return steps[i] ? steps[i].id : null; },
    done: (id) => index(id) < i,
    onStep(fn) { subs.push(fn); },
    // Report a use of `target` at sim time t. Returns true when it completed a step.
    use(target, t) {
      const s = steps[i];
      if (!s || s.target !== target || t < notBefore(s)) return false;
      if (s.action === 'useN' && ++uses < s.count) return false;
      i++; uses = 0;
      for (const f of subs) f(s.id);
      return true;
    },
    skipTo(id) { i = index(id); uses = 0; },     // debug only
  };
}
