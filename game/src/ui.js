// Who owns the keyboard and mouse: null = the game, 'doc' = a document is open,
// 'journal' = the diary is open (it takes every key). Game key handlers check ui.free.
const subs = [];

export const ui = {
  mode: null,
  get free() { return this.mode === null; },
  set(mode) { this.mode = mode; for (const f of subs) f(mode); },
  onChange(f) { subs.push(f); },
};
