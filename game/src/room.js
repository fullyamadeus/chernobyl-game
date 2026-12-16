// Room blockout: shell, lights, curved panel wall, placeholder furniture.
// Returns oriented-box colliders {x, z, rot, hw, hd} for the player.
import * as THREE from 'three';
import { ROOM, onArc, DESKS } from './layout.js';
import { noiseTex, floorTex, ceilingTex, panelTex } from './textures.js';
import { makeBatch, splitGroups, m4 } from './batch.js';

const lam = (opts) => new THREE.MeshLambertMaterial(opts);

function box(w, h, d, mat, x, y, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  return m;
}

function shell(scene) {
  const { w, d, h } = ROOM;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam({ map: floorTex(w / 2, d / 2) }));
  floor.rotation.x = -Math.PI / 2;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam({ map: ceilingTex(w / 1.2, d / 1.2) }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  scene.add(floor, ceil);

  const wallMat = lam({ map: noiseTex([176, 180, 160], 10, 6, 2) });
  const walls = [
    [w, 0, h / 2, -d / 2, 0], [w, 0, h / 2, d / 2, Math.PI],
    [d, -w / 2, h / 2, 0, Math.PI / 2], [d, w / 2, h / 2, 0, -Math.PI / 2],
  ];
  for (const [len, x, y, z, ry] of walls) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), wallMat);
    m.position.set(x, y, z); m.rotation.y = ry;
    scene.add(m);
  }
  // Dark skirting strip at the back (the door is in props.js).
  const trim = lam({ color: 0x3a3a32 });
  scene.add(box(w, 0.15, 0.04, trim, 0, 0.075, d / 2 - 0.02));
}

// Dim room: low ambient, three point lights in front of the panels, half the tubes dead.
function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xdfe8d8, 0x302a22, 0.4));
  const lit = new THREE.MeshBasicMaterial({ color: 0xe6ebdc });
  const dead = lam({ color: 0x4a4c46 });
  const b = makeBatch(), tube = new THREE.BoxGeometry(2.4, 0.05, 0.3);
  let i = 0;
  for (let x = -10; x <= 10; x += 4) for (const z of [-3, 1, 4.5]) {
    b.add(tube, i % 4 === 1 || i === 10 ? dead : lit, m4(x, ROOM.h - 0.03, z));
    i++;
  }
  b.build(scene);
  for (const x of [-7, 0, 7]) {
    const p = new THREE.PointLight(0xf0f0dc, 7, 13, 1.2);
    p.position.set(x, 2.8, -1.8);
    scene.add(p);
  }
}

function panelWall(scene) {
  const mats = [0, 1, 2].map(() => lam({ map: panelTex() }));
  const plain = lam({ color: 0x6c8072 });
  const n = 21, sw = 1.1;
  const b = makeBatch(), faces = splitGroups(new THREE.BoxGeometry(sw, 2.7, 0.5));
  for (let i = 0; i < n; i++) {
    const p = onArc((i - (n - 1) / 2) * sw, 0);
    // Box faces: +x, -x, +y, -y, +z (front), -z
    faces.forEach((g, f) => b.add(g, f === 4 ? mats[i % 3] : plain, m4(p.x, 1.35, p.z, p.rotY)));
  }
  // Upper wall above the panels, up to the ceiling.
  const frieze = lam({ color: 0x55665a }), fg = new THREE.BoxGeometry(sw, 1.3, 0.3);
  for (let i = 0; i < n; i++) {
    const p = onArc((i - (n - 1) / 2) * sw, 0.1);
    b.add(fg, frieze, m4(p.x, 3.35, p.z, p.rotY));
  }
  b.build(scene);
  // Rod position display: round panel behind the SIUR desk (placeholder disk).
  const r = onArc(DESKS.siur - 2.3, 0.26);
  const disk = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), lam({ color: 0x2a2f2a }));
  disk.position.set(r.x, 1.75, r.z); disk.rotation.y = r.rotY;
  scene.add(disk);
}

// Plain console blocks for the desks not built yet.
function placeholders(scene, colliders) {
  const cream = lam({ map: noiseTex([206, 198, 172], 8) });
  for (const key of ['sib', 'sit']) {
    const p = onArc(DESKS[key], 2.2);
    scene.add(box(3.4, 0.8, 0.9, cream, p.x, 0.4, p.z, p.rotY));
    scene.add(box(3.4, 0.5, 0.2, cream, p.x - Math.sin(p.rotY) * 0.35, 1.05, p.z - Math.cos(p.rotY) * 0.35, p.rotY));
    colliders.push({ x: p.x, z: p.z, rot: p.rotY, hw: 1.7, hd: 0.45 });
  }
  // Shift supervisor desk, further back in the room.
  scene.add(box(2.4, 0.75, 1.1, cream, 1.5, 0.375, 2.2));
  colliders.push({ x: 1.5, z: 2.2, rot: 0, hw: 1.2, hd: 0.55 });
  // SKALA cabinets along the right wall.
  const grey = lam({ map: noiseTex([150, 152, 148], 10) });
  for (let i = 0; i < 4; i++) {
    const z = -1.5 + i * 1.0;
    scene.add(box(0.7, 2.0, 0.9, grey, 12.1, 1.0, z));
  }
  colliders.push({ x: 12.1, z: 0, rot: 0, hw: 0.35, hd: 2.0 });
}

export function buildRoom(scene) {
  const colliders = [];
  shell(scene);
  lights(scene);
  panelWall(scene);
  placeholders(scene, colliders);
  return colliders;
}
