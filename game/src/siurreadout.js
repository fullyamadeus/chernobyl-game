// SIUR riser panel: reactivity (in beta) with a bar, and reactor period.
import { makeDisplay } from './display.js';

function periodText(period) {
  if (!period || Math.abs(period) > 9999) return '∞';
  return period.toFixed(Math.abs(period) < 100 ? 1 : 0);
}

function draw(ctx, w, h, { rho, period }) {
  ctx.fillStyle = '#c8c3ae'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a2a26'; ctx.font = '10px monospace'; ctx.textAlign = 'left';
  ctx.fillText('РЕАКТИВНОСТЬ ρ, β', 8, 14);
  ctx.fillText('ПЕРИОД T, с', 8, 92);
  // Bar: -1..+1 beta, centre zero, red past +0.5.
  ctx.fillStyle = '#e8e6da'; ctx.fillRect(8, 22, w - 16, 14);
  const mid = w / 2, half = (w - 16) / 2, v = Math.max(-1, Math.min(1, rho));
  ctx.fillStyle = rho > 0.5 ? '#c02010' : '#2a5a8a';
  ctx.fillRect(Math.min(mid, mid + v * half), 24, Math.abs(v * half), 10);
  ctx.fillStyle = '#111'; ctx.fillRect(mid, 20, 1, 18);
  // Digital readouts.
  ctx.textAlign = 'right';
  for (const [y, text, hot] of [[44, rho.toFixed(3), rho >= 1], [100, periodText(period), period > 0 && period < 20]]) {
    ctx.fillStyle = '#050805'; ctx.fillRect(w - 110, y, 102, 34);
    ctx.fillStyle = hot ? '#ff4a30' : '#ffb030'; ctx.font = 'bold 24px monospace';
    ctx.fillText(text, w - 12, y + 26);
  }
  ctx.textAlign = 'left';
}

export function makeSiurReadout() {
  return makeDisplay(160, 144, 0.55, 0.495, draw);
}
