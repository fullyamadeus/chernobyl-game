// 128x128 texture atlas shared by all props: paper, glass, wood, panel number plates.
// rect(name) returns [u0, v0, du, dv] in UV space; 'white' is a single texel for plain colour.
import { canvas, finish, noise, rnd } from './textures.js';

const S = 128;
const REGIONS = {
  white: [0, 0, 4, 4],
  log: [4, 0, 24, 32],        // handwritten logbook page
  program: [28, 0, 32, 40],   // typed test program page
  form: [60, 0, 24, 32],      // ruled form on a clipboard
  glass: [84, 0, 16, 16],     // wired glass
  wood: [100, 0, 28, 64],     // door leaf
};
const PLATE_W = 16, PLATE_H = 8, PLATE_Y = 64, PLATES = 24;

function paper(ctx, [x, y, w, h], rgb) {
  ctx.save(); ctx.translate(x, y);
  noise(ctx, w, h, rgb, 6);
  return ctx;
}

function drawLog(ctx, r) {
  paper(ctx, r, [222, 214, 190]);
  for (let yy = 3; yy < r[3] - 1; yy += 2) {
    ctx.fillStyle = 'rgba(120,140,170,0.35)'; ctx.fillRect(0, yy, r[2], 1);  // ruling
    if (rnd() < 0.8) {
      ctx.fillStyle = 'rgba(40,50,120,0.8)';                                // ink
      let xx = 2 + (rnd() * 2 | 0);
      const end = r[2] - 2 - rnd() * 8;
      while (xx < end) { const n = 1 + (rnd() * 4 | 0); ctx.fillRect(xx, yy - 1, n, 1); xx += n + 1; }
    }
  }
  ctx.restore();
}

function drawProgram(ctx, r) {
  paper(ctx, r, [236, 234, 226]);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(9, 3, 14, 1); ctx.fillRect(6, 5, 20, 1);                   // centred title lines
  for (let yy = 9; yy < r[3] - 3; yy += 2) {
    if (rnd() < 0.12) continue;                                            // paragraph gap
    ctx.fillStyle = 'rgba(25,25,25,0.75)';
    let xx = 3;
    const end = r[2] - 3 - (rnd() < 0.2 ? rnd() * 14 : 0);
    while (xx < end) { const n = 1 + (rnd() * 3 | 0); ctx.fillRect(xx, yy, Math.min(n, end - xx), 1); xx += n + 1; }
  }
  ctx.restore();
}

function drawForm(ctx, r) {
  paper(ctx, r, [226, 222, 204]);
  ctx.fillStyle = 'rgba(60,60,60,0.6)';
  for (let yy = 4; yy < r[3]; yy += 3) ctx.fillRect(1, yy, r[2] - 2, 1);
  for (const xx of [1, 8, 16, r[2] - 2]) ctx.fillRect(xx, 4, 1, r[3] - 5);
  ctx.fillStyle = 'rgba(20,20,90,0.7)';
  for (let yy = 5; yy < r[3] - 6; yy += 3) if (rnd() < 0.7) ctx.fillRect(10, yy, 3 + (rnd() * 4 | 0), 1);
  ctx.restore();
}

function drawGlass(ctx, r) {
  paper(ctx, r, [52, 62, 64]);
  ctx.fillStyle = 'rgba(150,160,155,0.55)';
  for (let i = 1; i < r[2]; i += 4) { ctx.fillRect(i, 0, 1, r[3]); ctx.fillRect(0, i, r[2], 1); }
  ctx.fillStyle = 'rgba(200,215,215,0.25)'; ctx.fillRect(2, 2, 3, 10);     // reflection streak
  ctx.restore();
}

function drawPlates(ctx) {
  ctx.font = '7px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < PLATES; i++) {
    const x = (i % 8) * PLATE_W, y = PLATE_Y + (i >> 3) * PLATE_H;
    ctx.fillStyle = '#d8d4c0'; ctx.fillRect(x, y, PLATE_W, PLATE_H);
    ctx.fillStyle = '#3a3a34'; ctx.fillRect(x, y, PLATE_W, 1); ctx.fillRect(x, y + PLATE_H - 1, PLATE_W, 1);
    ctx.fillStyle = '#111';
    ctx.fillText(String(i + 1), x + PLATE_W / 2, y + PLATE_H / 2 + 0.5);
  }
}

function uv([x, y, w, h]) {
  const e = 0.25;  // inset so nearest sampling never bleeds into a neighbour region
  return [(x + e) / S, 1 - (y + h - e) / S, (w - 2 * e) / S, (h - 2 * e) / S];
}

export function makePropAtlas() {
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 4, 4);
  drawLog(ctx, REGIONS.log);
  drawProgram(ctx, REGIONS.program);
  drawForm(ctx, REGIONS.form);
  drawGlass(ctx, REGIONS.glass);
  paper(ctx, REGIONS.wood, [110, 86, 60]); ctx.restore();
  drawPlates(ctx);
  const texture = finish(c);
  const white = uv(REGIONS.white);
  const rects = { white: [white[0] + white[2] / 2, white[1] + white[3] / 2, 0, 0] };
  for (const k of Object.keys(REGIONS)) if (k !== 'white') rects[k] = uv(REGIONS[k]);
  for (let i = 0; i < PLATES; i++) {
    rects['plate' + i] = uv([(i % 8) * PLATE_W, PLATE_Y + (i >> 3) * PLATE_H, PLATE_W, PLATE_H]);
  }
  return { texture, rect: (name) => rects[name] };
}
