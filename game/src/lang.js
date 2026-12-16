// Display language for the event log and documents. L toggles (see eventlog.js).
const subs = [];

export const lang = {
  current: 'ru',
  toggle() { this.current = this.current === 'ru' ? 'en' : 'ru'; for (const f of subs) f(this.current); },
  onChange(f) { subs.push(f); },
  pick(obj) { return obj[this.current] ?? obj.ru; },
};
