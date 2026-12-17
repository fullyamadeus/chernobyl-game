// The diary on the SKALA terminal (DESIGN §11, special subtask). A tiny text editor drawn on
// a low-res canvas with a thresholded monospace font for the pixel look (no font files).
// Keys while open: type, Backspace, Enter = new line, Up/Down = pick an entry in the sidebar,
// PgUp/PgDn = scroll, Tab = close. Time keeps running. Entries persist (journalstore.js).
// Typing goes through a hidden textarea, so any keyboard layout, dead keys and IMEs work.
import { ui } from './ui.js';
import { makeJournalStore } from './journalstore.js';
import { cues } from './cues.js';

const W = 400, H = 225, SIDE = 108, LH = 12, PAD = 6;
const BG = '#04120a', FG = '#6cf08a', DIM = '#2f7a44';

export function makeJournal(el, getClock) {
  const store = makeJournalStore();
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const input = document.createElement('textarea');
  input.className = 'journal-input';
  input.setAttribute('aria-label', 'Diary entry');
  el.append(canvas, input);
  const ctx = canvas.getContext('2d');
  const txt = document.createElement('canvas');
  txt.width = W; txt.height = H;
  const tctx = txt.getContext('2d', { willReadFrequently: true });
  tctx.font = '10px monospace'; tctx.textBaseline = 'top';
  const charW = tctx.measureText('M').width;
  const cols = Math.floor((W - SIDE - PAD * 2) / charW);

  let sel = 0, draft = null, buffer = '', scroll = 0, now = 0;
  // Sidebar rows: 0 = new entry, then saved entries newest first.
  const saved = () => store.entries.filter((e) => e !== draft && e.text.trim()).slice().reverse();

  function wrap(text) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/(\s+)/)) {
        if ((line + word).length <= cols) { line += word; continue; }
        if (line) lines.push(line);
        line = word.trimStart();
        while (line.length > cols) { lines.push(line.slice(0, cols)); line = line.slice(cols); }
      }
      lines.push(line);
    }
    return lines;
  }

  function text(s, x, y, color) { tctx.fillStyle = color; tctx.fillText(s, x, y); }

  function draw() {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = DIM; ctx.fillRect(SIDE, 0, 1, H - 16); ctx.fillRect(0, H - 16, W, 1);
    tctx.clearRect(0, 0, W, H);
    text('ДНЕВНИК / DIARY', PAD, 4, FG);
    const list = saved();
    const rows = [{ label: '> НОВАЯ / NEW' }, ...list.map((e, i) => ({ label: `${list.length - i}. ${e.clock}` }))];
    const maxRows = Math.floor((H - 40) / LH);
    const first = Math.max(0, sel - maxRows + 1);
    rows.slice(first, first + maxRows).forEach((r, i) => {
      const y = 20 + i * LH;
      if (first + i === sel) { ctx.fillStyle = FG; ctx.fillRect(2, y - 1, SIDE - 4, LH); }
      text(r.label, PAD, y, first + i === sel ? BG : FG);
    });
    const editing = sel === 0;
    const entry = editing ? null : list[sel - 1];
    const header = editing ? `${getClock()} · новая запись / new entry`
      : `${entry.clock} · ${entry.written.slice(0, 10)}`;
    text(header, SIDE + PAD, 4, DIM);
    const lines = wrap(editing ? buffer : entry.text);
    const fit = Math.floor((H - 40) / LH);
    const top = editing ? Math.max(0, lines.length - fit) : Math.min(scroll, Math.max(0, lines.length - fit));
    lines.slice(top, top + fit).forEach((l, i) => text(l, SIDE + PAD, 20 + i * LH, FG));
    if (editing && Math.floor(now * 2) % 2 === 0) {           // blinking block caret
      const last = lines.length - 1 - top;
      tctx.fillStyle = FG;
      tctx.fillRect(SIDE + PAD + lines[lines.length - 1].length * charW, 20 + last * LH, charW, LH - 2);
    }
    const help = store.persistent ? 'Up/Down записи/entries  Tab закрыть/close' : 'нет сохранения / not saved: storage blocked';
    text(help, PAD, H - 13, DIM);
    // Threshold the anti-aliased text to hard pixels.
    const img = tctx.getImageData(0, 0, W, H), d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(txt, 0, 0);
  }

  function key(e) {
    if (ui.mode !== 'journal') return;
    const n = saved().length;
    const nav = { Tab: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1 };
    if (!nav[e.key] && e.code !== 'Tab') return;          // typing is handled by the textarea
    e.preventDefault();                                   // caret always stays at the end
    if (e.code === 'Tab') return setTimeout(api.close);   // after other Tab handlers skip it
    if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); scroll = 0; }
    else if (e.key === 'ArrowDown') { sel = Math.min(n, sel + 1); scroll = 0; }
    else if (e.key === 'PageUp') scroll = Math.max(0, scroll - 5);
    else if (e.key === 'PageDown') scroll += 5;
    input.readOnly = sel !== 0;
    draw();
  }
  addEventListener('keydown', key);
  input.addEventListener('input', () => {
    if (ui.mode !== 'journal' || sel !== 0) return;
    buffer = input.value.slice(0, store.MAX_CHARS);
    if (input.value !== buffer) input.value = buffer;
    if (!draft && buffer) draft = store.create(getClock());
    if (draft) store.update(draft, buffer);
    draw();
  });
  // Keep the focus on the textarea while the diary is open.
  input.addEventListener('blur', () => { if (ui.mode === 'journal') setTimeout(() => input.focus()); });

  const api = {
    open() {
      sel = 0; draft = null; buffer = ''; scroll = 0;
      input.value = ''; input.readOnly = false;
      ui.set('journal');
      el.classList.remove('hidden');
      cues.emit('diary.open');
      setTimeout(() => input.focus());   // after the E that opened it has been delivered
      draw();
    },
    close() {
      if (ui.mode === 'journal') cues.emit('diary.close');
      el.classList.add('hidden');
      input.blur();
      if (ui.mode === 'journal') ui.set(null);
    },
    get isOpen() { return ui.mode === 'journal'; },
    update(realNow) { now = realNow; if (ui.mode === 'journal') draw(); },
  };
  return api;
}
