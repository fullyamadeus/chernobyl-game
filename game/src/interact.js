// Look-at interaction: the object under the crosshair (within reach) shows its label;
// E uses it. register(object, label, onUse, when) — label is { ru, en } or a function
// returning one; `when()` false hides the item. addSpot() makes an invisible hit box
// from a props.js spot. While a document is open, E closes it instead (onClose).
import * as THREE from 'three';
import { ui } from './ui.js';
import { lang } from './lang.js';

const REACH = 2.2;
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

export function makeInteract(camera, scene, hintEl) {
  const items = [], ray = new THREE.Raycaster(), centre = new THREE.Vector2();
  ray.far = REACH;
  let current = null, onClose = null;

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat) return;
    if (ui.mode === 'doc' && onClose) onClose();
    else if (ui.free && current) current.onUse();
  });

  const api = {
    register(object, label, onUse, when = () => true) {
      object.userData.item = { label, onUse, when };
      items.push(object);
      return object;
    },
    addSpot({ matrix, size }, label, onUse, when) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...size), hitMat);
      m.applyMatrix4(matrix);
      scene.add(m);
      return api.register(m, label, onUse, when);
    },
    setDocClose(fn) { onClose = fn; },
    update(active) {
      current = null;
      if (active && ui.free) {
        ray.setFromCamera(centre, camera);
        const live = items.filter((o) => o.userData.item.when());
        const hit = ray.intersectObjects(live, false)[0];
        current = hit ? hit.object.userData.item : null;
      }
      if (!current) { hintEl.textContent = ''; return; }
      const l = typeof current.label === 'function' ? current.label() : current.label;
      hintEl.textContent = `[E] ${l.ru} / ${l.en}`;
    },
  };
  return api;
}
