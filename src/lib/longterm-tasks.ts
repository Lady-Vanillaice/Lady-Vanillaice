/**
 * Aufgaben-Tage für Langzeiterziehungen.
 *
 * Laut Seite /langzeiterziehung:
 *  - Basis:    1 Aufgabe pro Woche
 *  - Intensiv: 3 Aufgaben pro Woche
 *  - Premium:  5 Aufgaben pro Woche
 *
 * Die Wochentage sind ineinander verschachtelt (Basis ⊂ Intensiv ⊂ Premium).
 * So fallen die Aufgaben aller Kunden immer auf dieselben Tage und es gibt
 * nie mehr Arbeitstage als beim größten gebuchten Paket.
 */

// 0 = Sonntag, 1 = Montag … 6 = Samstag
const TASK_WEEKDAYS: Record<"Basis" | "Intensiv" | "Premium", number[]> = {
  Basis: [1], // Montag
  Intensiv: [1, 3, 5], // Mo, Mi, Fr
  Premium: [1, 2, 3, 4, 5], // Mo–Fr
};

const WEEKDAY_SHORT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

export function taskWeekdaysFor(paket: string): number[] {
  const p = paket.toLowerCase();
  if (p.includes("premium")) return TASK_WEEKDAYS.Premium;
  if (p.includes("intensiv")) return TASK_WEEKDAYS.Intensiv;
  return TASK_WEEKDAYS.Basis;
}

function addDays(iso: string, days: number) {
  const t = new Date(`${iso}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

function weekday(iso: string) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

/**
 * Alle Aufgaben-Tage einer Laufzeit: ab dem Tag nach der Zahlung bis
 * einschließlich zum letzten Tag vor „Laufzeit bis“.
 */
export function longtermTaskDates(paket: string, bezahltAm: string, bis: string): string[] {
  const days = taskWeekdaysFor(paket);
  const out: string[] = [];
  let d = addDays(bezahltAm, 1);
  let guard = 0;
  while (d < bis && guard++ < 800) {
    if (days.includes(weekday(d))) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

/** „Mo 07.12.“ */
export function formatTaskDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${WEEKDAY_SHORT[weekday(iso)]} ${d}.${m}.`;
}

export function berlinTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/* ---------- Bereits erledigte Aufgaben berücksichtigen ---------- */

const META_RE = /\[\[LVI_AUFGABEN:(\d+)@(\d{4}-\d{2}-\d{2})\]\]/;

/** Liest „X Aufgaben erledigt, Stand Datum“ aus der Kassenbuch-Notiz. */
export function parseTaskMeta(notiz: string | null | undefined): { done: number; stand: string } | null {
  const m = String(notiz ?? "").match(META_RE);
  return m ? { done: Number(m[1]), stand: m[2] } : null;
}

export function taskMetaLine(done: number, stand: string) {
  return `[[LVI_AUFGABEN:${Math.max(0, Math.round(done))}@${stand}]]`;
}

/** Startwerte vom 03.12.2026, solange im Admin noch nichts eingetragen ist. */
const STARTWERTE: Array<{ name: string; done: number; stand: string }> = [
  { name: "alexander", done: 2, stand: "2026-12-03" },
  { name: "sebastian", done: 1, stand: "2026-12-03" },
];

function weekdayDates(from: string, toExclusive: string, weekdays: number[]) {
  const out: string[] = [];
  let d = from;
  let guard = 0;
  while (d < toExclusive && guard++ < 800) {
    if (weekdays.includes(weekday(d))) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

export type TaskPlan = {
  /** Aufgaben für die ganze Laufzeit (erledigte + geplante) */
  total: number;
  /** schon erledigt (eingetragen + geplante Tage, die vorbei sind) */
  done: number;
  /** alle geplanten Tage (vergangene und kommende) */
  dates: string[];
  /** eingetragener Stand, falls vorhanden */
  meta: { done: number; stand: string } | null;
};

/**
 * Plant die Aufgaben-Tage. Ohne eingetragenen Stand: feste Wochentage ab Zahlung.
 * Mit Stand („2 erledigt am 03.12.“): ab dem Folgetag im Paket-Rhythmus bis
 * Laufzeit-Ende weiter; die erledigten Aufgaben werden mitgezählt.
 */
export function planLongtermTasks(
  c: { kunde: string; paket: string; bezahltAm: string; bis: string; notiz?: string | null; meta?: { done: number; stand: string } | null },
  todayKey: string,
): TaskPlan {
  const weekdays = taskWeekdaysFor(c.paket);
  let meta = c.meta ?? parseTaskMeta(c.notiz);
  if (!meta) {
    const name = c.kunde.trim().toLowerCase();
    const sw = STARTWERTE.find((s) => name.includes(s.name) && c.bis > s.stand);
    if (sw) meta = { done: sw.done, stand: sw.stand };
  }
  if (!meta) {
    const dates = longtermTaskDates(c.paket, c.bezahltAm, c.bis);
    return { total: dates.length, done: dates.filter((d) => d < todayKey).length, dates, meta: null };
  }
  // Ab dem Tag nach dem Stand im festen Paket-Rhythmus weiter (Tage bleiben bei allen Kunden gleich).
  const from = addDays(meta.stand > c.bezahltAm ? meta.stand : c.bezahltAm, 1);
  const dates = weekdayDates(from, c.bis, weekdays);
  return { total: meta.done + dates.length, done: meta.done + dates.filter((d) => d < todayKey).length, dates, meta };
}
