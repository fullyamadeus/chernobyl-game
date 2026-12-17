// Back door swing for the "saved" ending: the leaf turns on its hinge into the room and an
// empty, lit corridor shows in the doorway (a painted plane, no geometry behind the wall).
// The corridor light is in the scene from the start at intensity 0 (no shader recompiles).
import * as THREE from 'three';
import { DOOR } from '../props.js';
import { cues } from '../cues.js';

const SWING = 1.8, ANGLE = -1.7;

function corridorTexture() {
  const c = document.createElement('canvas');
  c.width = 48; c.height = 88;
  const ctx = c.getContext('2d');
  const poly = (col, pts) => {
    ctx.fillStyle = col; ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.fill();
  };
  const [l, r, t, b] = [17, 31, 34, 58];                         // far end of the corridor
  poly('#8a8672', [[0, 0], [48, 0], [r, t], [l, t]]);            // ceiling
  poly('#b8b49c', [[0, 88], [48, 88], [r, b], [l, b]]);          // floor
  poly('#a6a48e', [[0, 0], [l, t], [l, b], [0, 88]]);            // left wall
  poly('#9c9a84', [[48, 0], [r, t], [r, b], [48, 88]]);          // right wall
  ctx.fillStyle = '#d8d6c0'; ctx.fillRect(l, t, r - l, b - t);   // end wall
  ctx.fillStyle = '#fffbe8'; ctx.fillRect(19, 6, 10, 3); ctx.fillRect(21, 22, 6, 2);   // tubes
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

export function makeDoorSwing(scene, leaf) {
  const corridor = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h),
    new THREE.MeshBasicMaterial({ map: corridorTexture() }));
  corridor.position.set(DOOR.x, DOOR.h / 2, DOOR.z - 0.002);
  corridor.rotation.y = Math.PI;
  corridor.visible = false;
  scene.add(corridor);
  const light = new THREE.PointLight(0xfff0d0, 0, 7, 1.5);
  light.position.set(DOOR.x, 2.0, DOOR.z - 0.5);
  scene.add(light);

  const hinge = new THREE.Vector3(DOOR.hingeX, 0, DOOR.z);
  const a = new THREE.Matrix4(), b = new THREE.Matrix4(), r = new THREE.Matrix4();
  let openedAt = null;

  return {
    open(realNow) {
      if (openedAt !== null) return;
      openedAt = realNow; corridor.visible = true;
      cues.emit('door.open', { x: DOOR.x, y: 1.1, z: DOOR.z - 0.3 });
    },
    update(realNow) {
      if (openedAt === null) return;
      const f = Math.min(1, (realNow - openedAt) / SWING), e = 1 - (1 - f) ** 3;
      a.makeTranslation(hinge.x, 0, hinge.z);
      r.makeRotationY(ANGLE * e);
      b.makeTranslation(-hinge.x, 0, -hinge.z);
      leaf.matrix.copy(a).multiply(r).multiply(b);
      leaf.matrixWorldNeedsUpdate = true;
      light.intensity = 4 * e;
    },
  };
}
