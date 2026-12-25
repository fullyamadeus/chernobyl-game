// Line key "ДЕЖ. МИНЭНЕРГО" (Ministry duty officer) by the supervisor's black phone
// (hidden sequence S4). Every press sounds the same unless it completes the step
// (onPress returns true): then the short exchange plays on the phone (audio/voice/lines.json):
// the officer answers, the player's report (subtitles only, the player never speaks), the
// officer acknowledges.
import { cues } from '../cues.js';

const NO_ANSWER = { ru: 'Линия «ДЕЖ. МИНЭНЕРГО»: гудки.', en: 'Ministry duty officer line: ringing.' };
const REPORT = ['ministry_hello', 'ministry_report', 'ministry_ack'];

export function makeMinistryLine({ interact, hud, spot, onPress }) {
  const key = interact.addSpot(spot, { ru: 'Линия «ДЕЖ. МИНЭНЕРГО»', en: 'Line key: Ministry duty officer' }, () => {
    cues.emit('line.key', key);
    if (onPress()) for (const id of REPORT) cues.say(id, 'phone');
    else hud.say(NO_ANSWER, 2);
  });
}
