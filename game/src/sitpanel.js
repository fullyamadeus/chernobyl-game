// Turbine operator (SIT) riser panel: turbine 8 status, oscillograph and test-start lamps.
// Everything switches at meta.times.test_start.
import { makeDisplay } from './display.js';

function lamp(ctx, x, y, on, color, label) {
  ctx.fillStyle = '#1e1e1c'; ctx.fillRect(x - 2, y - 2, 104, 28);
  ctx.fillStyle = on ? color : '#4a4c44'; ctx.fillRect(x, y, 100, 24);
  ctx.fillStyle = on ? '#1a1a1a' : '#8a8a80'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
  label.split('\n').forEach((s, i, a) => ctx.fillText(s, x + 50, y + 13 - (a.length - 1) * 5 + i * 10));
}

export function makeSitPanel(testStart) {
  function draw(ctx, w, h, { t }) {
    const test = t >= testStart;
    ctx.fillStyle = '#c8c3ae'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2a26'; ctx.font = '10px monospace'; ctx.textAlign = 'left';
    ctx.fillText('ТУРБОГЕНЕРАТОР № 8', 8, 13);
    lamp(ctx, 8, 22, !test, '#7ad070', 'ТГ-8\nВ РАБОТЕ');
    lamp(ctx, 118, 22, test, '#f0b040', 'СТОП. КЛАПАНЫ\nЗАКРЫТЫ');
    lamp(ctx, 8, 56, test, '#f0b040', 'ОСЦИЛЛОГРАФ\nВКЛ');
    lamp(ctx, 118, 56, test, '#e04030', 'ИСПЫТАНИЕ\nВЫБЕГА');
  }
  return makeDisplay(228, 88, 1.04, 0.4, draw);
}
