// Main menu and pause screen (DESIGN §16), in pixel text over the scene. Mouse, or arrows +
// Enter. While open it takes every key before the game's handlers see it. It only draws when
// something changes; main.js renders the room behind the main menu once.
// open('start' | 'main' | 'pause'), close(). onStart(modeId) starts a mode, onResume() resumes.
// 'start' is "press any key": the input calls onWake() (sound may run now) and opens 'main'.
// Only 'main' has sounds (cues menu.move / menu.select / menu.off) and lets M through to the
// mute; in 'pause' the audio context is suspended.
// toMenu() is the only way back to the menu: a page load, so every run starts from freshly
// built state (only the diary is stored). It drops URL parameters, as ?debug skips the menu.
import { makePixelScreen } from './pixelscreen.js';
import { cues } from '../cues.js';
import { controlsPage, creditsPage } from './menupages.js';

const W = 400, H = 225, X = 24, TOP = 72, ROW = 34, LH = 11, PAGE_TOP = 38;
const PAGE_LINES = Math.floor((H - PAGE_TOP - 20) / LH);
const FG = '#e8e4d0', DIM = '#98a094', OFF = '#737a70', HOT = '#6cf08a', BAR = 'rgba(108, 240, 138, .14)';

export function toMenu() { location.replace(location.pathname); }

export function makeMenu(el, { onWake, onStart, onResume }) {
  const px = makePixelScreen(el, W, H);
  const cols = px.columns(W - 2 * X);

  const MENUS = {
    start: {
      title: { ru: 'ЧАЭС · БЛОК 4', en: 'Chernobyl Unit 4' },
      prompt: { ru: 'Нажмите любую клавишу', en: 'Press any key' },
      items: [],
    },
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
  let menu = null, sel = 0, page = null, lines = [], scroll = 0, wakeKey = null;
  const cue = (name) => { if (menu === MENUS.main) cues.emit(name); };

  function draw() {
    if (!menu) return;
    px.begin();
    if (page) drawPage(); else drawItems();
    px.end();
  }

  function drawItems() {
    px.text(menu.title.ru, X, 20, FG, 20);
    px.text(menu.title.en, X, 43, DIM);
    if (menu.prompt) { px.text(menu.prompt.ru, X, TOP, HOT, 14); px.text(menu.prompt.en, X, TOP + 16, DIM); }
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

  function open(name) { menu = MENUS[name]; sel = 0; page = null; el.classList.remove('hidden'); draw(); }
  // Leaves the start screen, unless the browser doesn't count the input as one (Esc).
  function wake() {
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    onWake();
    open('main');
  }

  function select(i) {
    if (i === sel) return;
    sel = i;
    cue('menu.move');
    draw();
  }
  function move(step) {
    if (page) { scroll = Math.min(maxScroll(), Math.max(0, scroll + step)); draw(); return; }
    const n = menu.items.length;
    let i = sel;
    do i = (i + step + n) % n; while (menu.items[i].off);
    select(i);
  }
  function activate() {
    if (page) closePage();
    else { cue('menu.select'); menu.items[sel].run(); }
  }

  addEventListener('keydown', (e) => {
    if (!menu) return;
    const held = e.repeat && e.code === wakeKey;   // the start screen's key, not released yet
    if (menu === MENUS.main && e.code === 'KeyM' && !held) return;
    e.stopPropagation();
    if (menu === MENUS.start) { wakeKey = e.code; wake(); return; }
    if (held) return;
    wakeKey = null;
    if (e.code === 'ArrowUp') move(-1);
    else if (e.code === 'ArrowDown') move(1);
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (!e.repeat) activate(); }
    else if (e.code === 'Escape') { if (page) closePage(); }
    else if (e.code !== 'Tab') return;
    e.preventDefault();
  }, true);

  // Index of the item under the mouse, or -1.
  function itemAt(e) {
    const { x, y } = px.point(e), i = Math.floor((y - TOP + 3) / ROW);
    return x >= X - 10 && x <= X + 200 && menu.items[i] ? i : -1;
  }
  el.addEventListener('mousemove', (e) => {
    const i = page ? -1 : itemAt(e), on = i >= 0 && !menu.items[i].off;
    el.style.cursor = page || on || menu === MENUS.start ? 'pointer' : 'default';
    if (on) select(i);
  });
  el.addEventListener('click', (e) => {
    if (menu === MENUS.start) { wake(); return; }
    if (page) { closePage(); return; }
    const i = itemAt(e);
    if (i < 0) return;
    if (menu.items[i].off) { cue('menu.off'); return; }
    sel = i; draw(); activate();
  });
  el.addEventListener('wheel', (e) => { if (page) move(Math.sign(e.deltaY) * 3); }, { passive: true });

  return {
    open,
    close() { menu = null; el.classList.add('hidden'); },
  };
}
