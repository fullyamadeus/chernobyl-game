// Unit operator (SIB) riser panel: 8 main circulation pump lamps, coolant flow, drum pressure.
// Counts come from timeline columns pumps / pumps_coast. Which numbered pumps start last or
// coast down is cosmetic (pumps 12 and 22 started last, per the event log).
import { makeDisplay } from './display.js';

const ORDER = [11, 13, 14, 21, 23, 24, 12, 22];   // start order: the first `pumps` are running
const COAST = [13, 14, 23, 24];                   // shown as coasting after the test starts
const LABELS = [11, 12, 13, 14, 21, 22, 23, 24];

function draw(ctx, w, h, { pumps, pumps_coast: coast, flow, patm }) {
  ctx.fillStyle = '#c8c3ae'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a2a26'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('ГЦН', 112, 12);
  const running = new Set(ORDER.slice(0, Math.round(pumps + coast)));
  const coasting = new Set(COAST.slice(0, Math.round(coast)));
  LABELS.forEach((n, i) => {
    const x = 18 + i * 26, y = 32;
    ctx.fillStyle = '#1e1e1c'; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = coasting.has(n) ? '#f0b040' : running.has(n) ? '#7ad070' : '#3a403a';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2a26'; ctx.fillText(String(n), x, 56);
  });
  ctx.textAlign = 'left';
  ctx.fillText('РАСХОД, кг/с', 236, 14);
  ctx.fillText('ДАВЛ. Б-С, ата', 236, 56);
  ctx.textAlign = 'right';
  for (const [y, text] of [[18, Math.round(flow).toString()], [60, patm.toFixed(1)]]) {
    ctx.fillStyle = '#050805'; ctx.fillRect(236, y, 92, 24);
    ctx.fillStyle = '#ffb030'; ctx.font = 'bold 18px monospace';
    ctx.fillText(text, 324, y + 19);
  }
  ctx.font = '10px monospace'; ctx.textAlign = 'left';
}

export function makeSibPanel() {
  return makeDisplay(336, 88, 1.53, 0.4, draw);
}
