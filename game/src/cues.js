// Named game actions for the audio (DESIGN §7): game code emits, audio/sounds.js maps them to
// sounds. `at` is an Object3D or {x, y, z} for positional sounds, or nothing; `info` carries
// extra data ('line': { seconds }, 'ending.fade': { id }).
const subs = [];

export const cues = {
  emit(name, at, info) { for (const f of subs) f(name, at, info); },
  on(f) { subs.push(f); },
};
