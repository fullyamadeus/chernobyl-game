// Document reader: a paper sheet in the centre of the screen, the room visible around it.
// E closes (via interact.js), L switches language. Time keeps running while reading.
// doc.next: E turns to that page instead of closing. doc.entry = { prompt: {ru, en},
// submit(text) }: digits, point/comma, Backspace and Enter type a value (shift logbook).
// onShow(fn): fn(doc) runs whenever a page is shown (hidden sequence, step S1).
import { ui } from './ui.js';
import { lang } from './lang.js';
import { cues } from './cues.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function bodyHtml(text) {
  return text.split('\n').map((line) => {
    const hand = line.startsWith('* ');
    const html = esc(hand ? line.slice(2) : line).replace(/~~(.+?)~~/g, '<s>$1</s>');
    return `<p class="${hand ? 'hand' : ''}">${html || '&nbsp;'}</p>`;
  }).join('');
}

export function makeDocView(el, interact) {
  let doc = null, input = '';
  const shown = [];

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
      ${doc.entry ? `<div class="entry">${esc(lang.pick(doc.entry.prompt))}: <b>${esc(input)}<span class="caret">_</span></b></div>` : ''}
      ${d.stamp ? `<div class="stamp">${esc(d.stamp)}</div>` : ''}
      <div class="keys">[E] ${keys()}</div>
    </div>`;
  }

  function keys() {
    const ru = lang.current === 'ru';
    const e = doc.next ? (ru ? 'далее' : 'next') : (ru ? 'закрыть' : 'close');
    const num = doc.entry ? ' · 0–9 Enter' : '';
    return `${e}${num} · [L] ${ru ? 'English' : 'русский'}`;
  }

  function show(d) {
    doc = d; input = '';
    render();
    for (const f of shown) f(d);
  }

  function close() { doc = null; el.classList.add('hidden'); ui.set(null); cues.emit('doc.close'); }
  interact.setDocClose(() => {
    if (doc && doc.next) { cues.emit('doc.page'); show(doc.next); } else close();
  });

  addEventListener('keydown', (e) => {
    if (ui.mode !== 'doc' || !doc || !doc.entry) return;
    if (/^[0-9]$/.test(e.key) || ((e.key === '.' || e.key === ',') && !input.includes('.'))) {
      input = (input + (e.key === ',' ? '.' : e.key)).slice(0, 10);
    } else if (e.key === 'Backspace') input = input.slice(0, -1);
    else if (e.key === 'Enter' && input) { if (doc.entry.submit(input)) input = ''; }
    else return;
    render();
  });
  lang.onChange(render);
  ui.onChange((mode) => { if (mode !== 'doc' && doc) { doc = null; el.classList.add('hidden'); } });

  return {
    open(d) { ui.set('doc'); el.classList.remove('hidden'); cues.emit('doc.open'); show(d); },
    close,
    onShow(fn) { shown.push(fn); },
  };
}
