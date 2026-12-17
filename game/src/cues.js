// Named game actions for the audio (DESIGN §7): game code emits, audio/sounds.js maps them to
// sounds. `at` is an Object3D or {x, y, z} for positional sounds, or nothing.
const subs = [];

export const cues = {
  emit(name, at) { for (const f of subs) f(name, at); },
  on(f) { subs.push(f); },
};
