// Early AZ-5 scenarios (DESIGN §5 steps 3–4, §6 outcome windows). at(t): the scenario with
// the latest az5 ≤ t. safeUntil: from this sim time on no safe scenario can be chosen.
// source.sample(field, t) reads `main` until press(), then the chosen scenario, its clock
// offset by (press time − az5); fields the scenario lacks hold their main value at the press.
import { makeSampler } from '../timeline.js';

export function makeScenarios(scenarios, mainSample) {
  const list = [...scenarios].sort((a, b) => a.az5 - b.az5);
  const at = (t) => {
    let found = null;
    for (const s of list) { if (s.az5 <= t) found = s; else break; }
    return found;
  };
  const lastSafe = list.findLastIndex((s) => s.outcome === 'safe');
  const safeUntil = list[lastSafe + 1] ? list[lastSafe + 1].az5 : Infinity;

  let active = null;
  return {
    at,
    isSafe: (t) => t < safeUntil && at(t)?.outcome === 'safe',
    safeUntil,
    get active() { return active; },
    // Switch to the scenario for press time t. Returns { scenario, offset, events }.
    press(t) {
      const scenario = at(t), offset = t - scenario.az5;
      const fields = new Set(Object.keys(scenario.data).filter((f) => f !== 't'));
      active = { scenario, offset, pressT: t, fields, sample: makeSampler(scenario.data) };
      const events = scenario.events.map((e) => ({ ...e, t: e.t + offset }));
      return { scenario, offset, events };
    },
    sample(field, t) {
      if (!active || t < active.pressT) return mainSample(field, t);
      if (active.fields.has(field)) return active.sample(field, t - active.offset);
      return mainSample(field, active.pressT);
    },
  };
}
