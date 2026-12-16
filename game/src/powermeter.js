// SIUR power meter: arc gauge 0–4000 MW with setpoint mark, plus digital readout.
import { makeDisplay } from './display.js';

const MAX = 4000, NOMINAL = 3200;
const A0 = Math.PI * 0.8, A1 = Math.PI * 2.2;   // gauge sweep (radians)
const ang = (p) => A0 + (A1 - A0) * Math.min(1.05, Math.max(0, p / MAX));

function draw(ctx, w, h, { P, setp }) {
  ctx.fillStyle = '#10140f'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d8d6c4'; ctx.fillRect(6, 18, 140, 136);   // gauge face
  ctx.fillStyle = '#9fa896'; ctx.font = '10px monospace';
  ctx.fillText('МОЩНОСТЬ РЕАКТОРА, МВт', 8, 12);

  const cx = 76, cy = 96, r = 58;
  ctx.lineWidth = 6; ctx.strokeStyle = '#b03028';              // red zone above nominal
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, ang(NOMINAL), ang(MAX)); ctx.stroke();
  ctx.strokeStyle = '#111'; ctx.fillStyle = '#111'; ctx.lineWidth = 1;
  ctx.font = '9px monospace'; ctx.textAlign = 'center';
  for (let v = 0; v <= MAX; v += 250) {
    const a = ang(v), big = v % 1000 === 0;
    const r0 = big ? r - 10 : r - 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
    if (big) ctx.fillText(v / 1000, cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18) + 3);
  }
  ctx.fillText('×1000', cx, cy + 30);

  // Setpoint marker (amber triangle on the rim).
  const as = ang(setp);
  ctx.fillStyle = '#d08a10';
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(as) * (r + 1), cy + Math.sin(as) * (r + 1));
  ctx.lineTo(cx + Math.cos(as - 0.08) * (r + 9), cy + Math.sin(as - 0.08) * (r + 9));
  ctx.lineTo(cx + Math.cos(as + 0.08) * (r + 9), cy + Math.sin(as + 0.08) * (r + 9));
  ctx.fill();

  // Needle.
  const a = ang(P);
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); ctx.stroke();
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

  // Digital readout.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#050805'; ctx.fillRect(156, 40, 94, 44);
  ctx.fillStyle = P > NOMINAL ? '#ff4a30' : '#ffb030';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(Math.round(P).toString(), 246, 74);
  ctx.fillStyle = '#9fa896'; ctx.font = '10px monospace';
  ctx.fillText('Nт, МВт', 250, 34);
  ctx.fillText('УСТАВКА', 250, 104);
  ctx.fillStyle = '#d08a10'; ctx.font = 'bold 16px monospace';
  ctx.fillText(Math.round(setp).toString(), 246, 124);
  ctx.textAlign = 'left';
}

export function makePowerMeter() {
  return makeDisplay(256, 160, 0.9, 0.5625, draw);
}
