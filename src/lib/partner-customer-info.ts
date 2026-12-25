// Alle Kundenangaben zu einem gemeinsamen Duo-Termin für Jolie zusammensuchen:
// aus der Buchung, dem Kundenprofil und älteren Terminen desselben Kunden.
// Nicht dabei: interne Vermerke, Sonderregelungen, Betrag und Anzahlung.
// Geprüft bei jedem Build: scripts/jolie-abgleich.test.ts
import { splitCustomerAdminNote, splitCustomerProfileExtras } from "./customer-special-rules";
import { readProfileSection } from "./remember-customer-profile";

type Texts = { message?: string | null; admin_note?: string | null };
type Profile = { phone?: string | null; vorlieben?: string | null; tabus?: string | null; gesundheit?: string | null; safeword?: string | null; admin_note?: string | null };

const LABELS = {
  vorlieben: ["Vorlieben & Wünsche", "Vorlieben"],
  tabus: ["Tabus & Grenzen", "Tabus"],
  gesundheit: ["Gesundheitliche Hinweise"],
} as const;

const norm = (value: string) => value.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

/** Verschiedene Quellen zusammenführen, ohne Doppeltes und ohne etwas wegzulassen. */
function union(values: Array<string | null | undefined>) {
  let parts: string[] = [];
  for (const raw of values) {
    const value = raw?.trim();
    if (!value || parts.some((part) => norm(part).includes(norm(value)))) continue;
    parts = [...parts.filter((part) => !norm(value).includes(norm(part))), value];
  }
  return parts.join("\n\n") || null;
}

/**
 * Abschnitt aus der internen Notiz einer Buchung. Nur bis zur ersten Leerzeile
 * und ohne Verwaltungs-Zeilen, damit keine internen Vermerke mitgehen.
 */
const INTERNAL_LINE = /^\s*(\[|—|Vor Ort Zahlungsmethode|Session-Art|Weitere Notiz|Notiz|Anzahlung|Preis|Betrag|Jolie-Termin-ID|Jolie-Bestätigung|Name bei Jolie|E-Mail \(von Jolie\)|[^:\n]*Aufpreis)/i;
const noteSection = (note: string | null | undefined, labels: readonly string[]) => {
  const lines = readProfileSection(note, [...labels])?.split(/\n\s*\n/)[0]?.split("\n") ?? [];
  const end = lines.findIndex((line) => INTERNAL_LINE.test(line));
  return (end < 0 ? lines : lines.slice(0, end)).join("\n").trim() || null;
};

const readSafeword = (text: string | null | undefined) => text?.match(/^[ \t]*Safeword:\s*(\S.*)$/im)?.[1]?.trim() || null;

/** Was der Kunde sonst noch geschrieben hat (Spielwelt, Erfahrung, Nachricht, Outfit). */
function guestMessage(message: string | null | undefined) {
  const text = message ?? "";
  const world = text.match(/^Spielwelt:\s*(.+)$/m)?.[1]?.trim();
  const named = (label: string, title = label) => {
    const value = readProfileSection(text, [label]);
    return value ? `${title}:\n${value}` : null;
  };
  return [
    world ? `Spielwelt: ${world}` : null,
    named("Erfahrung"), named("Outfit / Kleidung"), named("Weitere Nachricht", "Nachricht"), named("Nachricht"),
  ].filter(Boolean).join("\n\n") || null;
}

export function collectCustomerInfo(booking: Texts, profile: Profile | null | undefined, older: Texts[]) {
  const extras = splitCustomerProfileExtras(splitCustomerAdminNote(profile?.admin_note).adminNote);
  const collect = (key: keyof typeof LABELS, fromProfile: string | null | undefined) =>
    union([
      readProfileSection(booking.message, [...LABELS[key]]),
      noteSection(booking.admin_note, LABELS[key]),
      fromProfile,
      ...older.flatMap((row) => [readProfileSection(row.message, [...LABELS[key]]), noteSection(row.admin_note, LABELS[key])]),
    ]);
  const texts = (row: Texts) => [readSafeword(row.message), readSafeword(row.admin_note)];
  return {
    vorlieben: collect("vorlieben", profile?.vorlieben),
    tabus: collect("tabus", profile?.tabus),
    safeword: [...texts(booking), profile?.safeword, extras.safeword, ...older.flatMap(texts)].find((v) => v?.trim()) ?? null,
    gesundheit: collect("gesundheit", union([profile?.gesundheit, extras.gesundheit])),
    wuensche: extras.wuensche,
    nachricht: guestMessage(booking.message),
  };
}
