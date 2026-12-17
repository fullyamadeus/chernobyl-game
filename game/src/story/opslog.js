// Shift operations logbook on the supervisor desk (hidden sequence S3). Opens in the document
// reader with a number entry: the player writes reactor power read off the SIUR meter.
// Uses the job-sheet reading check (reading.js). Every entry stays in the book; onCorrect(t)
// runs for one within ±5 % of P at any moment of the last WINDOW sim s: the meter is ~8 m
// away and P keeps drifting after the collapse (design choice, tune in playtests).
import { clockString } from '../clock.js';
import { parseReading, readingOk } from '../reading.js';

const WINDOW = 90;
const ORG = { ru: 'ЧЕРНОБЫЛЬСКАЯ АЭС · БЛОК 4', en: 'CHERNOBYL NPP · UNIT 4' };

export function makeOpsLog({ interact, docs, spot, sample, clockStart, getT, onCorrect }) {
  const lines = [];
  const page = (l) => ({
    org: ORG[l],
    title: l === 'ru' ? 'ОПЕРАТИВНЫЙ ЖУРНАЛ НСБ' : 'SHIFT OPERATIONS LOGBOOK',
    meta: l === 'ru' ? 'смена № 5 · 25–26.04.1986 · новый журнал' : 'shift 5 · 25–26.04.1986 · new logbook',
    body: [l === 'ru' ? 'Смену принял.' : 'Shift taken over.', ...lines.map((x) => `* ${x.clock}  N = ${x.typed} ${l === 'ru' ? 'МВт' : 'MW'}`)].join('\n'),
    sign: '', stamp: '',
  });
  const doc = {
    label: { ru: 'Оперативный журнал НСБ', en: 'Shift operations logbook' },
    get ru() { return page('ru'); },
    get en() { return page('en'); },
    entry: {
      prompt: { ru: 'Мощность реактора, МВт', en: 'Reactor power, MW' },
      submit(text) {
        const typed = parseReading(text);
        if (typed === null) return false;
        const t = getT();
        lines.push({ typed, clock: clockString(clockStart + t).slice(0, 5) });
        let lo = Infinity, hi = -Infinity;          // P is continuous: the range was on the meter
        for (let dt = 0; dt <= WINDOW; dt++) {
          const p = sample('P', t - dt);
          lo = Math.min(lo, p); hi = Math.max(hi, p);
        }
        if (readingOk(typed, Math.min(hi, Math.max(lo, typed)))) onCorrect(t);
        return true;
      },
    },
  };
  interact.addSpot(spot, doc.label, () => docs.open(doc));
}
