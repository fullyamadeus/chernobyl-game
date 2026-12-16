// Small procedural textures with NearestFilter (low-res look).
import * as THREE from 'three';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function finish(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Seeded random so the room looks the same each load.
let seed = 1;
export function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

export function noise(ctx, w, h, [r, g, b], amt) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (rnd() - 0.5) * amt;
    ctx.fillStyle = `rgb(${r + n},${g + n},${b + n})`;
    ctx.fillRect(x, y, 1, 1);
  }
}

export function noiseTex(rgb, amt = 12, rx = 1, ry = 1, size = 32) {
  const [c, ctx] = canvas(size, size);
  noise(ctx, size, size, rgb, amt);
  return finish(c, rx, ry);
}

export function floorTex(rx, ry) {
  const [c, ctx] = canvas(64, 64);
  noise(ctx, 64, 64, [120, 98, 72], 10);
  ctx.fillStyle = 'rgba(60,45,30,0.5)';
  ctx.fillRect(0, 0, 64, 1); ctx.fillRect(0, 0, 1, 64);
  ctx.fillRect(0, 32, 64, 1); ctx.fillRect(32, 0, 1, 64);
  return finish(c, rx, ry);
}

export function ceilingTex(rx, ry) {
  const [c, ctx] = canvas(32, 32);
  noise(ctx, 32, 32, [200, 200, 190], 8);
  ctx.fillStyle = 'rgba(90,90,80,0.6)';
  ctx.fillRect(0, 0, 32, 1); ctx.fillRect(0, 0, 1, 32);
  return finish(c, rx, ry);
}

// One vertical panel section: grey-green with rows of lamps, switches and meters.
export function panelTex() {
  const [c, ctx] = canvas(32, 64);
  noise(ctx, 32, 64, [112, 132, 118], 8);
  const lamps = ['#fffbe0', '#e8d070', '#d24a3a', '#8ec98a', '#c9c9c0'];
  for (let y = 4; y < 22; y += 4) for (let x = 3; x < 30; x += 4) {
    ctx.fillStyle = rnd() < 0.25 ? lamps[(rnd() * lamps.length) | 0] : '#2f3a33';
    ctx.fillRect(x, y, 2, 2);
  }
  for (let x = 3; x < 30; x += 9) {           // round meters
    ctx.fillStyle = '#e8e8dc'; ctx.fillRect(x, 26, 7, 7);
    ctx.fillStyle = '#222'; ctx.fillRect(x + 3, 28, 1, 4);
  }
  for (let y = 40; y < 60; y += 5) for (let x = 4; x < 30; x += 5) { // switches
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x, y, 2, 3);
  }
  return finish(c);
}

// Floor scuffs: faint curved chair-wheel and shoe marks, transparent at the edges.
export function scuffTex() {
  const [c, ctx] = canvas(64, 64);
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const r = 6 + rnd() * 18, a0 = rnd() * Math.PI * 2, da = 0.3 + rnd() * 0.8;
    const cx = 32 + (rnd() - 0.5) * 24, cy = 32 + (rnd() - 0.5) * 24;
    ctx.strokeStyle = `rgba(30,22,14,${0.08 + rnd() * 0.14})`;
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + da);
    if (Math.hypot(cx - 32, cy - 32) + r < 30) ctx.stroke();
  }
  return finish(c);
}
