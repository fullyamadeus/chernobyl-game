// Look-at interaction: the object under the crosshair (within reach) shows its label;
// E uses it. register(object, 'RU label / EN label', onUse).
import * as THREE from 'three';

const REACH = 2.2;

export function makeInteract(camera, hintEl) {
  const items = [], ray = new THREE.Raycaster(), centre = new THREE.Vector2();
  ray.far = REACH;
  let current = null;

  addEventListener('keydown', (e) => { if (e.code === 'KeyE' && current) current.onUse(); });

  return {
    register(object, label, onUse) { object.userData.item = { label, onUse }; items.push(object); },
    update(active) {
      current = null;
      if (active) {
        ray.setFromCamera(centre, camera);
        const hit = ray.intersectObjects(items, false)[0];
        current = hit ? hit.object.userData.item : null;
      }
      hintEl.textContent = current ? `[E] ${current.label}` : '';
    },
  };
}
