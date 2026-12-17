// Job sheet (J): the task list with times and status. When a reading task is active,
// digits, point/comma, Backspace and Enter type the value into the test log; walking
// still works (WASD are not number keys).
import { ui } from './ui.js';
import { clockString } from './clock.js';
import { cues } from './cues.js';

const MARK = { upcoming: ' ', active: '▸', done: '✓', wrong: '✗', missed: '—' };

export function makeJobSheet(el, tasks, clockStart) {
  let open = false, input = '', lastHtml = '';

  addEventListener('keydown', (e) => {
    if (!ui.free) return;
    if (e.code === 'KeyJ') {
      open = !open; el.classList.toggle('hidden', !open); render();
      cues.emit(open ? 'sheet.open' : 'sheet.close');
      return;
    }
    if (!open || !tasks.activeReading()) return;
    if (/^[0-9]$/.test(e.key) || ((e.key === '.' || e.key === ',') && !input.includes('.'))) {
      input = (input + (e.key === ',' ? '.' : e.key)).slice(0, 10);
    } else if (e.key === 'Backspace') input = input.slice(0, -1);
    else if (e.key === 'Enter' && input) { if (tasks.submitReading(input)) input = ''; }
    else return;
    render();
  });

  function render() {
    if (!open) return;
    const reading = tasks.activeReading();
    if (!reading) input = '';
    const rows = tasks.tasks.map((x) => {
      const log = tasks.testLog.find((l) => l.id === x.id);
      const value = log ? ` = ${log.typed}` : '';
      const stage = x.status === 'active' && x.stage === 'relay' ? ' (интерком / intercom)' : '';
      return `<div class="task ${x.status}"><span class="mark">${MARK[x.status]}</span>` +
        `<span class="time">${clockString(clockStart + x.from).slice(0, 5)}</span>` +
        `<span>${x.title.ru}${value}${stage}<br><small>${x.title.en}</small></span></div>`;
    }).join('');
    const field = reading
      ? `<div class="entry">${reading.title.ru}:<br><b>${input || '&nbsp;'}<span class="caret">_</span></b>` +
        `<small> 0–9 · Enter</small></div>` : '';
    const html = `<div class="sheet-title">ЗАДАНИЯ НА СМЕНУ · JOB SHEET</div>${rows}${field}` +
      `<div class="keys">[J] закрыть / close</div>`;
    if (html !== lastHtml) { el.innerHTML = html; lastHtml = html; }
  }

  return { update: render };
}
