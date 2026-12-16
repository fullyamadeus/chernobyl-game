// First-person controls: pointer lock mouse look, WASD walking, simple collision.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { ROOM, ARC } from './layout.js';
import { ui } from './ui.js';

const SPEED = 2.2, RUN = 1.8, RADIUS = 0.3, EYE = 1.65;

export function makeControls(camera, dom, colliders) {
  const plc = new PointerLockControls(camera, dom);
  const keys = new Set();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // While a document or the diary is open: no walking, no mouse look.
  ui.onChange((mode) => { keys.clear(); plc.enabled = mode === null; });
  camera.position.set(-4, EYE, 3);
  camera.lookAt(-6.5, 1.2, -2);

  function collide(p) {
    // Room walls.
    p.x = Math.min(ROOM.w / 2 - RADIUS, Math.max(-ROOM.w / 2 + RADIUS, p.x));
    p.z = Math.min(ROOM.d / 2 - RADIUS, Math.max(-ROOM.d / 2 + RADIUS, p.z));
    // Curved panel wall: stay inside the arc (panel fronts are 0.25 m in).
    const dx = p.x - ARC.cx, dz = p.z - ARC.cz, d = Math.hypot(dx, dz);
    const max = ARC.r - 0.25 - RADIUS;
    if (d > max) { p.x = ARC.cx + dx / d * max; p.z = ARC.cz + dz / d * max; }
    // Oriented boxes (desks, cabinets).
    for (const c of colliders) {
      const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
      const rx = p.x - c.x, rz = p.z - c.z;
      const lx = rx * cos - rz * sin, lz = rx * sin + rz * cos;   // world -> local
      const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
      let ox = lx - qx, oz = lz - qz, od = Math.hypot(ox, oz);
      if (od >= RADIUS) continue;
      if (od < 1e-6) { // centre inside the box: push out along the shallow axis
        const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
        if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; } else { ox = 0; oz = Math.sign(lz) || 1; }
        od = 1;
      }
      const nlx = qx + ox / od * RADIUS, nlz = qz + oz / od * RADIUS;
      p.x = c.x + nlx * cos + nlz * sin;                             // local -> world
      p.z = c.z - nlx * sin + nlz * cos;
    }
  }

  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  return {
    plc,
    update(dt) {
      if (!plc.isLocked || !ui.free) return;
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
      const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if (!f && !s) return;
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, camera.up);
      const v = SPEED * (keys.has('ShiftLeft') ? RUN : 1) * dt / Math.hypot(f, s);
      const p = camera.position;
      p.addScaledVector(fwd, f * v).addScaledVector(right, s * v);
      collide(p);
      p.y = EYE;
    },
  };
}
