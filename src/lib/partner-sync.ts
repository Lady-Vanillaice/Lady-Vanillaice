// Reine Rechen-Funktionen für den Abgleich mit dem Kalender von Jolie Berrie.
// Kein Datenbank-Zugriff – dadurch leicht zu testen.

export const PARTNER_NAME = "Jolie Berrie";
export const PARTNER_KEYWORD = "jolie";
/** Platzhalter, solange der Name eines Kunden von Jolie noch fehlt. */
export const AUTO_NAME = "Kunde von Jolie";
/**
 * Zeile in der Admin-Notiz, solange die Chefin ihren Betrag noch nicht eingetragen und den
 * übertragenen Termin nicht bestätigt hat (Wunsch 25.12.2026). Die Zeit ist trotzdem schon belegt.
 */
export const CONFIRM_LINE = "Jolie-Bestätigung: offen";
export const isAwaitingConfirmation = (note?: string | null) => (note ?? "").split("\n").some((line) => line.trim() === CONFIRM_LINE);

/** Eigener Termin von Jolie an einem gemeinsamen Tag. frei = die Chefin hat dann selbst nichts. */
export type PartnerSingle = { dayKey: string; startMs: number; endMs: number; sicher: boolean; frei: boolean };
export type PartnerAppointment = { key: string; dayKey: string; startMs: number; endMs: number };

/** Berliner Tag + Stunden (z. B. 19.5 = 19:30, 25 = 01:00 am Folgetag) → Zeitpunkt. */
export function berlinTimeToMs(dayKey: string, hours: number): number {
  const [y = 0, m = 1, d = 1] = dayKey.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d) + Math.round(hours * 60) * 60_000;
  const offsetAt = (ms: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Berlin", hourCycle: "h23", year: "numeric", month: "numeric",
        day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
      }).formatToParts(new Date(ms)).map((part) => [part.type, Number(part.value)]),
    ) as Record<string, number>;
    return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) - ms;
  };
  const first = wall - offsetAt(wall);
  return wall - offsetAt(first);
}

export function berlinDay(ms: number): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(ms));
}

/**
 * Liest aus Jolies öffentlichen Kalenderdaten die bestätigten Termine an gemeinsamen
 * Tagen (dort als Duo-Tag mit Lady Vanilla Ice oder hier als Duo-Tag mit Jolie).
 * Ob Single oder Duo, steht dort nicht. Nur „gebucht“ zählt:
 * „belegt“ und „kalender“ sind Sperrzeiten, keine bestätigten Kundentermine.
 * Gibt null zurück, wenn die Daten nicht wie erwartet aussehen.
 */
export function parsePartnerCalendar(raw: unknown, nowMs: number, jointDays: Iterable<string> = []): PartnerAppointment[] | null {
  const site = raw as { termine?: unknown; gebucht?: unknown } | null;
  if (!site || typeof site !== "object" || !Array.isArray(site.termine) || site.termine.length === 0) return null;
  // PHP schreibt ein leeres Objekt als leere Liste.
  const booked = Array.isArray(site.gebucht) && site.gebucht.length === 0 ? {} : site.gebucht;
  if (!booked || typeof booked !== "object" || Array.isArray(booked)) return null;

  const duoDays = new Set<string>(jointDays);
  for (const day of site.termine as Array<{ datum?: unknown; raum?: unknown }>) {
    if (typeof day?.datum !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day.datum)) continue;
    if (typeof day.raum === "string" && /vanill?a/i.test(day.raum)) duoDays.add(day.datum);
  }

  const out = new Map<string, PartnerAppointment>();
  for (const [dayKey, ranges] of Object.entries(booked as Record<string, unknown>)) {
    if (!duoDays.has(dayKey) || !Array.isArray(ranges)) continue;
    for (const range of ranges as Array<{ von?: unknown; bis?: unknown }>) {
      const von = Number(range?.von);
      let bis = Number(range?.bis);
      if (!Number.isFinite(von) || !Number.isFinite(bis) || von < 0 || von >= 30) continue;
      if (bis <= von) bis += 24;
      if (bis - von < 0.25 || bis - von > 12) continue;
      const startMs = berlinTimeToMs(dayKey, von);
      const endMs = berlinTimeToMs(dayKey, bis);
      if (startMs <= nowMs) continue;
      const key = `${dayKey}|${von}|${bis}`;
      out.set(key, { key, dayKey, startMs, endMs });
    }
  }
  return [...out.values()].sort((a, b) => a.startMs - b.startMs);
}
