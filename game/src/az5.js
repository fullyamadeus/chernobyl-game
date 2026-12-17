// AZ-5 button under a sealed cover on the SIUR desk (DESIGN §5). Locked unless canUnlock():
// E then only says "not your desk". Unlocked: first E breaks the seal and lifts the cover,
// second E presses (onPress). The cover drops back when canUnlock() turns false.
// historical(): Akimov's press at 01:23:40, if the player never pressed.
import * as THREE from 'three';
import { cues } from './cues.js';

const NOT_YOURS = { ru: 'Не ваш пульт, товарищ.', en: 'Not your desk, comrade.' };
const WARNING = { ru: 'АЗ-5: аварийная защита. Нажатие заглушит реактор.',
  en: 'AZ-5: emergency protection. Pressing it shuts the reactor down.' };

export function makeAz5({ interact, hud, meshes, canUnlock, onPress }) {
  const { button, cover } = meshes;
  const coverAt = { y: cover.position.y, z: cover.position.z, rx: cover.rotation.x };

  // Paper seal strip over the cover with a wax blob at the front.
  const paper = new THREE.MeshLambertMaterial({ color: 0xe0d8bc });
  const wax = new THREE.MeshLambertMaterial({ color: 0x8a1010 });
  const seal = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.003, 0.118), paper);
  strip.position.y = 0.032;
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.003), paper);
  front.position.set(0, 0.008, 0.057);
  const blob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 8), wax);
  blob.rotation.x = Math.PI / 2;
  blob.position.set(0, 0.012, 0.06);
  seal.add(strip, front, blob);
  cover.add(seal);

  let state = 'sealed';            // sealed | closed (seal broken) | open | pressed
  const unlocked = () => state !== 'pressed' && canUnlock();

  function setCover(open) {
    cover.position.y = coverAt.y + (open ? 0.06 : 0);
    cover.position.z = coverAt.z - (open ? 0.06 : 0);
    cover.rotation.x = open ? -0.5 : coverAt.rx;
  }

  function label() {
    if (state === 'pressed') return { ru: 'АЗ-5 нажата', en: 'AZ-5 pressed' };
    if (!unlocked()) return { ru: 'АЗ-5 · под пломбой', en: 'AZ-5 · sealed' };
    if (state === 'open') return { ru: 'НАЖАТЬ АЗ-5', en: 'PRESS AZ-5' };
    return state === 'sealed'
      ? { ru: 'Сорвать пломбу, поднять крышку', en: 'Break the seal, lift the cover' }
      : { ru: 'Поднять крышку АЗ-5', en: 'Lift the AZ-5 cover' };
  }

  function press() {
    state = 'pressed';
    button.position.y -= 0.012;
  }

  function use() {
    if (state === 'pressed') return;
    if (!unlocked()) { hud.say(NOT_YOURS, 3); return; }
    if (state !== 'open') {
      cues.emit(state === 'sealed' ? 'az5.seal' : 'az5.cover', cover);
      if (state === 'sealed') setTimeout(() => cues.emit('az5.cover', cover), 180);
      seal.visible = false;
      state = 'open';
      setCover(true);
      hud.say(WARNING, 5);
      return;
    }
    press();
    cues.emit('az5.press', button);
    setCover(true);
    onPress();
  }

  interact.register(cover, label, use);
  interact.register(button, label, use, () => state === 'open');

  return {
    get pressed() { return state === 'pressed'; },
    historical() {
      if (state === 'pressed') return;
      press();
      hud.say({ ru: 'Интерком: «АЗ-5!»', en: 'Intercom: "AZ-5!"' }, 4);
      cues.emit('line', null, { seconds: 2 });
    },
    update() {
      if (state === 'open' && !canUnlock()) { state = 'closed'; setCover(false); }
    },
  };
}
