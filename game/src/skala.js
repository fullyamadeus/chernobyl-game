// SKALA terminal: CRT monitor with clock and core readouts (orm, xe, void, tfmax, spectrum).
import * as THREE from 'three';
import { makeDisplay } from './display.js';
import { clockString } from './clock.js';

const G = '#6cf08a', DIM = '#2f7a44';

function draw(ctx, w, h, s) {
  ctx.fillStyle = '#04120a'; ctx.fillRect(0, 0, w, h);
  ctx.font = '12px monospace'; ctx.textAlign = 'left';
  ctx.fillStyle = DIM; ctx.fillText('СКАЛА  БЛОК 4', 8, 16);
  ctx.fillStyle = G; ctx.textAlign = 'right'; ctx.fillText(clockString(s.seconds), w - 8, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM; ctx.fillRect(8, 22, w - 16, 1);
  const rows = [
    ['ОЗР, ст.', s.orm.toFixed(1), s.orm < 15],
    ['XE-135, отн.', s.xe.toFixed(3), false],
    ['ПАР, %', (s.void * 100).toFixed(1), s.void > 0.3],
    ['T ТОПЛ. MAX, K', Math.round(s.tfmax).toString(), s.tfmax > 2000],
  ];
  rows.forEach(([label, value, warn], i) => {
    const y = 42 + i * 18;
    ctx.fillStyle = G; ctx.fillText(label, 8, y);
    ctx.fillStyle = warn ? '#f0f0a0' : G; ctx.textAlign = 'right'; ctx.fillText(value, w - 8, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = DIM; ctx.fillText('СПЕКТР НЕЙТРОНОВ', 8, 126);
  [['БЫСТР', s.spec_fast], ['ПРОМ', s.spec_epi], ['ТЕПЛ', s.spec_th]].forEach(([label, v], i) => {
    const y = 136 + i * 16;
    ctx.fillStyle = G; ctx.fillText(label, 8, y + 10);
    ctx.fillRect(64, y + 2, Math.max(0, Math.min(1, v)) * (w - 120), 8);
    ctx.textAlign = 'right'; ctx.fillText(v.toFixed(3), w - 8, y + 10); ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(0,0,0,0.25)';                                // scanlines
  for (let y = 0; y < h; y += 2) ctx.fillRect(0, y, w, 1);
}

// CRT on the small table by the SKALA cabinets, screen facing -x (into the room).
export function makeSkala(scene) {
  const g = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color: 0xb4b0a0 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.44), shell);
  body.position.set(0, 0.19, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.3), shell);
  back.position.set(0, 0.17, -0.3);
  const screen = makeDisplay(256, 192, 0.34, 0.255, draw);
  screen.mesh.position.set(0, 0.2, 0.221);
  g.add(body, back, screen.mesh);
  g.position.set(11.85, 0.75, 2.6);
  g.rotation.y = -Math.PI / 2;
  scene.add(g);
  return screen;
}
