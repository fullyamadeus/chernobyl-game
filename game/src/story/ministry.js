// Line key "ДЕЖ. МИНЭНЕРГО" (Ministry duty officer) by the supervisor's black phone
// (hidden sequence S4). Every press sounds the same unless it completes the step
// (onPress returns true): then the player's short report plays.
import { cues } from '../cues.js';

const NO_ANSWER = { ru: 'Линия «ДЕЖ. МИНЭНЕРГО»: гудки.', en: 'Ministry duty officer line: ringing.' };
const REPORT = {
  ru: '— Дежурный Минэнерго. — Докладываю, БЩУ-4 ЧАЭС: программа испытаний не согласована, САОР отключена, мощность провалилась. — Принято. Ждите.',
  en: '— Ministry duty officer. — Reporting from Chernobyl unit 4 control room: the test program is not approved, the ECCS is off, power has collapsed. — Noted. Stand by.',
};

export function makeMinistryLine({ interact, hud, spot, onPress }) {
  const key = interact.addSpot(spot, { ru: 'Линия «ДЕЖ. МИНЭНЕРГО»', en: 'Line key: Ministry duty officer' }, () => {
    cues.emit('line.key', key);
    if (onPress()) { hud.say(REPORT, 9); cues.emit('line', null, { seconds: 9 }); }
    else hud.say(NO_ANSWER, 2);
  });
}
