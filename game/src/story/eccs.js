// ECCS (САОР) panel on the panel wall right of the turbine desk (hidden sequence S2).
// Static and historical: the emergency core cooling system was disconnected at 14:00 on
// 25 April for the test. E inspects it.
import { makeDisplay, mountAt } from '../display.js';

export const ECCS_LATERAL = 8.3;

function draw(ctx, w, h) {
  ctx.fillStyle = '#4c5e52'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1a1c18'; ctx.fillRect(4, 4, w - 8, 14);
  ctx.fillStyle = '#d8d4c0'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillText('САОР · ECCS', w / 2, 14);
  ctx.font = '7px monospace';
  for (let i = 0; i < 8; i++) {
    const x = 18 + (i % 4) * 31, y = 32 + Math.floor(i / 4) * 30;
    ctx.fillStyle = '#2a2a26'; ctx.fillRect(x - 10, y - 8, 20, 16);
    ctx.fillStyle = '#3a1a14'; ctx.fillRect(x - 8, y - 6, 7, 7);     // open: dark
    ctx.fillStyle = '#58e060'; ctx.fillRect(x + 1, y - 6, 7, 7);     // closed: lit
    ctx.fillStyle = '#d8d4c0'; ctx.fillText(`ЗД-${i + 1}`, x, y + 15);
  }
  // Handwritten tag hung over the valve row.
  ctx.save(); ctx.translate(w / 2, h - 18); ctx.rotate(-0.04);
  ctx.fillStyle = '#ece6cc'; ctx.fillRect(-52, -11, 104, 22);
  ctx.fillStyle = '#1d2f7a'; ctx.font = 'italic 8px monospace';
  ctx.fillText('ОТКЛЮЧЕНА', 0, -2); ctx.fillText('14:00 25.04', 0, 8);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function makeEccsPanel(scene, interact, hud, onInspect) {
  const panel = makeDisplay(128, 104, 0.8, 0.65, draw);
  panel.update({});
  scene.add(mountAt(panel.mesh, ECCS_LATERAL, 0.26, 0, 1.55, 0));
  interact.register(panel.mesh, { ru: 'Панель САОР', en: 'ECCS panel' }, () => {
    hud.say({
      ru: 'САОР: все задвижки закрыты. Бирка: «Отключена 14:00 25.04».',
      en: 'ECCS: every valve closed. Tag: "Disconnected 14:00 25.04".',
    }, 6);
    onInspect();
  });
}
