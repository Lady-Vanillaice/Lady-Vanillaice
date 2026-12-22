/** Kalendertag in Berlin als yyyy-MM-dd. */
export function berlinDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/** Tag (yyyy-MM-dd) um n Tage verschieben. */
export function addDaysToKey(dayKey: string, days: number) {
  return new Date(Date.parse(`${dayKey}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
