// Canvas-backed screen: a plane mesh whose texture is redrawn on demand.
import * as THREE from 'three';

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
    update(state) { draw(ctx, pxW, pxH, state); tex.needsUpdate = true; },
  };
}
