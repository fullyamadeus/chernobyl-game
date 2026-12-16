// Static batching: transformed geometries are bucketed by material and
// merged into one mesh per material, so a whole prop set costs one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One non-indexed geometry per group (e.g. the 6 faces of a box, or a cylinder's side/top/bottom).
export function splitGroups(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.groups.length) return [g];
  return g.groups.map(({ start, count }) => {
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const arr = a.array.slice(start * a.itemSize, (start + count) * a.itemSize);
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    return out;
  });
}

// Matrix from position and Euler angles (yaw first, then pitch, then roll).
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
export function m4(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ');
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e), _s);
}

// Child transform inside a parent frame.
export const sub = (base, ...a) => base.clone().multiply(m4(...a));

export function makeBatch() {
  const buckets = new Map();
  return {
    add(geo, mat, matrix) {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(matrix);
      g.clearGroups();
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(g);
    },
    build(parent) {
      const meshes = [];
      for (const [mat, geos] of buckets) {
        const m = new THREE.Mesh(mergeGeometries(geos), mat);
        m.matrixAutoUpdate = false;
        parent.add(m);
        meshes.push(m);
      }
      buckets.clear();
      return meshes;
    },
  };
}
