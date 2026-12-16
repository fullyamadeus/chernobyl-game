// Diary storage in the browser's localStorage, so entries survive restarts.
// Storage is per browser and per address (localhost:8000 and 127.0.0.1:8000 are separate).
// If storage is blocked (private mode, disabled), entries live only until the tab closes.
const KEY = 'chernobyl-unit4.journal.v1';
const MAX_CHARS = 6000;

export function makeJournalStore() {
  let entries = [], persistent = true;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) entries = parsed.filter((e) => e && typeof e.text === 'string');
  } catch { persistent = false; }

  function save() {
    if (!persistent) return;
    try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch { persistent = false; }
  }

  return {
    MAX_CHARS,
    get entries() { return entries; },      // oldest first
    get persistent() { return persistent; },
    create(clock) {
      const e = { id: Date.now(), written: new Date().toISOString(), clock, text: '' };
      entries.push(e);
      return e;
    },
    update(entry, text) { entry.text = text.slice(0, MAX_CHARS); save(); },
  };
}
