// Canvas-backed screen: a plane mesh whose texture is redrawn on demand.
import * as THREE from 'three';
import { onArc } from './layout.js';

export function makeDisplay(pxW, pxH, w, h, draw, { nearest = true, circle = false } = {}) {
  const c = document.createElement('canvas');
  c.width = pxW; c.height = pxH;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (nearest) tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const geo = circle ? new THREE.CircleGeometry(w / 2, 24) : new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
  return {
    mesh,
    // draw may return false to say nothing changed (skips the texture upload).
    update(state) { if (draw(ctx, pxW, pxH, state) !== false) tex.needsUpdate = true; },
  };
}

// Place a mesh in a desk's local frame: desk at `lateral` on the arc, `inset` from the panels;
// local +z faces into the room.
export function mountAt(mesh, lateral, inset, lx, ly, lz) {
  const p = onArc(lateral, inset), c = Math.cos(p.rotY), s = Math.sin(p.rotY);
  mesh.position.set(p.x + lx * c + lz * s, ly, p.z - lx * s + lz * c);
  mesh.rotation.y = p.rotY;
  return mesh;
}
