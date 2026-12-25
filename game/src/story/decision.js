// Decision scene (DESIGN §6), opened by start() after step S4. Two calls on the supervisor's
// red phone, one after the other: the First Department, then the player's department head.
//   wait     RING_DELAY real s at DECISION_RATE
//   ring 1   up to ANSWER_WINDOW real s; picked up -> phone chain, else the intercom variant
//   talk 1   until the line ends
//   gap      CALL_GAP real s
//   ring 2, talk 2   as call 1
//   done     back to DECISION_RATE; only now can AZ-5 unlock (`done`)
// From the first ring of call 1 until call 2 ends playback runs at 1×. close() ends the
// window (AZ-5 pressed, or the last safe scenario time passed): normal speed, except that
// calls already under way finish at 1×. Opened after the window (start(now, false)): the calls
// still come, at normal speed. All times are play time (realNow stops while paused); lines
// end on the audio clock.
import { cues } from '../cues.js';

export const DECISION_RATE = 4;          // tuned in playtests
const RING_DELAY = 10, ANSWER_WINDOW = 20, CALL_GAP = 10;

// audio/voice/lines.json; `_ic` on the intercom.
const CALLS = ['decision_first_dept', 'decision_dept_head'];

export function makeDecision({ playback, tension }) {
  let state = 'idle';            // idle | wait | ring | talk | gap | done
  let call = 0, at = 0, now = 0;
  let windowOpen = false, oneX = false;

  // Playback rate and tension for the current state; called only on changes, so it never
  // overrides the slow motion after an AZ-5 press.
  function apply() {
    playback.rate = oneX ? 1 : windowOpen ? DECISION_RATE : null;
    tension.decision = oneX || windowOpen;
  }

  function ring() {
    state = 'ring'; at = now;
    if (call === 0 && windowOpen) { oneX = true; apply(); }
  }

  async function talk(via) {
    state = 'talk';
    const id = CALLS[call];
    await cues.say(via === 'phone' ? id : `${id}_ic`, via);
    if (++call < CALLS.length) { state = 'gap'; at = now + CALL_GAP; return; }
    state = 'done';
    if (oneX) { oneX = false; apply(); }
  }

  return {
    get open() { return windowOpen; },
    get ringing() { return state === 'ring'; },
    get done() { return state === 'done'; },
    get state() { return state; },               // debug
    // inWindow: false when S4 came after the last safe window (no 4×, no 1×).
    start(realNow, inWindow = true) {
      if (state !== 'idle') return;
      now = realNow; state = 'wait'; at = now + RING_DELAY;
      windowOpen = inWindow;
      apply();
    },
    close() {
      if (!windowOpen) return;
      windowOpen = false;
      apply();
    },
    // The red phone's E (tasks.hooks.phone): true when it answered a call.
    pickUp() {
      if (state !== 'ring') return false;
      talk('phone');
      return true;
    },
    update(realNow) {
      now = realNow;
      if ((state === 'wait' || state === 'gap') && now >= at) ring();
      else if (state === 'ring' && now >= at + ANSWER_WINDOW) talk('intercom');
    },
  };
}
