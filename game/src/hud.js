// Subtitles at the bottom of the screen (phone, intercom, task notices). Real-time duration.
export function makeHud(el) {
  let until = 0;
  return {
    say({ ru, en }, seconds = 6) {
      el.replaceChildren();
      const a = document.createElement('div'); a.textContent = ru;
      const b = document.createElement('div'); b.textContent = en; b.className = 'sub-en';
      el.append(a, b);
      el.classList.remove('hidden');
      until = performance.now() + seconds * 1000;
    },
    update(now) { if (now > until) el.classList.add('hidden'); },
  };
}
