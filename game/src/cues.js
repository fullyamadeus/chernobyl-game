// Named game actions for the audio (DESIGN §7): game code emits, audio/sounds.js maps them to
// sounds. `at` is an Object3D or {x, y, z} for positional sounds, or nothing; `info` carries
// extra data ('ending.fade': { id }). say(id, via) plays a voice line (audio/voice/lines.json)
// on 'phone' or 'intercom' and returns a promise that resolves when it ends.
const subs = [];

export const cues = {
  emit(name, at, info) { for (const f of subs) f(name, at, info); },
  on(f) { subs.push(f); },
  say(id, via = 'phone') { return new Promise((done) => this.emit('voice', null, { id, via, done })); },
};
