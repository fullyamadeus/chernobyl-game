// Task logic (DESIGN §11): optional, no fail state, never touches the timeline.
// Status per task: upcoming → active → done | wrong (reading off by > 5 %) | missed.
// Phone tasks go ringing → relay → done: the phone plays the call's voice line, the intercom
// its "БЩУ-4, …" variant (audio/voice/lines.json). The test log is kept for the ending.
// hooks.phone() returning true takes the red phone's E first; hooks.ringing() lights its lamp
// (decision scene, story/decision.js).
import * as THREE from 'three';
import { taskDefs } from './taskdefs.js';
import { TEST_PROGRAM, printoutDoc } from './documents.js';
import { clockString } from './clock.js';
import { mountAt } from './display.js';
import { DESKS } from './layout.js';
import { parseReading, readingOk } from './reading.js';
import { cues } from './cues.js';

export function makeTasks({ times, sample, clockStart, scene, interact, hud, docs, props }) {
  const tasks = taskDefs(times).map((d) => ({ ...d, status: 'upcoming', stage: null }));
  const byId = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const testLog = [];
  let t = 0, carrying = false, printoutTaken = false;
  const hooks = { phone: null, ringing: null };

  const isActive = (task) => task.status === 'active';
  const finish = (task, status = 'done') => { if (isActive(task)) task.status = status; };
  const say = (ru, en, s) => hud.say({ ru, en }, s);

  // 1. Test program on the shift supervisor desk. It stays there so it can be read again.
  interact.addSpot(props.spots.program, TEST_PROGRAM.label, () => {
    finish(byId.program);
    docs.open(TEST_PROGRAM);
  });

  // Phone calls and the intercom.
  const ringing = () => tasks.find((x) => x.kind === 'phone' && isActive(x) && x.stage === 'ringing');
  const relaying = () => tasks.find((x) => x.kind === 'phone' && isActive(x) && x.stage === 'relay');
  interact.addSpot(props.spots.phone, { ru: 'Телефон', en: 'Phone' }, () => {
    cues.emit('phone.pickup', props.phoneLamp);
    if (hooks.phone && hooks.phone()) return;
    const call = ringing();
    if (!call) return say('Гудок.', 'Dial tone.', 2);
    call.stage = 'relay';
    cues.say(call.line, 'phone');
  });
  const intercom = interact.addSpot(props.spots.intercom, { ru: 'Интерком', en: 'Intercom' }, () => {
    cues.emit('button', intercom);
    const call = relaying();
    if (!call) return say('Интерком: в эфире тихо.', 'Intercom: nothing on the line.', 2);
    cues.say(`${call.line}_ic`, 'intercom');      // the caller, patched through to the room
    finish(call);
  });

  // SKALA printout: appears at the printout time, taken to the supervisor desk.
  interact.addSpot(props.spots.printer, { ru: 'Распечатка СКАЛА', en: 'SKALA printout' }, () => {
    props.printout.visible = false;
    printoutTaken = carrying = true;
    const orm = sample('orm', times.orm_printout);
    docs.open(printoutDoc(orm, clockString(clockStart + times.orm_printout)));
  }, () => props.printout.visible);
  interact.addSpot(props.spots.deliver,
    { ru: 'Положить распечатку на стол НСБ', en: 'Leave the printout on the supervisor desk' }, () => {
      carrying = false;
      finish(byId.printout);
      say('Распечатка на столе НСБ.', 'The printout is on the supervisor desk.', 3);
    }, () => carrying);

  // Oscillograph start button on the turbine operator riser.
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10),
    new THREE.MeshLambertMaterial({ color: 0xd8b020 }));
  btn.geometry.rotateX(Math.PI / 2);
  scene.add(mountAt(btn, DESKS.sit, 2.2, 1.1, 1.05, -0.235));
  interact.register(btn, { ru: 'Пуск осциллографа', en: 'Oscillograph start' }, () => {
    cues.emit('button', btn);
    if (isActive(byId.oscillo)) {
      finish(byId.oscillo);
      say('Осциллограф включён.', 'Oscillograph running.', 3);
    } else say('Кнопка щёлкает.', 'The button clicks.', 2);
  });

  function submitReading(text) {
    const task = tasks.find((x) => x.kind === 'reading' && isActive(x));
    const typed = parseReading(text);
    if (!task || typed === null) return false;
    const actual = sample(task.field, t);
    const ok = readingOk(typed, actual);
    testLog.push({ id: task.id, field: task.field, title: task.title, typed, actual, ok,
      clock: clockString(clockStart + t) });
    finish(task, ok ? 'done' : 'wrong');
    return true;
  }

  return {
    tasks,
    testLog,
    hooks,
    get phoneRinging() { return !!(ringing() || (hooks.ringing && hooks.ringing())); },
    get carrying() { return carrying; },
    activeReading: () => tasks.find((x) => x.kind === 'reading' && isActive(x)),
    submitReading,
    update(simT, realNow) {
      t = simT;
      let fresh = null;
      for (const task of tasks) {
        if (task.status === 'upcoming' && t >= task.from) {
          task.status = 'active';
          if (task.kind === 'phone') task.stage = 'ringing';
          fresh = task;
        }
        if (isActive(task)) {
          const end = task.kind === 'phone' && task.stage === 'ringing' ? task.ring : task.to;
          if (t > end) task.status = 'missed';
        }
      }
      if (fresh && isActive(fresh)) {
        hud.say({ ru: `Задание: ${fresh.title.ru} [J]`, en: `Task: ${fresh.title.en} [J]` }, 5);
      }
      if (t >= times.orm_printout && !printoutTaken) props.printout.visible = true;
      const ring = (ringing() || (hooks.ringing && hooks.ringing())) && Math.floor(realNow * 4) % 2 === 0;
      props.phoneLamp.material.color.setHex(ring ? 0xff3020 : 0x3a1010);
    },
  };
}
