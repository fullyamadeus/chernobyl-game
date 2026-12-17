// The player's paperwork, wired together: readable documents, the job sheet and its tasks,
// and the diary on the SKALA terminal. Returns update(simT, realNow) for the main loop.
import { makeHud } from './hud.js';
import { makeDocView } from './docview.js';
import { addDocumentSpots } from './hotspots.js';
import { makeTasks } from './tasks.js';
import { makeJobSheet } from './jobsheet.js';
import { makeJournal } from './journal.js';
import { clockString } from './clock.js';

export function makePaperwork({ scene, interact, props, skalaScreen, times, sample, clockStart, getT }) {
  const $ = (id) => document.getElementById(id);
  const hud = makeHud($('subtitle'));
  const docs = makeDocView($('doc'), interact);
  addDocumentSpots(props.spots, interact, docs, hud);
  const tasks = makeTasks({ times, sample, clockStart, scene, interact, hud, docs, props });
  const sheet = makeJobSheet($('jobsheet'), tasks, clockStart);
  const journal = makeJournal($('journal'), () => clockString(clockStart + getT()).slice(0, 5));
  interact.register(skalaScreen, { ru: 'Терминал СКАЛА — дневник', en: 'SKALA terminal: diary' },
    () => journal.open());

  let sinceSheet = 0;
  return {
    tasks,
    journal,
    hud,
    docs,
    update(simT, realNow, dt) {
      tasks.update(simT, realNow);
      hud.update(realNow * 1000);
      journal.update(realNow);
      if ((sinceSheet += dt) > 0.25) { sinceSheet = 0; sheet.update(); }
    },
  };
}
