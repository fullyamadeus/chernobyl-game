// Annunciator strip above the panels: 21 sections x (6 x 2) backlit tiles, one canvas,
// one merged mesh. Each warn/alarm/boom event lights its own tile, which blinks
// (warn 1 Hz, alarm 3 Hz, boom 6 Hz) for BLINK s of real time, then stays lit.
// Boom tiles never stop blinking. Skipped events light steady. lampTest(): all on for 2 s.
// Blink rate scales with tension; update() returns how many red tiles are lit right now.
import * as THREE from 'three';
import { onArc } from './layout.js';
import { makeBatch, m4 } from './batch.js';

const SECTIONS = 21, SW = 1.1, COLS = 6, ROWS = 2, TPX = 8;
const TILES = SECTIONS * COLS * ROWS, BLINK = 10;
const HZ = { warn: 1, alarm: 3, boom: 6 };
const COLOR = { warn: '#f0c040', alarm: '#ff4a30', boom: '#ff2a1a' };

// Spread events over the strip in a fixed order, starting near the SIUR end.
const slot = (k) => (k * 53 + 17) % TILES;

export function makeAnnunciators(scene) {
  const c = document.createElement('canvas');
  c.width = SECTIONS * COLS * TPX; c.height = ROWS * TPX;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({ map: tex });

  const batch = makeBatch();
  for (let i = 0; i < SECTIONS; i++) {
    const p = onArc((i - (SECTIONS - 1) / 2) * SW, 0.252);
    const g = new THREE.PlaneGeometry(SW - 0.04, 0.3);
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / SECTIONS);
    batch.add(g, mat, m4(p.x, 2.92, p.z, p.rotY));
  }
  batch.build(scene);

  const lit = [];   // { tile, level, since (real s), steady }
  let count = 0, now = 0, testUntil = -1, rate = 1;

  function draw() {
    ctx.fillStyle = '#20241f'; ctx.fillRect(0, 0, c.width, c.height);
    const on = new Map();
    let red = 0;
    for (const l of lit) {
      const blinking = !l.steady && (l.level === 'boom' || now - l.since < BLINK);
      if (!blinking || Math.floor((now - l.since) * HZ[l.level] * rate * 2) % 2 === 0) {
        on.set(l.tile, COLOR[l.level]);
        if (blinking && l.level !== 'warn') red++;
      }
    }
    const test = now < testUntil;
    for (let t = 0; t < TILES; t++) {
      const x = (t % (SECTIONS * COLS)) * TPX, y = Math.floor(t / (SECTIONS * COLS)) * TPX;
      ctx.fillStyle = test ? '#f4f0d8' : on.get(t) ?? '#4c4e46';
      ctx.fillRect(x + 1, y + 1, TPX - 2, TPX - 2);
      ctx.fillStyle = test || on.has(t) ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 2, y + 3, TPX - 4, 1);                      // engraved legend line
    }
    tex.needsUpdate = true;
    return red;
  }
  draw();

  return {
    onEvent(e, { skipped }) {
      if (!(e.level in HZ)) return;
      lit.push({ tile: slot(count++), level: e.level, since: now, steady: skipped });
    },
    lampTest() { testUntil = now + 2; },
    update(realNow, tension = 0) { now = realNow; rate = 1 + 0.3 * tension; return draw(); },
  };
}
