// Room props: mugs, logbooks, test program, clipboards, phones, chairs, cable trays,
// panel number plates, floor scuffs and the corridor door. All static props merge into
// one mesh (one draw call); scuffs are a second, transparent mesh; the door leaf is a third
// so it can rattle and swing (set door.matrix; its frame is static). The test program,
// the SKALA printout and the phone lamp are separate meshes so tasks can hide/show them.
// `spots` are boxes ({ matrix, size }) where E can be used; see hotspots.js.
import * as THREE from 'three';
import { ROOM, onArc, DESKS } from './layout.js';
import { makeBatch, m4, sub } from './batch.js';
import { makeKit } from './propkit.js';
import { makePropAtlas } from './propatlas.js';
import { scuffTex, rnd } from './textures.js';

const METAL = 0x2a2a28, STEEL = 0x8a8c86, GALV = 0x767a72;
const PAPER = 0xe4e0d0, COFFEE = 0x2a1a10;

// Frame on the panel arc: local +z faces into the room. `turn` adds extra yaw.
function arcFrame(lateral, inset, turn = 0) {
  const p = onArc(lateral, inset);
  return m4(p.x, 0, p.z, p.rotY + turn);
}

function mug(k, f, x, y, z, c = 0xe6e2d6) {
  const m = sub(f, x, y, z, rnd() * 6);
  k.cyl(m, 0.04, 0.095, 10, c, [0, 0, 0], { colors: { 1: COFFEE } });
  k.box(m, [0.012, 0.055, 0.03], c, [0.047, 0.02, 0]);
}

function openLogbook(k, f, at) {
  const m = sub(f, ...at);
  k.box(m, [0.43, 0.006, 0.3], 0x2e3f4a, [0, 0, 0]);
  for (const x of [-0.105, 0.105]) k.box(m, [0.205, 0.012, 0.28], PAPER, [x, 0.006, 0], { faces: { 2: 'log' } });
}

function closedLogbook(k, f, at, c = 0x2e3f4a) {
  k.box(f, [0.21, 0.035, 0.29], c, at, { colors: { 0: PAPER, 4: PAPER, 5: PAPER } });
}

function testProgram(k, f, at) {
  const m = sub(f, ...at);
  k.box(m, [0.21, 0.018, 0.297], PAPER, [0, 0, 0], { faces: { 2: 'program' } });
  k.box(m, [0.014, 0.002, 0.003], STEEL, [-0.08, 0.018, -0.13, 0.6]);       // staple
}

function clipboard(k, f, at) {
  const m = sub(f, ...at);
  k.box(m, [0.23, 0.006, 0.32], 0x6b4a2e, [0, 0, 0]);
  k.box(m, [0.21, 0.003, 0.27], PAPER, [0, 0.006, 0.02], { faces: { 2: 'form' } });
  k.box(m, [0.1, 0.018, 0.035], STEEL, [0, 0.006, -0.135]);
}

function phone(k, f, at, c) {
  const m = sub(f, ...at);
  k.box(m, [0.2, 0.075, 0.22], c, [0, 0, 0]);
  k.cyl(m, 0.055, 0.006, 12, c, [0, 0.075, 0.045], { colors: { 1: 0xd8d4c8 } });   // dial
  for (const x of [-0.085, 0.085]) k.box(m, [0.05, 0.035, 0.06], c, [x, 0.075, -0.06]);
  k.box(m, [0.22, 0.03, 0.045], c, [0, 0.095, -0.06]);                        // handset
}

// Swivel chair; the sitter faces local -z, backrest at +z.
function chair(k, f, seat) {
  for (let i = 0; i < 5; i++) {
    const leg = sub(f, 0, 0, 0, i * Math.PI * 2 / 5);
    k.box(leg, [0.03, 0.03, 0.3], METAL, [0, 0.03, 0.15]);
    k.cyl(leg, 0.022, 0.03, 6, 0x141414, [0, 0, 0.29]);
  }
  k.cyl(f, 0.025, 0.38, 6, METAL, [0, 0.06, 0]);
  k.box(f, [0.46, 0.07, 0.45], seat, [0, 0.43, 0]);
  k.box(f, [0.05, 0.3, 0.03], METAL, [0, 0.46, 0.24]);
  k.box(f, [0.42, 0.4, 0.06], seat, [0, 0.62, 0.26, 0, 0.12]);
}

// Open steel tray hung from the ceiling, length L along local x, with cable runs inside.
function cableTray(k, f, L, y) {
  k.box(f, [L, 0.01, 0.3], GALV, [0, 0, 0]);
  for (const z of [-0.145, 0.145]) k.box(f, [L, 0.08, 0.01], GALV, [0, 0, z]);
  const cables = [[-0.09, 0.028, 0x1c1c1c], [-0.04, 0.028, 0x34342f], [0.01, 0.028, 0x5a2a20],
    [0.06, 0.028, 0x1c1c1c], [-0.065, 0.062, 0x34342f], [0.035, 0.062, 0x1c1c1c]];
  for (const [z, y, c] of cables) k.rod(f, 0.018, L, 5, c, [0, y, z]);
  for (let x = -L / 2 + 0.5; x < L / 2; x += 2) {
    for (const z of [-0.16, 0.16]) k.box(f, [0.012, ROOM.h - y - 0.01, 0.012], GALV, [x, 0.01, z]);
  }
}

function panelPlates(k) {
  const n = 21, sw = 1.1;
  for (let i = 0; i < n; i++) {
    const f = arcFrame((i - (n - 1) / 2) * sw, 0.25);
    k.box(f, [0.24, 0.07, 0.012], 0x3a3a34, [0, 2.52, 0.004], { faces: { 4: 'plate' + i } });
  }
}

// Corridor door in the back wall (local +z faces into the room). Hinge at local x -0.6.
export const DOOR = { x: 8, z: ROOM.d / 2, w: 1.2, h: 2.2, hingeX: 8.6 };
const doorFrameM = () => m4(DOOR.x, 0, DOOR.z, Math.PI);

function doorFrame(k) {
  const f = doorFrameM();
  for (const x of [-0.64, 0.64]) k.box(f, [0.08, 2.28, 0.1], 0x4a4a40, [x, 0, 0.05]);
  k.box(f, [1.36, 0.08, 0.1], 0x4a4a40, [0, 2.2, 0.05]);
}

function doorLeaf(k) {
  const f = doorFrameM();
  k.box(f, [1.2, 2.2, 0.06], 0x5a4430, [0, 0, 0.03], { faces: { 4: 'wood' } });
  k.box(f, [0.34, 0.44, 0.012], 0x2a2a26, [0, 1.38, 0.062]);                  // window frame
  k.box(f, [0.28, 0.38, 0.012], 0xffffff, [0, 1.41, 0.066], { faces: { 4: 'glass' } });
  k.box(f, [1.1, 0.22, 0.004], STEEL, [0, 0.02, 0.062]);                       // kick plate
  for (const x of [-0.45, 0.45]) k.box(f, [0.05, 0.07, 0.08], STEEL, [x, 0.95, 0.1]);
  k.rod(f, 0.022, 1.0, 8, STEEL, [0, 0.985, 0.13]);                            // push bar
}

function scuffs(batch, mat) {
  const spots = [[DESKS.siur, 3.0], [DESKS.siur + 0.8, 3.4], [DESKS.sib, 3.0],
    [DESKS.sib - 0.6, 3.4], [DESKS.sit, 3.0], [DESKS.sit + 0.5, 3.3]];
  const at = spots.map(([x, inset]) => onArc(x, inset)).map((p) => [p.x, p.z]);
  at.push([1.3, 3.2], [1.8, 3.5], [8, 5.2], [11.3, 2.6]);
  for (const [x, z] of at) {
    const s = 0.7 + rnd() * 0.5;
    const g = new THREE.PlaneGeometry(s, s * (0.6 + rnd() * 0.4)).rotateX(-Math.PI / 2);
    batch.add(g, mat, m4(x + (rnd() - 0.5) * 0.3, 0.003, z + (rnd() - 0.5) * 0.3, rnd() * Math.PI));
  }
}

// Small 1980s desk radio, no brand: wooden case, speaker grille, tuning dial window (a separate
// mesh, lit when on), power knob, one push button, carry handle. Front faces local +z.
const RADIO = { w: 0.3, h: 0.16, d: 0.12 };
function radio(k, f) {
  k.box(f, [RADIO.w, RADIO.h, RADIO.d], 0x4a3626, [0, 0, 0]);
  k.box(f, [0.13, 0.11, 0.004], 0x1c1a16, [-0.07, 0.025, 0.06]);                  // grille
  for (let i = 0; i < 6; i++) k.box(f, [0.12, 0.004, 0.002], 0x3a362e, [-0.07, 0.035 + i * 0.016, 0.0625]);
  k.box(f, [0.13, 0.05, 0.004], 0x2a2620, [0.075, 0.085, 0.06]);                   // dial bezel
  k.cyl(f, 0.017, 0.02, 10, 0x22201c, [0.045, 0.045, 0.06, 0, Math.PI / 2]);       // power knob
  k.box(f, [0.03, 0.02, 0.012], 0xd8d0b8, [0.11, 0.035, 0.06]);                    // next button
  k.box(f, [0.02, 0.03, 0.02], 0x22201c, [-0.11, RADIO.h, 0]);                     // handle posts
  k.box(f, [0.02, 0.03, 0.02], 0x22201c, [0.11, RADIO.h, 0]);
  k.box(f, [0.24, 0.012, 0.02], 0x22201c, [0, RADIO.h + 0.03, 0]);
}

// SKALA printer on a pedestal next to the side table; paper comes out on top, facing -x.
function printer(k, f) {
  k.box(f, [0.55, 0.7, 0.6], 0x96988f, [0, 0, 0]);
  k.box(f, [0.45, 0.22, 0.5], 0xb4b0a0, [0, 0.7, 0]);
  k.box(f, [0.12, 0.05, 0.42], 0x2a2a26, [0.1, 0.92, 0]);                     // paper slot
  k.box(f, [0.02, 0.06, 0.3], 0x2a2a26, [-0.23, 0.78, 0]);                    // control strip
}

export function buildProps(scene, colliders) {
  const atlas = makePropAtlas();
  const mat = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
  const batch = makeBatch(), k = makeKit(batch, mat, atlas);
  const spots = {};
  // Box of size [w, h, d] standing at `at` (base, like the kit) in frame f.
  const spot = (id, f, [x, y, z, ry = 0], [w, h, d]) => {
    spots[id] = { matrix: sub(f, x, y + h / 2, z, ry), size: [w, h, d] };
  };

  // SIUR desk: writing ledge top at y 0.84, z 0.21..0.45.
  const siur = arcFrame(DESKS.siur, 2.2);
  openLogbook(k, siur, [0.5, 0.84, 0.33, 0.04]);
  spot('log-siur', siur, [0.5, 0.84, 0.33, 0.04], [0.43, 0.03, 0.3]);
  mug(k, siur, -1.45, 0.84, 0.36);
  // SIB and SIT desks: top at y 0.8, free from z -0.25 to 0.45.
  const sib = arcFrame(DESKS.sib, 2.2), sit = arcFrame(DESKS.sit, 2.2);
  openLogbook(k, sib, [-0.6, 0.8, 0.15, -0.1]);
  spot('log-sib', sib, [-0.6, 0.8, 0.15, -0.1], [0.43, 0.03, 0.3]);
  mug(k, sib, 0.9, 0.8, 0.22, 0x7a3424);
  phone(k, sib, [1.35, 0.8, -0.1, -0.3], 0xb8b0a0);
  const rf = sub(sib, 0.3, 0.8, 0.02, 0.15);
  radio(k, rf);
  spot('radio-power', rf, [0.045, 0.025, 0.08], [0.05, 0.04, 0.05]);
  spot('radio-next', rf, [0.11, 0.02, 0.075], [0.045, 0.035, 0.05]);
  clipboard(k, sit, [0.3, 0.8, 0.15, 0.2]);
  spot('clip-sit', sit, [0.3, 0.8, 0.15, 0.2], [0.23, 0.03, 0.32]);
  closedLogbook(k, sit, [-1.2, 0.8, 0.05, 0.1]);
  spot('book-sit', sit, [-1.2, 0.8, 0.05, 0.1], [0.21, 0.04, 0.29]);
  mug(k, sit, -0.7, 0.8, 0.28, 0x3a5a7a);
  phone(k, sit, [1.35, 0.8, -0.1, -0.25], 0x262624);
  // Shift supervisor desk: top at y 0.75; the supervisor sits on the +z side.
  const sup = m4(1.5, 0, 2.2);
  spot('program', sup, [0, 0.75, 0.2, 0.08], [0.21, 0.03, 0.3]);
  k.box(sup, [0.21, 0.002, 0.297], PAPER, [0.32, 0.75, 0.05, -0.35], { faces: { 2: 'program' } });
  phone(k, sup, [-0.95, 0.75, -0.3, 0.2], 0x8a1f18);
  spot('phone', sup, [-0.95, 0.75, -0.3, 0.2], [0.22, 0.13, 0.24]);
  phone(k, sup, [-0.62, 0.75, -0.36, 0.08], 0x262624);
  closedLogbook(k, sup, [0.85, 0.75, -0.25, 0.05]);
  spot('book-sup', sup, [0.85, 0.75, -0.25, 0.05], [0.22, 0.035, 0.3]);
  closedLogbook(k, sup, [0.86, 0.785, -0.24, -0.08], 0x3c4a32);
  spot('book-sup-green', sup, [0.86, 0.785, -0.24, -0.08], [0.22, 0.04, 0.3]);
  clipboard(k, sup, [0.62, 0.75, 0.28, -0.2]);
  spot('clip-sup', sup, [0.62, 0.75, 0.28, -0.2], [0.23, 0.03, 0.32]);
  mug(k, sup, -0.45, 0.75, 0.3);
  // Intercom unit: grey box with a dark grille and a talk key.
  k.box(sup, [0.22, 0.09, 0.14], 0x8c8a80, [-0.3, 0.75, -0.38]);
  k.box(sup, [0.12, 0.05, 0.004], 0x1e1e1c, [-0.33, 0.77, -0.309]);
  k.box(sup, [0.03, 0.02, 0.03], 0xc02010, [-0.235, 0.84, -0.36]);
  spot('intercom', sup, [-0.3, 0.75, -0.38], [0.24, 0.12, 0.16]);
  // Shift operations logbook (hidden sequence S3) and the line keys by the black phone (S4).
  openLogbook(k, sup, [-0.75, 0.75, 0.2, -0.1]);
  spot('opslog', sup, [-0.75, 0.75, 0.2, -0.1], [0.43, 0.03, 0.3]);
  k.box(sup, [0.16, 0.025, 0.06], 0x262624, [-0.62, 0.75, -0.2, 0.08]);
  for (const x of [-0.05, 0, 0.05]) k.box(sup, [0.03, 0.012, 0.03], 0xd8c8a0, [-0.62 + x, 0.775, -0.2, 0.08]);
  spot('ministry', sup, [-0.62, 0.75, -0.2, 0.08], [0.17, 0.05, 0.07]);
  spot('deliver', sup, [0, 0.75, 0], [2.4, 0.12, 1.1]);
  // Small steel table at the end of the SKALA cabinets.
  const skala = m4(11.95, 0, 2.65);
  k.box(skala, [0.7, 0.03, 1.0], 0x96988f, [0, 0.72, 0]);
  for (const [x, z] of [[-0.31, -0.46], [0.31, -0.46], [-0.31, 0.46], [0.31, 0.46]]) {
    k.box(skala, [0.04, 0.72, 0.04], 0x55574f, [x, 0, z]);
  }
  mug(k, skala, -0.1, 0.75, 0.3, 0xe6e2d6);
  clipboard(k, skala, [-0.1, 0.75, -0.38, Math.PI / 2 + 0.1]);
  spot('clip-skala', skala, [-0.1, 0.75, -0.38, Math.PI / 2 + 0.1], [0.23, 0.03, 0.32]);
  colliders.push({ x: 11.95, z: 2.65, rot: 0, hw: 0.35, hd: 0.5 });
  const prn = m4(12.1, 0, 3.75);
  printer(k, prn);
  spot('printer', prn, [0, 0.7, 0], [0.5, 0.3, 0.55]);
  colliders.push({ x: 12.1, z: 3.75, rot: 0, hw: 0.28, hd: 0.3 });

  // Chairs (small colliders so the player bumps into them).
  const chairs = [
    [arcFrame(DESKS.siur + 0.7, 3.3, 0.25), 0x3e4a3c], [arcFrame(DESKS.sib - 0.5, 3.35, -0.3), 0x4a3a2c],
    [arcFrame(DESKS.sit + 0.4, 3.25, 0.15), 0x3e4a3c], [m4(1.3, 0, 3.25, 0.2), 0x4a3a2c],
    [m4(11.15, 0, 2.7, -Math.PI / 2 + 0.3), 0x3e4a3c],
  ];
  const pos = new THREE.Vector3();
  for (const [f, c] of chairs) {
    chair(k, f, c);
    pos.setFromMatrixPosition(f);
    colliders.push({ x: pos.x, z: pos.z, rot: 0, hw: 0.25, hd: 0.25 });
  }

  // Cable trays: two runs along the room, one cross run at the left end.
  cableTray(k, m4(0, 3.5, -3.0), 23, 3.5);
  cableTray(k, m4(0, 3.55, 2.7), 23, 3.55);
  cableTray(k, m4(-11.7, 3.45, -0.15, Math.PI / 2), 5.7, 3.45);

  panelPlates(k);
  doorFrame(k);
  batch.build(scene);

  const scuffMat = new THREE.MeshLambertMaterial({
    map: scuffTex(), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  scuffs(batch, scuffMat);
  batch.build(scene);

  doorLeaf(k);
  const [doorMesh] = batch.build(scene);
  testProgram(k, sup, [0, 0.75, 0.2, 0.08]);
  const [program] = batch.build(scene);
  k.box(prn, [0.3, 0.003, 0.21], PAPER, [-0.05, 0.925, 0, Math.PI / 2], { faces: { 2: 'form' } });
  const [printout] = batch.build(scene);
  printout.visible = false;

  // Call lamp on the red phone: lit while it rings.
  const phoneLamp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x3a1010 }));
  phoneLamp.applyMatrix4(sub(sup, -0.95, 0.75, -0.3, 0.2).multiply(m4(0.07, 0.082, 0.08)));
  scene.add(phoneLamp);
  // Radio dial window: dim when off, warm when on (radioDial.material.color).
  const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.036),
    new THREE.MeshBasicMaterial({ color: 0x3a3428 }));
  radioDial.applyMatrix4(rf.clone().multiply(m4(0.075, 0.11, 0.0625)));
  scene.add(radioDial);
  return { door: doorMesh, spots, program, printout, phoneLamp, radioDial };
}
