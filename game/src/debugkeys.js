// Debug keys, only with ?debug=1: N = next segment, ] = speed x10, [ = speed x1.
// onJump() is called after a skip so systems can catch up.
import { ui } from './ui.js';

export function makeDebugKeys(playback, onJump) {
  addEventListener('keydown', (e) => {
    if (!ui.free) return;
    if (e.code === 'KeyN') { playback.skipSegment(); onJump(); }
    if (e.code === 'BracketRight') playback.speed = 10;
    if (e.code === 'BracketLeft') playback.speed = 1;
  });
}
