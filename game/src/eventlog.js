// Event log overlay: Tab shows/hides, L switches RU/EN. Newest at the bottom, coloured by level.
import { clockString } from './clock.js';
import { lang } from './lang.js';
import { ui } from './ui.js';

export function makeEventLog(el, clockStart) {
  const entries = [];

  function render() {
    el.replaceChildren(...entries.map((e) => {
      const row = document.createElement('div');
      row.className = 'log-' + e.level;
      row.textContent = `${clockString(clockStart + e.t)}  ${lang.pick(e)}`;
      return row;
    }));
    el.scrollTop = el.scrollHeight;
  }

  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (ui.mode === 'journal') return;
    if (e.code === 'Tab' && ui.free) { el.classList.toggle('hidden'); render(); }
    if (e.code === 'KeyL') lang.toggle();
  });
  lang.onChange(render);

  return {
    add(e) {
      entries.push(e);
      if (!el.classList.contains('hidden')) render();
    },
  };
}
