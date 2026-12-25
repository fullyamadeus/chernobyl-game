// Notices above the voice subtitles (task notices, short replies). Real-time duration.
// RU line with the EN line under it; an empty `en` shows one line only.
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
