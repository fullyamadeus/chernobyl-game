// Pointer lock with retries. Chrome refuses a new lock for about a second after Esc, so a
// quick "Resume" would fail; request() keeps trying for RETRY_FOR ms, then calls onFail().
const RETRY_MS = 250, RETRY_FOR = 2500;

export function makeLock(plc, onFail) {
  let until = 0;
  plc.addEventListener('lock', () => { until = 0; });
  document.addEventListener('pointerlockerror', () => {
    if (!until) return;
    if (performance.now() < until) setTimeout(() => { if (until) plc.lock(); }, RETRY_MS);
    else { until = 0; onFail(); }
  });
  return {
    request() {
      const waiting = performance.now() < until;
      until = performance.now() + RETRY_FOR;
      if (!waiting) plc.lock();
    },
  };
}
