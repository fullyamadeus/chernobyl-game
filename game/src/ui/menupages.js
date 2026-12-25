// Text of the menu's Controls and Credits pages (DESIGN §16), as lines { text, dim, head }.
const KEYS = [
  ['WASD', 'Ходить', 'Walk'],
  ['Shift', 'Идти быстрее', 'Walk faster'],
  ['Мышь/Mouse', 'Смотреть', 'Look around'],
  ['E', 'Использовать, читать', 'Use, read'],
  ['J', 'Задания на смену', 'Job sheet'],
  ['0-9 Enter', 'Записать показание', 'Write a reading'],
  ['Tab', 'Журнал событий', 'Event log'],
  ['L', 'Язык журнала и документов', 'Log and document language'],
  ['M', 'Звук вкл/выкл', 'Sound on/off'],
  ['Esc', 'Пауза', 'Pause'],
];
const KEY_COLS = 12;

export const controlsPage = () => KEYS.flatMap(([key, ru, en]) => [
  { text: key.padEnd(KEY_COLS) + ru }, { text: ' '.repeat(KEY_COLS) + en, dim: true },
]);

// DESIGN §10.
const MODEL_NOTE = [
  { text: 'Основано на упрощённой физической модели.' },
  { text: 'Последовательность событий историческая.' },
  { text: 'Based on a simplified physics model.', dim: true },
  { text: 'The sequence of events is historical.', dim: true },
  { text: '' },
];

function wrap(text, cols, indent = '') {
  const lines = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > cols) { lines.push(line); line = indent; }
    line += (line.trim() ? ' ' : '') + word;
    while (line.length > cols) { lines.push(line.slice(0, cols)); line = indent + line.slice(cols); }
  }
  if (line.trim()) lines.push(line);
  return lines;
}

// The little Markdown CREDITS.md uses: headings, "- " lists, bold, code, links.
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '');

function markdownLines(md, cols) {
  const out = [];
  let para = '';
  const flush = () => {
    for (const text of wrap(plain(para), cols, para.startsWith('- ') ? '  ' : '')) out.push({ text });
    para = '';
  };
  for (const raw of md.split('\n')) {
    const line = raw.trim(), head = line.match(/^#+\s+(.*)/);
    if (head || !line || line.startsWith('- ')) flush();
    if (head) out.push({ text: plain(head[1]), head: true });
    else if (!line) { if (out.length && out[out.length - 1].text) out.push({ text: '' }); }
    else para += (para ? ' ' : '') + line;
  }
  flush();
  return out;
}

export async function creditsPage(cols) {
  const md = await fetch('CREDITS.md').then((r) => (r.ok ? r.text() : null), () => null);
  return [...MODEL_NOTE, ...(md === null ? [{ text: 'CREDITS.md: ?' }] : markdownLines(md, cols))];
}
