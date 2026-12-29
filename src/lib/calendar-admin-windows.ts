/**
 * Hilfen für Admin > Kalender > Zeitfenster: was ist noch frei, was ist ein
 * Überbleibsel, und welche Zeitfenster dürfen verbunden werden.
 */
export type AdminWindow = { id: string; starts_at: string; ends_at: string; is_hidden?: boolean };
export type Range = { s: number; e: number };

const ms = (value: string) => new Date(value).getTime();
const MIN_FREE_MS = 30 * 60_000;

/** Unsichtbarer Rest eines abgesagten Termins, dessen Zeit schon in einem sichtbaren Zeitfenster steckt. */
export function isCoveredLeftover(slot: AdminWindow, open: AdminWindow[]) {
  return (
    Boolean(slot.is_hidden) &&
    open.some(
      (other) =>
        other.id !== slot.id &&
        !other.is_hidden &&
        ms(other.starts_at) <= ms(slot.starts_at) &&
        ms(other.ends_at) >= ms(slot.ends_at),
    )
  );
}

/** Freie Teile eines Zeitfensters (ab 30 Min.), Termine abgezogen. */
export function freeParts(slot: Pick<AdminWindow, "starts_at" | "ends_at">, busy: Range[]): Range[] {
  const end = ms(slot.ends_at);
  let cursor = ms(slot.starts_at);
  const parts: Range[] = [];
  for (const range of [...busy].sort((a, b) => a.s - b.s)) {
    if (range.e <= cursor || range.s >= end) continue;
    if (range.s - cursor >= MIN_FREE_MS) parts.push({ s: cursor, e: range.s });
    cursor = Math.max(cursor, range.e);
  }
  if (end - cursor >= MIN_FREE_MS) parts.push({ s: cursor, e: end });
  return parts;
}

/**
 * Gruppen, die verbunden werden können. Liegt in der Lücke ein gesperrtes
 * Zeitfenster (von Hand belegt oder unsichtbar), wird nicht darüber hinweg
 * verbunden, sonst wäre diese Zeit plötzlich buchbar.
 */
export function mergeRuns<T extends AdminWindow>(slots: T[], blockers: AdminWindow[]): T[][] {
  const runs: Array<{ end: number; slots: T[] }> = [];
  for (const slot of [...slots].sort((a, b) => ms(a.starts_at) - ms(b.starts_at))) {
    const run = runs[runs.length - 1];
    const blocked =
      run && blockers.some((b) => ms(b.starts_at) < ms(slot.starts_at) && ms(b.ends_at) > run.end);
    if (run && !blocked) {
      run.slots.push(slot);
      run.end = Math.max(run.end, ms(slot.ends_at));
    } else {
      runs.push({ end: ms(slot.ends_at), slots: [slot] });
    }
  }
  return runs.map((run) => run.slots).filter((run) => run.length > 1);
}

/** Das längste Zeitfenster gibt beim Verbinden Studio, Art und Mindestbuchung vor. */
export function mergeBase<T extends Pick<AdminWindow, "starts_at" | "ends_at">>(slots: T[]): T {
  return slots.reduce((best, slot) =>
    ms(slot.ends_at) - ms(slot.starts_at) > ms(best.ends_at) - ms(best.starts_at) ? slot : best,
  );
}
