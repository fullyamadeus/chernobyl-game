// Entry: renderer, scene, data loading, main menu, main loop.
// URL params: ?t=<sim seconds> start time; ?debug=1 skips the menu (click to start), shows sim
// time/segment and enables debug keys (N next segment, ] speed x10, [ speed x1). ?debug=seq
// also jumps to 00:27 with hidden-sequence steps S1–S2 done.
import * as THREE from 'three';
import { loadTimeline, makeSampler } from './timeline.js';
import { makePlayback } from './playback.js';
import { buildRoom } from './room.js';
import { buildSiurDesk } from './desk.js';
import { buildProps } from './props.js';
import { makeClock, clockString } from './clock.js';
import { makeControls } from './controls.js';
import { onArc, DESKS } from './layout.js';
import { mountAt } from './display.js';
import { makeEvents } from './events.js';
import { makeDebugKeys } from './debugkeys.js';
import { makeRodPanel } from './rodpanel.js';
import { makeSibPanel } from './sibpanel.js';
import { makeSitPanel } from './sitpanel.js';
import { makeSkala } from './skala.js';
import { makeAnnunciators } from './annunciators.js';
import { makeEventLog } from './eventlog.js';
import { makeInteract } from './interact.js';
import { makeTension } from './tension.js';
import { makePaperwork } from './paperwork.js';
import { makeScenarios } from './story/scenarios.js';
import { makeStory } from './story/story.js';
import { ui } from './ui.js';
import { makeAudio } from './audio/audio.js';
import { cues } from './cues.js';
import { makeMenu } from './ui/menu.js';
import { makeLock } from './lock.js';

const params = new URLSearchParams(location.search);
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const debugEl = document.getElementById('debug');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 60);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const colliders = buildRoom(scene);
const { meter, readout, chart, az5 } = buildSiurDesk(scene, colliders);
const props = buildProps(scene, colliders);
const clock = makeClock();
const cp = onArc(-1, 0.27);
clock.mesh.position.set(cp.x, 3.4, cp.z);
clock.mesh.rotation.y = cp.rotY;
scene.add(clock.mesh);
const controls = makeControls(camera, renderer.domElement, colliders);
const interact = makeInteract(camera, scene, document.getElementById('hint'));

const rods = makeRodPanel();
scene.add(mountAt(rods.mesh, DESKS.siur - 2.3, 0.26, 0, 1.75, 0));
const sib = makeSibPanel();
scene.add(mountAt(sib.mesh, DESKS.sib, 2.2, -0.4, 1.05, -0.249));
const skala = makeSkala(scene);
const annunciators = makeAnnunciators(scene);

// Lamp test button on the SIB riser.
const lampBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10),
  new THREE.MeshLambertMaterial({ color: 0xe8e4d0 }));
lampBtn.geometry.rotateX(Math.PI / 2);
scene.add(mountAt(lampBtn, DESKS.sib, 2.2, 0.75, 1.05, -0.235));
interact.register(lampBtn, { ru: 'Опробование ламп', en: 'Lamp test' }, () => {
  cues.emit('button', lampBtn);
  annunciators.lampTest();
});

// Red light from the annunciators at tension 2+ (always in the scene, so no shader recompiles).
const redLight = new THREE.PointLight(0xff2010, 0, 10, 1.5);
redLight.position.set(-3, 2.9, -3.6);
scene.add(redLight);

const data = await loadTimeline().catch((e) => {
  overlayText.textContent = `Could not load data/timeline.json\n${e.message}`;
  throw e;
});
const mainSample = makeSampler(data.main);
const scenarios = makeScenarios(data.scenarios, mainSample);
const sample = scenarios.sample;     // main, or the early-AZ-5 scenario after the player's press
if (!data.main.pumps) {
  overlayText.textContent = 'timeline.json has no pump counts: run python sim/export_timeline.py';
  throw new Error('timeline.json is out of date');
}
const tEnd = data.main.t[data.main.t.length - 1];
const playback = makePlayback(data.schedule, tEnd);
const clockStart = data.meta.clock_start_seconds_of_day;
const sit = makeSitPanel(data.meta.times.test_start);
scene.add(mountAt(sit.mesh, DESKS.sit, 2.2, 0, 1.05, -0.249));

const events = makeEvents(data.events);
const log = makeEventLog(document.getElementById('log'), clockStart);
events.on((e) => log.add(e));
events.on((e, info) => annunciators.onEvent(e, info));
const tension = makeTension(data.meta.times);
events.on((e, info) => tension.onEvent(e, info));
const paperwork = makePaperwork({
  scene, interact, props, skalaScreen: skala.mesh, times: data.meta.times, sample, clockStart,
  getT: () => playback.time,
});
const story = makeStory({ scene, interact, props, az5Meshes: az5, data, scenarios, playback,
  events, tension, paperwork });
const audio = makeAudio({ camera, plc: controls.plc, events, data, scenarios, props, tasks: paperwork.tasks,
  debug: params.has('debug') });
// Desk radio on the SIB desk: two controls; the radio itself lives in audio/radio.js.
const RADIO = { ru: 'Радиоприёмник', en: 'Radio' };
interact.addSpot(props.spots['radio-power'], { ru: `${RADIO.ru} · Вкл/Выкл`, en: `${RADIO.en} · On/Off` },
  () => cues.emit('radio.power', props.radioDial));
interact.addSpot(props.spots['radio-next'], { ru: `${RADIO.ru} · Дальше`, en: `${RADIO.en} · Next` },
  () => cues.emit('radio.next', props.radioDial));
let jumped = false;
if (params.has('t')) { playback.seek(parseFloat(params.get('t')) || 0); jumped = true; }
if (params.get('debug') === 'seq') {
  playback.seek(77 * 60);            // 00:27
  story.sequence.skipTo('S3');
  jumped = true;
}
if (params.has('debug')) {
  makeDebugKeys(playback, () => { jumped = true; });
  window.dbg = { scene, renderer, camera, playback, paperwork, story, controls, sample, az5, audio };   // for automated checks
}

const START_TEXT = 'ЧАЭС · Блок 4 · БЩУ-4\n\nClick to start\n\nWASD move · Shift walk faster · Mouse look · Esc pause\n' +
  'E use · J job sheet · Tab event log · L RU/EN';
// Every mode starts here (DESIGN §16). State is as built at page load; the menu is only ever
// reached by a page load (toMenu in ui/menu.js), so nothing carries over between runs.
const MODES = {
  night: () => { audio.start(); lock.request(); },
};
const ROOM_FADE_S = 1.5, AUTOPLAY_WAIT_MS = 400;
let running = false;                 // false until a mode has the pointer: only the menu is shown
function startMode(id) { if (MODES[id]) MODES[id](); }

// No lock: back to silence, but the main menu keeps its room tone.
const lock = makeLock(controls.plc, () => { if (running) audio.engine.suspend(); });
const menu = makeMenu(document.getElementById('menu'),
  { onWake: () => audio.start(), onStart: startMode, onResume: () => lock.request() });
controls.plc.addEventListener('lock', () => {
  running = true;
  overlay.classList.add('hidden');
  menu.close();
});
controls.plc.addEventListener('unlock', () => {
  if (ui.mode === 'ending') return;
  paperwork.journal.close();
  menu.open('pause');
});
if (params.has('debug')) {
  running = true;
  overlayText.textContent = START_TEXT;
  overlay.addEventListener('click', () => startMode('night'));
} else {
  // The start screen is only needed while the browser blocks sound (not after toMenu()).
  audio.start(ROOM_FADE_S);
  audio.engine.running(AUTOPLAY_WAIT_MS).then((ok) => {
    overlay.classList.add('hidden');
    menu.open(ok ? 'main' : 'start');
  });
}

// Behind the main menu: the room from one fixed camera, rendered once (again after a resize).
const menuCamera = new THREE.PerspectiveCamera(60, camera.aspect, 0.05, 60);
menuCamera.position.set(4.5, 2.1, 4.2);
menuCamera.lookAt(-3.5, 1.3, -4);
let menuDirty = true;
addEventListener('resize', () => { menuDirty = true; });
function renderMenuRoom(now) {
  if (!menuDirty) return;
  menuDirty = false;
  menuCamera.aspect = camera.aspect;
  menuCamera.updateProjectionMatrix();
  updateDisplays(now);
  renderer.render(scene, menuCamera);
}

const FIELDS = ['P', 'setp', 'rho', 'period', 'orm', 'depth', 'xe', 'void', 'tfmax',
  'spec_fast', 'spec_epi', 'spec_th', 'flow', 'patm', 'pumps', 'pumps_coast'];
const displays = [meter, readout, chart, clock, rods, sib, sit, skala];

function updateDisplays(now) {
  const t = playback.time;
  const state = { t, seconds: clockStart + t };
  for (const f of FIELDS) state[f] = sample(f, t);
  for (const d of displays) d.update(state);
  const level = tension.level(t, state.depth, now / 1000);
  const red = annunciators.update(now / 1000, level);
  redLight.intensity = level >= 2 ? Math.min(red, 3) * 1.5 : 0;
  if (running) audio.update(state, level);      // the menu has the room tone only
  if (params.has('debug')) {
    debugEl.textContent = `t=${t.toFixed(2)}  ${clockString(clockStart + t)}  ` +
      `${playback.segment.label}  x${playback.speed}  P=${state.P.toFixed(1)}  tension=${level}  ` +
      `calls=${renderer.info.render.calls} tris=${renderer.info.render.triangles}` +
      (playback.finished ? '  END' : '');
  }
}

const DISPLAY_DT = 0.1;  // redraw canvases at 10 fps
let last = performance.now(), sinceDisplay = DISPLAY_DT, playReal = 0;   // playReal: unpaused s
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!running) { renderMenuRoom(now); return; }
  if (controls.plc.isLocked) {
    controls.update(dt);
    playback.advance(dt);
    playReal += dt;
  }
  events.update(playback.time, jumped);
  jumped = false;
  interact.update(controls.plc.isLocked);
  audio.frame(playback.time);
  paperwork.update(playback.time, now / 1000, dt);
  story.update(playback.time, playReal, playback.finished);
  sinceDisplay += dt;
  if (sinceDisplay >= DISPLAY_DT) { sinceDisplay = 0; updateDisplays(now); }
  renderer.render(scene, camera);
});
