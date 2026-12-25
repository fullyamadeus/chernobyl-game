// Voice subtitles (DESIGN §7 "Voices"): bottom centre, RU line with the EN line under it,
// always both, whatever L says. play(line, start, seconds) shows a line from ctx time `start`
// for `seconds`; a long line is split by sentence (only when RU and EN have the same number
// of sentences), each part shown for a time proportional to its RU length. update(now) runs
// every frame with the audio clock, so subtitles pause with the game.
const MAX_CHARS = 90;            // merge sentences into parts up to about this long

const SENTENCE = /[^.!?…]+[.!?…]+["»”]?\s*|[^.!?…]+$/gu;

function split(ru, en) {
  const a = ru.match(SENTENCE) || [ru];
  const b = en.match(SENTENCE) || [en];
  if (ru.length <= MAX_CHARS || a.length !== b.length) return [{ ru, en }];
  const parts = [];
  for (let i = 0; i < a.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.ru.length + a[i].length <= MAX_CHARS) { last.ru += a[i]; last.en += b[i]; }
    else parts.push({ ru: a[i], en: b[i] });
  }
  return parts.map((p) => ({ ru: p.ru.trim(), en: p.en.trim() }));
}

export function makeSubtitles(el) {
  const ruEl = document.createElement('div');
  const enEl = document.createElement('div');
  enEl.className = 'sub-en';
  el.append(ruEl, enEl);
  let parts = [], shown = null;

  function show(p) {
    if (p === shown) return;
    shown = p;
    el.classList.toggle('hidden', !p);
    if (p) { ruEl.textContent = p.ru; enEl.textContent = p.en; }
  }

  return {
    play(line, start, seconds) {
      const list = split(line.ru, line.en);
      const total = list.reduce((n, p) => n + p.ru.length, 0);
      let t = start;
      parts = list.map((p) => {
        const until = t + seconds * p.ru.length / total;
        const part = { ...p, from: t, until };
        t = until;
        return part;
      });
    },
    clear() { parts = []; show(null); },
    update(now) {
      show(parts.find((p) => now >= p.from && now < p.until) || null);
      if (parts.length && now >= parts[parts.length - 1].until) parts = [];
    },
  };
}
