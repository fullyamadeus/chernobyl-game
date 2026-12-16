// Round wall clock. Shows clock_start + t (seconds of day).
import { makeDisplay } from './display.js';

function hand(ctx, c, a, len, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(c, c);
  ctx.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); ctx.stroke();
}

function draw(ctx, w, h, { seconds }) {
  const c = w / 2;
  ctx.fillStyle = '#1d1d1a'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ecebe2'; ctx.beginPath(); ctx.arc(c, c, c - 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
    ctx.save(); ctx.translate(c, c); ctx.rotate(a);
    ctx.fillRect(big ? -2 : -1, -(c - 10), big ? 4 : 2, big ? 12 : 5);
    ctx.restore();
  }
  const s = ((seconds % 86400) + 86400) % 86400;
  const sec = s % 60, min = (s / 60) % 60, hr = (s / 3600) % 12;
  hand(ctx, c, hr / 12 * Math.PI * 2, c * 0.5, 6, '#111');
  hand(ctx, c, min / 60 * Math.PI * 2, c * 0.75, 4, '#111');
  hand(ctx, c, Math.floor(sec) / 60 * Math.PI * 2, c * 0.8, 2, '#b02020');
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(c, c, 5, 0, Math.PI * 2); ctx.fill();
}

export function makeClock() {
  const d = makeDisplay(128, 128, 0.7, 0.7, draw, { nearest: false, circle: true });
  return d;
}

export function clockString(seconds) {
  const s = Math.floor(((seconds % 86400) + 86400) % 86400);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}
