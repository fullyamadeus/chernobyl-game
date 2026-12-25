// The three endings (DESIGN §6). trigger(id, info) starts one:
//   historical / silence: right away (the main timeline has reached the explosion);
//   saved: info.pressReal, info.pressClock; DOOR_AFTER real s after the press the back door
//   swings open, FADE_AFTER s after that the fade starts.
// Each: 2 s fade to black, the ending message, the player's test log (DESIGN §11), text cards.
// Space / Enter / E / click turns the screens; the last one returns to the main menu.
import { ui } from '../ui.js';
import { cues } from '../cues.js';
import { toMenu } from '../ui/menu.js';

const FADE = 2, DOOR_AFTER = 20, FADE_AFTER = 3, RESTART_FADE = 1;
const doorSubs = [];

// Hook for milestone 4b (the two agents walk in): fn({ realNow }) runs when the door opens.
export function onSavedDoorOpen(fn) { doorSubs.push(fn); }

const HISTORY_CARDS = [
  { ru: 'В ночь на 26 апреля 1986 года реактор 4-го блока Чернобыльской АЭС был разрушен.',
    en: 'In the night of 26 April 1986, reactor 4 of the Chernobyl nuclear power plant was destroyed.' },
  { ru: 'Двое работников станции погибли в ту ночь. 28 пожарных и работников станции умерли от острой лучевой болезни в следующие месяцы.',
    en: 'Two plant workers died that night. 28 firefighters and plant staff died of acute radiation sickness in the months that followed.' },
  { ru: 'Припять, город примерно на 49 000 жителей, эвакуировали 27 апреля. Зона отчуждения вокруг станции существует до сих пор.',
    en: 'Pripyat, a town of about 49,000 people, was evacuated on 27 April. The exclusion zone around the plant is still in place.' },
  { ru: 'После аварии на всех реакторах РБМК изменили стержни СУЗ и правила эксплуатации.',
    en: 'After the accident, the control rods and the operating rules of every RBMK reactor were changed.' },
];
const SAVED_CARD = {
  ru: 'Эта концовка — вымысел. Заглушить реактор было обязанностью оператора, а не изменой. Дефект концов стержней проявился ещё в 1983 году и оставался во всех реакторах РБМК.',
  en: 'This ending is fiction. Shutting the reactor down was an operator\'s duty, not treason. The flaw in the rod tips had already shown up in 1983 and was still in every RBMK reactor.',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pair = ({ ru, en }) => `<div class="ru">${esc(ru)}</div><div class="en">${esc(en)}</div>`;

function testLogHtml(tasks) {
  const rows = tasks.tasks.filter((x) => x.kind === 'reading').map((x) => {
    const log = tasks.testLog.find((l) => l.id === x.id);
    const v = log
      ? `${log.clock.slice(0, 5)}  ${log.typed}  ${log.ok ? '✓' : `✗ (${+log.actual.toFixed(1)})`}`
      : '—  не записано / not logged';
    return `<tr><td>${esc(x.title.ru)}<br><small>${esc(x.title.en)}</small></td><td>${esc(v)}</td></tr>`;
  }).join('');
  return `<div class="ru">ЖУРНАЛ ИСПЫТАНИЙ</div><div class="en">Test log</div><table>${rows}</table>`;
}

export function makeEndings({ el, door, tasks, explosionClock }) {
  let id = null, saved = null, screens = [], at = -1;

  function show(i) {
    at = i;
    el.innerHTML = `<div class="screen">${screens[i]}</div><div class="keys">` +
      (i < screens.length - 1 ? '[Space]' : 'Главное меню / Main menu [Space]') + '</div>';
  }

  function next() {
    if (at < 0) return;
    if (at < screens.length - 1) { show(at + 1); return; }
    at = -1;                                     // ignore further keys while the song fades
    cues.emit('ending.restart', null, { seconds: RESTART_FADE });
    setTimeout(toMenu, RESTART_FADE * 1000);
  }

  function fade() {
    cues.emit('ending.fade', null, { id });
    ui.set('ending');
    el.classList.remove('hidden');
    requestAnimationFrame(() => el.classList.add('black'));
    setTimeout(() => show(0), FADE * 1000);
  }

  addEventListener('keydown', (e) => {
    if (ui.mode === 'ending' && ['Space', 'Enter', 'KeyE'].includes(e.code)) next();
  });
  el.addEventListener('click', next);

  return {
    get id() { return id; },
    trigger(which, info = {}) {
      if (id) return;
      id = which;
      const message = {
        historical: { ru: `26.04.1986, ${explosionClock}`, en: '' },
        silence: { ru: 'Вы знали.', en: 'You knew.' },
        saved: {
          ru: `Реактор остановлен в ${info.pressClock}. Испытание отложено. Вас больше никто не видел.`,
          en: `The reactor was shut down at ${info.pressClock}. The test was postponed. No one saw you again.`,
        },
      }[which];
      const cards = which === 'saved' ? [SAVED_CARD] : HISTORY_CARDS;
      screens = [`<div class="message">${pair(message)}</div>`, testLogHtml(tasks), ...cards.map(pair)];
      if (which === 'saved') saved = { pressReal: info.pressReal, door: false, fade: false };
      else fade();
    },
    update(realNow) {
      if (!saved) return;
      door.update(realNow);
      const since = realNow - saved.pressReal;
      if (!saved.door && since >= DOOR_AFTER) {
        saved.door = true;
        door.open(realNow);
        for (const f of doorSubs) f({ realNow });
      }
      if (!saved.fade && since >= DOOR_AFTER + FADE_AFTER) { saved.fade = true; fade(); }
    },
  };
}
