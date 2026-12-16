// Entry: renderer, scene, data loading, main loop.
// URL params: ?t=<sim seconds> start time, ?debug shows sim time/segment.
import * as THREE from 'three';
import { loadTimeline, makeSampler } from './timeline.js';
import { makePlayback } from './playback.js';
import { buildRoom } from './room.js';
import { buildSiurDesk } from './desk.js';
import { buildProps } from './props.js';
import { makeClock, clockString } from './clock.js';
import { makeControls } from './controls.js';
import { onArc } from './layout.js';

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
const { meter } = buildSiurDesk(scene, colliders);
buildProps(scene, colliders);
if (params.has('debug')) window.dbg = { scene, renderer, camera };
const clock = makeClock();
const cp = onArc(-1, 0.27);
clock.mesh.position.set(cp.x, 3.4, cp.z);
clock.mesh.rotation.y = cp.rotY;
scene.add(clock.mesh);
const controls = makeControls(camera, renderer.domElement, colliders);

const data = await loadTimeline().catch((e) => {
  overlayText.textContent = `Could not load data/timeline.json\n${e.message}`;
  throw e;
});
const sample = makeSampler(data.main);
const playback = makePlayback(data.schedule);
const tEnd = data.main.t[data.main.t.length - 1];
const clockStart = data.meta.clock_start_seconds_of_day;
if (params.has('t')) playback.seek(parseFloat(params.get('t')) || 0);

const START_TEXT = 'ЧАЭС · Блок 4 · БЩУ-4\n\nClick to start\n\nWASD move · Shift walk faster · Mouse look · Esc pause';
overlayText.textContent = START_TEXT;
overlay.addEventListener('click', () => controls.plc.lock());
controls.plc.addEventListener('lock', () => overlay.classList.add('hidden'));
controls.plc.addEventListener('unlock', () => {
  overlayText.textContent = 'Paused\n\nClick to resume';
  overlay.classList.remove('hidden');
});

function updateDisplays() {
  const t = Math.min(playback.time, tEnd);
  meter.update({ P: sample('P', t), setp: sample('setp', t) });
  clock.update({ seconds: clockStart + t });
  if (params.has('debug')) {
    debugEl.textContent = `t=${t.toFixed(2)}  ${clockString(clockStart + t)}  ` +
      `${playback.segment.label}  P=${sample('P', t).toFixed(1)}  ` +
      `calls=${renderer.info.render.calls} tris=${renderer.info.render.triangles}`;
  }
}

const DISPLAY_DT = 0.1;  // redraw canvases at 10 fps
let last = performance.now(), sinceDisplay = DISPLAY_DT;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (controls.plc.isLocked) {
    controls.update(dt);
    playback.advance(dt);
  }
  sinceDisplay += dt;
  if (sinceDisplay >= DISPLAY_DT) { sinceDisplay = 0; updateDisplays(); }
  renderer.render(scene, camera);
});
