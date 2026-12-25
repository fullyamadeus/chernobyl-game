// Decision scene (DESIGN §6), opened by start() after step S4. RING_DELAY real s later the
// supervisor's red phone rings; picking it up plays two voice lines (First Department, then
// the department head). Unanswered for ANSWER_WINDOW real s, their "БЩУ-4, …" variants play
// over the intercom. While open: playback at DECISION_RATE sim s per real s, tension base 2.
// close() ends it (AZ-5 pressed or the last safe scenario time passed) and returns playback
// to the schedule.
import { cues } from '../cues.js';

export const DECISION_RATE = 4;          // tuned in playtests
const RING_DELAY = 10, ANSWER_WINDOW = 20;

const LINES = ['decision1', 'decision2'];   // audio/voice/lines.json; `_ic` on the intercom

export function makeDecision({ playback, tension }) {
  let state = 'idle';            // idle | waiting | ringing | talking | done
  let ringAt = 0, open = false, now = 0;

  async function talk(via) {
    state = 'talking';
    for (const id of LINES) await cues.say(via === 'phone' ? id : `${id}_ic`, via);
    state = 'done';
  }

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
    },
  };
}
