// Strip chart recorder: paper scrolls down at a fixed real-time rate, pen follows P
// on a log scale (1 MW .. 100 000 MW).
import { makeDisplay } from './display.js';

const W = 96, H = 128, TOP = 14, EVERY = 3;   // one paper row per 3 display ticks (0.3 s)
const LO = 0, HI = 5;                          // log10 MW

export function makeChartRecorder() {
  const trace = [];   // pen x per paper row, newest first
  let tick = 0, offset = 0;
  const xOf = (P) => 6 + (Math.min(HI, Math.max(LO, Math.log10(Math.max(P, 1)))) - LO) / (HI - LO) * (W - 12);

  function draw(ctx, w, h, { P }) {
    if (tick++ % EVERY === 0) {
      trace.unshift(xOf(P));
      if (trace.length > H) trace.pop();
      offset = (offset + 1) % 8;
    }
    ctx.fillStyle = '#e9e6d6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(150,60,60,0.35)';                         // decade lines
    for (let d = LO; d <= HI; d++) ctx.fillRect(Math.round(6 + d / (HI - LO) * (w - 12)), TOP, 1, h - TOP);
    ctx.fillStyle = 'rgba(150,60,60,0.2)';                          // time lines scroll with paper
    for (let y = TOP + offset; y < h; y += 8) ctx.fillRect(0, y, w, 1);
    ctx.strokeStyle = '#1a2a8a'; ctx.lineWidth = 1;
    ctx.beginPath();
    trace.forEach((x, i) => (i ? ctx.lineTo(x, TOP + i) : ctx.moveTo(x, TOP)));
    ctx.stroke();
    ctx.fillStyle = '#2a2a26'; ctx.fillRect(0, 0, w, TOP);           // pen carriage bar
    ctx.fillStyle = '#c02010'; ctx.fillRect(Math.round(trace[0] ?? 6) - 1, TOP - 4, 3, 5);
    ctx.fillStyle = '#c8c3ae'; ctx.font = '8px monospace';
    ctx.fillText('N, МВт  lg', 3, 9);
  }
  return makeDisplay(W, H, 0.42, 0.56, draw);
}
