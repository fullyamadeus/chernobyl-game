// The reading check shared by job-sheet readings and the shift logbook (DESIGN §11):
// a typed value is right when within ±5 % of the timeline value (or ±0.05 near zero).
export function parseReading(text) {
  const v = parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

export const readingOk = (typed, actual) => Math.abs(typed - actual) <= 0.05 * Math.max(Math.abs(actual), 1);
