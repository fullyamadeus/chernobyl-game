// Rod position display: 211 dial lamps on a round panel, one per control rod.
// Before AZ-5, round(orm) lamps show rods inserted (lit), the rest withdrawn (dark).
// After AZ-5 (depth >= 0), every dial turns amber and its needle shows depth / 7 m.
import { makeDisplay } from './display.js';

const N = 211, PX = 256, R = PX / 2 - 10;

// Square grid points inside the circle, nearest the centre first; fixed shuffle for the
// order in which rods count as inserted.
function layout() {
  const s = Math.sqrt(Math.PI / N) * 1.0;
  const pts = [];
  for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
    const x = (i + 0.5) * s, y = (j + 0.5) * s;
    pts.push({ x, y, d: Math.hypot(x, y) });
  }
  pts.sort((a, b) => a.d - b.d);
  const keep = pts.slice(0, N);
  const max = keep[N - 1].d;
  let seed = 211;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const order = keep.map((p) => ({ x: p.x / max, y: p.y / max, k: rnd() }));
  return order.sort((a, b) => a.k - b.k);
}

export function makeRodPanel() {
  const lamps = layout();
  const step = R * Math.sqrt(Math.PI / N) / lamps.reduce((m, l) => Math.max(m, Math.hypot(l.x, l.y)), 0);
  const lr = Math.max(3, step * 0.42);
  let lastKey = '';

  function draw(ctx, w, h, { orm, depth }) {
    const inserted = Math.round(orm), after = depth >= 0;
    const key = after ? 'd' + depth.toFixed(2) : 'o' + inserted;
    if (key === lastKey) return false;
    lastKey = key;
    const c = w / 2;
    ctx.fillStyle = '#1e231f'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2c342e'; ctx.beginPath(); ctx.arc(c, c, c - 2, 0, Math.PI * 2); ctx.fill();
    lamps.forEach((l, i) => {
      const x = c + l.x * R, y = c + l.y * R;
      const lit = after || i < inserted;
      ctx.fillStyle = after ? '#f0b040' : lit ? '#f4f0d8' : '#3a403a';
      ctx.beginPath(); ctx.arc(x, y, lr, 0, Math.PI * 2); ctx.fill();
      const a = (after ? depth / 7 : lit ? 1 : 0) * Math.PI * 1.5 - Math.PI / 2;   // needle
      ctx.strokeStyle = lit ? '#222' : '#6a706a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * lr, y + Math.sin(a) * lr); ctx.stroke();
    });
    return true;
  }
  return makeDisplay(PX, PX, 1.8, 1.8, draw, { nearest: false, circle: true });
}
