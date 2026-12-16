// Event log overlay: Tab shows/hides, L switches RU/EN. Newest at the bottom, coloured by level.
import { clockString } from './clock.js';

export function makeEventLog(el, clockStart) {
  const entries = [];
  let lang = 'ru';

  function render() {
    el.replaceChildren(...entries.map((e) => {
      const row = document.createElement('div');
      row.className = 'log-' + e.level;
      row.textContent = `${clockString(clockStart + e.t)}  ${e[lang]}`;
      return row;
    }));
    el.scrollTop = el.scrollHeight;
  }

  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') { e.preventDefault(); el.classList.toggle('hidden'); render(); }
    if (e.code === 'KeyL') { lang = lang === 'ru' ? 'en' : 'ru'; render(); }
  });

  return {
    add(e) {
      entries.push(e);
      if (!el.classList.contains('hidden')) render();
    },
  };
}
