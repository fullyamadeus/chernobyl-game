// Main menu and pause screen (DESIGN §16), in pixel text over the scene. Mouse, or arrows +
// Enter. While open it takes every key before the game's handlers see it. It only draws when
// something changes; main.js renders the room behind the main menu once.
// open('main' | 'pause'), close(). onStart(modeId) starts a mode, onResume() resumes.
// toMenu() is the only way back to the menu: a page load, so every run starts from freshly
// built state (only the diary is stored). It drops URL parameters, as ?debug skips the menu.
import { makePixelScreen } from './pixelscreen.js';
import { controlsPage, creditsPage } from './menupages.js';

const W = 400, H = 225, X = 24, TOP = 72, ROW = 34, LH = 11, PAGE_TOP = 38;
const PAGE_LINES = Math.floor((H - PAGE_TOP - 20) / LH);
const FG = '#e8e4d0', DIM = '#98a094', OFF = '#737a70', HOT = '#6cf08a', BAR = 'rgba(108, 240, 138, .14)';

export function toMenu() { location.replace(location.pathname); }

export function makeMenu(el, { onStart, onResume }) {
  const px = makePixelScreen(el, W, H);
  const cols = px.columns(W - 2 * X);

  const MENUS = {
    main: {
      title: { ru: 'ЧАЭС · БЛОК 4', en: 'Chernobyl Unit 4' },
      items: [
        { ru: '26 апреля 1986', en: '26 April 1986', run: () => onStart('night') },
        { ru: 'Песочница', en: 'Sandbox', off: { ru: 'В разработке', en: 'In development' },
          run: () => onStart('sandbox') },
        { ru: 'Управление', en: 'Controls', run: () => openPage('controls') },
        { ru: 'Авторы', en: 'Credits', run: () => openPage('credits') },
      ],
    },
    pause: {
      title: { ru: 'ПАУЗА', en: 'Paused' },
      items: [
        { ru: 'Продолжить', en: 'Resume', run: () => onResume() },
        { ru: 'Главное меню', en: 'Main menu', run: toMenu },
      ],
    },
  };
  const PAGES = {
    controls: { ru: 'УПРАВЛЕНИЕ', en: 'Controls', load: async () => controlsPage() },
    credits: { ru: 'АВТОРЫ', en: 'Credits', load: () => creditsPage(cols) },
  };
  let menu = null, sel = 0, page = null, lines = [], scroll = 0;

  function draw() {
    if (!menu) return;
    px.begin();
    if (page) drawPage(); else drawItems();
    px.end();
  }

  function drawItems() {
    px.text(menu.title.ru, X, 20, FG, 20);
    px.text(menu.title.en, X, 43, DIM);
    menu.items.forEach((it, i) => {
      const y = TOP + i * ROW, on = i === sel;
      if (on) { px.rect(X - 10, y - 3, 200, ROW - 3, BAR); px.rect(X - 10, y - 3, 2, ROW - 3, HOT); }
      px.text(it.ru, X, y, it.off ? OFF : on ? HOT : FG, 14);
      px.text(it.en, X, y + 16, it.off ? OFF : DIM);
      if (it.off) { px.text(it.off.ru, X + 120, y + 3, OFF); px.text(it.off.en, X + 120, y + 16, OFF); }
    });
  }

  const maxScroll = () => Math.max(0, lines.length - PAGE_LINES);
  function drawPage() {
    px.rect(X - 10, 8, W - 2 * X + 20, H - 12, 'rgba(0, 0, 0, .55)');
    px.text(`${page.ru} / ${page.en}`, X, 16, HOT, 12);
    lines.slice(scroll, scroll + PAGE_LINES).forEach((l, i) =>
      px.text(l.text, X, PAGE_TOP + i * LH, l.head ? HOT : l.dim ? DIM : FG));
    const more = maxScroll() ? '  Up/Down листать/scroll' : '';
    px.text(`[Esc] Назад / Back${more}`, X, H - 14, DIM);
  }

  async function openPage(name) {
    const p = page = PAGES[name];
    lines = []; scroll = 0;
    draw();
    const loaded = await p.load();
    if (page === p) { lines = loaded; draw(); }
  }
  function closePage() { page = null; draw(); }

  function move(step) {
    if (page) scroll = Math.min(maxScroll(), Math.max(0, scroll + step));
    else {
      const n = menu.items.length;
      do sel = (sel + step + n) % n; while (menu.items[sel].off);
    }
    draw();
  }
  function activate() {
    if (page) closePage();
    else if (!menu.items[sel].off) menu.items[sel].run();
  }

  addEventListener('keydown', (e) => {
    if (!menu) return;
    e.stopPropagation();
    if (e.code === 'ArrowUp') move(-1);
    else if (e.code === 'ArrowDown') move(1);
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) activate(); }
    else if (e.code === 'Escape') { if (page) closePage(); }
    else if (e.code !== 'Tab') return;
    e.preventDefault();
  }, true);

  // Index of the enabled item under the mouse, or -1.
  function itemAt(e) {
    const { x, y } = px.point(e), i = Math.floor((y - TOP + 3) / ROW);
    return x >= X - 10 && x <= X + 200 && menu.items[i] && !menu.items[i].off ? i : -1;
  }
  el.addEventListener('mousemove', (e) => {
    const i = page ? -1 : itemAt(e);
    el.style.cursor = page || i >= 0 ? 'pointer' : 'default';
    if (i >= 0 && i !== sel) { sel = i; draw(); }
  });
  el.addEventListener('click', (e) => {
    if (page) { closePage(); return; }
    const i = itemAt(e);
    if (i >= 0) { sel = i; draw(); activate(); }
  });
  el.addEventListener('wheel', (e) => { if (page) move(Math.sign(e.deltaY) * 3); }, { passive: true });

  return {
    open(name) { menu = MENUS[name]; sel = 0; page = null; el.classList.remove('hidden'); draw(); },
    close() { menu = null; el.classList.add('hidden'); },
  };
}
