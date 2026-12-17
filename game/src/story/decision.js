// Decision scene (DESIGN §6), opened by start() after step S4. RING_DELAY real s later the
// supervisor's red phone rings; picking it up plays two lines in the current log language.
// Unanswered for ANSWER_WINDOW real s, they play over the intercom. While open: playback at
// DECISION_RATE sim s per real s, tension base 2. close() ends it (AZ-5 pressed or the last
// safe scenario time passed) and returns playback to the schedule.
import { lang } from '../lang.js';
import { cues } from '../cues.js';

export const DECISION_RATE = 4;          // tuned in playtests
const RING_DELAY = 10, ANSWER_WINDOW = 20;

const LINES = [
  {
    who: { ru: 'Первый отдел', en: 'First Department' },
    ru: '«Товарищ, говорит первый отдел. Сорвёте испытание — это будет расценено как измена. Вашего имени не останется ни в одном документе. Никто не вспомнит, что вы здесь работали. Подумайте, что вы делаете.»',
    en: '"Comrade, this is the First Department. Stop this test and it will be treated as treason. Your name will not remain on a single document. No one will remember you ever worked here. Think about what you are doing."',
    seconds: 11,
  },
  {
    who: { ru: 'Начальник отдела, Донтехэнерго', en: 'Department head, Dontekhenergo' },
    ru: '«Слушай. Пройдёт сегодня испытание — к маю будешь старшим инженером. Квартира в Киеве. Не ломай себе жизнь из-за пары стержней.»',
    en: '"Listen. If the test goes through tonight, you\'re senior engineer by May. An apartment in Kyiv. Don\'t wreck your life over a few rods."',
    seconds: 8,
  },
];

export function makeDecision({ playback, tension, hud }) {
  let state = 'idle';            // idle | waiting | ringing | talking | done
  let ringAt = 0, lineAt = 0, line = 0, via = 'phone', open = false, now = 0;

  function say(i) {
    const l = LINES[i];
    const how = via === 'phone' ? { ru: 'Телефон', en: 'Phone' } : { ru: 'Интерком', en: 'Intercom' };
    hud.say({ ru: `${lang.pick(how)}, ${lang.pick(l.who)}: ${lang.pick(l)}`, en: '' }, l.seconds);
    lineAt = now + l.seconds;
    cues.emit('line', null, { seconds: l.seconds });
  }

  function talk(how) { via = how; state = 'talking'; line = 0; say(0); }

  return {
    get open() { return open; },
    get ringing() { return state === 'ringing'; },
    start(realNow) {
      if (state !== 'idle') return;
      state = 'waiting'; ringAt = realNow + RING_DELAY;
      open = true; playback.rate = DECISION_RATE; tension.decision = true;
    },
    close() {
      if (!open) return;
      open = false; playback.rate = null; tension.decision = false;
    },
    // The red phone's E (tasks.hooks.phone): true when it answered this call.
    pickUp() {
      if (state !== 'ringing') return false;
      talk('phone');
      return true;
    },
    update(realNow) {
      now = realNow;
      if (state === 'waiting' && now >= ringAt) state = 'ringing';
      else if (state === 'ringing' && now >= ringAt + ANSWER_WINDOW) talk('intercom');
      else if (state === 'talking' && now >= lineAt) {
        if (++line < LINES.length) say(line); else state = 'done';
      }
    },
  };
}
