// Subtitles at the bottom of the screen (phone, intercom, task notices). Real-time duration.
// An empty `en` shows one line only (lines already in the current log language).
export function makeHud(el) {
  let until = 0;
  return {
    say({ ru, en }, seconds = 6) {
      el.replaceChildren();
      const a = document.createElement('div'); a.textContent = ru;
      const b = document.createElement('div'); b.textContent = en; b.className = 'sub-en';
      el.append(a);
      if (en) el.append(b);
      el.classList.remove('hidden');
      until = performance.now() + seconds * 1000;
    },
    update(now) { if (now > until) el.classList.add('hidden'); },
  };
}
