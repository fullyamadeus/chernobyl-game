// A low-res canvas with hard-pixel text (thresholded monospace, no font files), scaled up by a
// whole number to fit the window. Draw with text()/rect() between begin() and end(). Nothing
// runs per frame: the owner redraws when something changes.
const THRESHOLD = 110;

export function makePixelScreen(el, w, h) {
  const canvas = document.createElement('canvas'), txt = document.createElement('canvas');
  canvas.width = txt.width = w; canvas.height = txt.height = h;
  el.append(canvas);
  const ctx = canvas.getContext('2d'), tctx = txt.getContext('2d', { willReadFrequently: true });
  tctx.textBaseline = 'top';
  const font = (size) => { tctx.font = `${size}px monospace`; };

  function fit() {
    const s = Math.max(1, Math.floor(Math.min(innerWidth / w, innerHeight / h)));
    canvas.style.width = `${w * s}px`; canvas.style.height = `${h * s}px`;
  }
  addEventListener('resize', fit);
  fit();

  return {
    canvas,
    begin() { ctx.clearRect(0, 0, w, h); tctx.clearRect(0, 0, w, h); },
    rect(x, y, rw, rh, color) { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); },
    text(s, x, y, color, size = 10) { font(size); tctx.fillStyle = color; tctx.fillText(s, x, y); },
    columns(width, size = 10) { font(size); return Math.floor(width / tctx.measureText('M').width); },
    end() {
      const img = tctx.getImageData(0, 0, w, h), d = img.data;
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= THRESHOLD ? 255 : 0;
      tctx.putImageData(img, 0, 0);
      ctx.drawImage(txt, 0, 0);
    },
    // Mouse event -> canvas pixels.
    point(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * w / r.width, y: (e.clientY - r.top) * h / r.height };
    },
  };
}
