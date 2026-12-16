// Document reader: a paper sheet in the centre of the screen, the room visible around it.
// E closes (via interact.js), L switches language. Time keeps running while reading.
import { ui } from './ui.js';
import { lang } from './lang.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function bodyHtml(text) {
  return text.split('\n').map((line) => {
    const hand = line.startsWith('* ');
    const html = esc(hand ? line.slice(2) : line).replace(/~~(.+?)~~/g, '<s>$1</s>');
    return `<p class="${hand ? 'hand' : ''}">${html || '&nbsp;'}</p>`;
  }).join('');
}

export function makeDocView(el, interact) {
  let doc = null;

  function render() {
    if (!doc) return;
    const d = lang.pick(doc);
    el.className = doc.printout ? 'printout' : '';
    el.innerHTML = `<div class="paper">
      <div class="org">${esc(d.org)}</div>
      <div class="title">${esc(d.title)}</div>
      <div class="meta">${esc(d.meta)}</div>
      <div class="body">${bodyHtml(d.body)}</div>
      ${d.sign ? `<div class="sign">${esc(d.sign)} ________</div>` : ''}
      ${d.stamp ? `<div class="stamp">${esc(d.stamp)}</div>` : ''}
      <div class="keys">[E] ${lang.current === 'ru' ? 'закрыть · [L] English' : 'close · [L] русский'}</div>
    </div>`;
  }

  function close() { doc = null; el.classList.add('hidden'); ui.set(null); }
  interact.setDocClose(close);
  lang.onChange(render);
  ui.onChange((mode) => { if (mode !== 'doc' && doc) { doc = null; el.classList.add('hidden'); } });

  return {
    open(d) { doc = d; ui.set('doc'); render(); el.classList.remove('hidden'); },
    close,
  };
}
