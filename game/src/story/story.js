// Milestone 3 wiring: the hidden sequence (S1–S5), AZ-5 (unlocks at S5, after decision call 2,
// in a safe scenario), the decision scene, the early-AZ-5 scenario switch and the endings. update(simT, realNow, finished) runs every frame from
// main.js; realNow is play time in real seconds (it stops while paused).
import { makeSequence } from './sequence.js';
import { makeEccsPanel } from './eccs.js';
import { makeOpsLog } from './opslog.js';
import { makeMinistryLine } from './ministry.js';
import { makeDecision } from './decision.js';
import { makeDoorSwing } from './door.js';
import { makeEndings } from './endings.js';
import { makeAz5 } from '../az5.js';
import { TEST_PROGRAM } from '../documents.js';
import { clockString } from '../clock.js';

const SLOW = 0.25, SLOW_FOR = 10;        // DESIGN §5 step 4: ¼× for 10 real s after the press

export function makeStory({ scene, interact, props, az5Meshes, data, scenarios, playback,
  events, tension, paperwork }) {
  const { times } = data.meta, clockStart = data.meta.clock_start_seconds_of_day;
  const { hud, docs, tasks } = paperwork;
  const t = () => playback.time;
  let now = 0, press = null;

  const seq = makeSequence(times);
  docs.onShow((d) => { if (d === TEST_PROGRAM.next) seq.use('program-approvals', t()); });
  makeEccsPanel(scene, interact, hud, () => seq.use('eccs', t()));
  makeOpsLog({ interact, docs, spot: props.spots.opslog, sample: scenarios.sample, clockStart,
    getT: t, onCorrect: (at) => seq.use('opslog-power', at) });
  makeMinistryLine({ interact, hud, spot: props.spots.ministry, onPress: () => seq.use('ministry', t()) });

  const decision = makeDecision({ playback, tension });
  seq.onStep((id) => { if (id === 'S4') decision.start(now, t() < scenarios.safeUntil); });
  tasks.hooks.phone = () => decision.pickUp();
  tasks.hooks.ringing = () => decision.ringing;

  const az5 = makeAz5({
    interact, hud, meshes: az5Meshes,
    canUnlock: () => seq.current === 'S5' && decision.done && scenarios.isSafe(t()),   // after call 2
    onPress() {
      const pressT = t();
      seq.use('az5', pressT);
      decision.close();
      const { scenario, events: list } = scenarios.press(pressT);
      events.switchTo(list, pressT);
      tension.earlyAz5(scenario.outcome);
      playback.rate = SLOW;
      press = { real: now };
      endings.trigger('saved', { pressReal: now, pressClock: clockString(clockStart + pressT) });
    },
  });

  const endings = makeEndings({
    el: document.getElementById('ending'),
    door: makeDoorSwing(scene, props.door),
    tasks,
    explosionClock: clockString(clockStart + times.explosion),
  });

  return {
    sequence: seq, decision, endings, az5,
    get ended() { return endings.id !== null; },
    update(simT, realNow, finished) {
      now = realNow;
      az5.update();
      decision.update(realNow);
      if (decision.open && simT >= scenarios.safeUntil) decision.close();
      if (press && playback.rate === SLOW && realNow - press.real >= SLOW_FOR) playback.rate = 1;
      if (!press && simT >= times.az5) az5.historical();
      if (finished && !press) endings.trigger(seq.done('S4') ? 'silence' : 'historical');
      endings.update(realNow);
    },
  };
}
