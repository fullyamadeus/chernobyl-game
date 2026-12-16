// Prop building blocks. Every part goes into one vertex-coloured, atlas-textured batch.
// faces: { groupIndex: atlasRectName } (box: 0 +x, 1 -x, 2 +y top, 3 -y, 4 +z front, 5 -z;
// cylinder: 0 side, 1 top, 2 bottom). colors: { groupIndex: hex } overrides `c` per face.
import * as THREE from 'three';
import { splitGroups, sub } from './batch.js';

export function makeKit(batch, mat, atlas) {
  const col = new THREE.Color();

  function piece(geo, c, base, at, { faces = {}, colors = {} } = {}) {
    const m = sub(base, ...at);
    splitGroups(geo).forEach((g, i) => {
      const [u0, v0, du, dv] = atlas.rect(faces[i] ?? 'white');
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * du, v0 + uv.getY(k) * dv);
      col.set(faces[i] && colors[i] === undefined ? 0xffffff : colors[i] ?? c);
      const n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { arr[k * 3] = col.r; arr[k * 3 + 1] = col.g; arr[k * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      batch.add(g, mat, m);
    });
  }

  return {
    // Box with its base (not centre) at y; at = [x, y, z, ry, rx, rz].
    box(base, [w, h, d], c, [x, y, z, ry = 0, rx = 0, rz = 0], opts) {
      piece(new THREE.BoxGeometry(w, h, d), c, sub(base, x, y, z, ry, rx, rz), [0, h / 2, 0], opts);
    },
    // Upright cylinder with its base at y.
    cyl(base, r, h, seg, c, [x, y, z, ry = 0, rx = 0, rz = 0], opts) {
      piece(new THREE.CylinderGeometry(r, r, h, seg), c, sub(base, x, y, z, ry, rx, rz), [0, h / 2, 0], opts);
    },
    // Horizontal cylinder centred at (x, y, z), running along local x.
    rod(base, r, len, seg, c, [x, y, z, ry = 0]) {
      piece(new THREE.CylinderGeometry(r, r, len, seg), c, sub(base, x, y, z, ry), [0, 0, 0, 0, 0, Math.PI / 2]);
    },
  };
}
