/**
 * Liegezeit-Aufpreis: wird wie der Latex-Aufpreis als eigene Zeile in der
 * Notiz gespeichert, steckt in der Restzahlung und erscheint im Kassenbuch
 * als „+ Liegezeit … €“ sowie einzeln in den Kunden-Mails.
 */
const LINE_RE = /(?:^|\n)Liegezeit-Aufpreis:\s*([\d.,]+)\s*€?[^\n]*/;
const LINE_RE_GLOBAL = /(?:^|\n)Liegezeit-Aufpreis:[^\n]*/g;
// Ältere externe Termine: „Liegezeit: 20:00–21:00 Uhr (60 Minuten) · … · Aufschlag 150,00 € · …“
const LEGACY_RE = /(?:^|\n)Liegezeit:[^\n]*?Aufschlag\s*([\d.,]+)\s*€/;

function toNumber(raw: string): number | null {
  const clean = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function liegezeitSurchargeLine(amount: number) {
  return `Liegezeit-Aufpreis: ${amount.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

/** Nur die eigene Zeile (die im Zahlungsbereich gepflegt wird). */
export function parseLiegezeitSurchargeLine(note: string | null | undefined): number | null {
  const m = (note ?? "").match(LINE_RE);
  return m?.[1] ? toNumber(m[1]) : null;
}

/** Eigene Zeile, sonst der Aufschlag aus einem älteren externen Termin. */
export function parseLiegezeitSurcharge(note: string | null | undefined): number | null {
  // Gibt es die eigene Zeile (auch mit 0 €), gilt nur sie.
  if (LINE_RE.test(note ?? "")) return parseLiegezeitSurchargeLine(note);
  const legacy = (note ?? "").match(LEGACY_RE);
  return legacy?.[1] ? toNumber(legacy[1]) : null;
}

/** Setzt, ändert oder entfernt (bei 0) die Liegezeit-Zeile in einer Notiz. */
export function setLiegezeitSurchargeInNote(note: string | null | undefined, amount: number): string {
  const clean = (note ?? "").replace(LINE_RE_GLOBAL, "").replace(/^\n+/, "").trim();
  // 0 € bei älterem Termin mit „Aufschlag“: Zeile behalten, damit der alte Wert nicht wieder auftaucht.
  if (!(amount > 0) && !LEGACY_RE.test(clean)) return clean;
  return [clean || null, liegezeitSurchargeLine(Math.max(0, amount))].filter(Boolean).join("\n\n");
}
