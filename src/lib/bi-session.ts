/**
 * Bi-Session = ein Termin mit zwei Kunden gleichzeitig.
 * Jede der beiden Buchungen trägt in der Admin-Notiz die Zeile
 * „Bi-Session mit: <anderer Kunde>“.
 */
const LINE_RE = /(?:^|\n)Bi-Session mit:\s*([^\n]+)/;

export function biSessionLine(otherGuest: string) {
  return `Bi-Session mit: ${otherGuest.trim()}`;
}

/** Name des anderen Kunden, falls die Buchung Teil einer Bi-Session ist. */
export function parseBiSessionPartner(note: string | null | undefined): string | null {
  return (note ?? "").match(LINE_RE)?.[1]?.trim() || null;
}
