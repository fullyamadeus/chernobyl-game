// Reactor operator (SIUR) desk: console body, sloped key panel, riser with power meter.
// Local frame: front (operator side) faces +z.
import * as THREE from 'three';
import { onArc, DESKS } from './layout.js';
import { noiseTex } from './textures.js';
import { makePowerMeter } from './powermeter.js';
import { makeSiurReadout } from './siurreadout.js';
import { makeChartRecorder } from './chartrecorder.js';

const W = 3.4;

function part(group, geo, mat, x, y, z, rx = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.x = rx;
  group.add(m);
  return m;
}

function keys(group, mat) {
  // Rows of rod-control keys on the sloped panel (cosmetic for now).
  // One InstancedMesh: a single draw call, and raycasts still report instanceId per key.
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.05), mat, 54);
  const o = new THREE.Object3D();
  o.rotation.x = 0.6;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 18; i++) {
    const zz = 0.05 - row * 0.12;
    o.position.set(-1.45 + i * 0.1, 0.96 - zz * 0.565, zz);
    o.updateMatrix();
    im.setMatrixAt(row * 18 + i, o.matrix);
  }
  group.add(im);
}

export function buildSiurDesk(scene, colliders) {
  const g = new THREE.Group();
  const cream = new THREE.MeshLambertMaterial({ map: noiseTex([206, 198, 172], 8) });
  const top = new THREE.MeshLambertMaterial({ color: 0x8e9a8a });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1e1e1e });

  part(g, new THREE.BoxGeometry(W, 0.8, 0.9), cream, 0, 0.4, 0);               // body
  part(g, new THREE.BoxGeometry(W, 0.04, 0.5), top, 0, 0.93, 0, 0.6);         // sloped panel
  part(g, new THREE.BoxGeometry(W, 0.04, 0.25), cream, 0, 0.82, 0.33);        // writing ledge
  part(g, new THREE.BoxGeometry(W, 0.7, 0.2), cream, 0, 1.35, -0.35);         // riser
  keys(g, dark);

  // AZ-5: red button under a clear cover (interaction in az5.js).
  const red = new THREE.MeshLambertMaterial({ color: 0xc01810 });
  const az5Button = part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), red, 1.35, 0.98, -0.05, 0.6);
  const cover = new THREE.MeshLambertMaterial({ color: 0xdde8ee, transparent: true, opacity: 0.35 });
  const az5Cover = part(g, new THREE.BoxGeometry(0.11, 0.06, 0.11), cover, 1.35, 1.0, -0.05, 0.6);

  // Power meter on the riser face.
  const meter = makePowerMeter();
  meter.mesh.position.set(-0.6, 1.4, -0.249);
  g.add(meter.mesh);
  // Reactivity / period readout and the chart recorder, right of the meter.
  const readout = makeSiurReadout();
  readout.mesh.position.set(0.3, 1.4, -0.249);
  const chart = makeChartRecorder();
  chart.mesh.position.set(0.95, 1.37, -0.249);
  g.add(readout.mesh, chart.mesh);

  const p = onArc(DESKS.siur, 2.2);
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.rotY;
  scene.add(g);
  colliders.push({ x: p.x, z: p.z, rot: p.rotY, hw: W / 2, hd: 0.5 });
  return { meter, readout, chart, az5: { button: az5Button, cover: az5Cover } };
}
