/**
 * Absageregeln (Wunsch 02.01.2027), gemeinsam für Termin-Seite, Zahlungslink und Admin:
 *   bis 48 Stunden vorher   → Anzahlung wird einmalig auf einen neuen Termin angerechnet
 *   unter 48 Stunden vorher → Anzahlung verfällt
 *   am Tag des Termins      → gesamter Tribut ist zu zahlen, Anzahlung wird angerechnet
 * Die Texte dazu stehen auch in AGB (site_content), Preise, FAQ, Blog und booking-confirmation.
 */
import { berlinDayKey } from "./berlin-day";

/** Den vollen Betrag gibt es laut AGB erst für Buchungen ab diesem Tag. Vorher verfällt nur die Anzahlung. */
const FULL_PRICE_SINCE = "2026-12-27";
const CREDIT_MS = 48 * 3_600_000;

/** free = nichts zu zahlen, credit = Anzahlung bleibt, forfeit = Anzahlung verfällt, full = alles zu zahlen */
export type CancelOutcome = "free" | "credit" | "forfeit" | "full";

export const fullPriceApplies = (createdAt: string | null | undefined) =>
  Boolean(createdAt && berlinDayKey(createdAt) >= FULL_PRICE_SINCE);

export const creditUntil = (start: string) => new Date(new Date(start).getTime() - CREDIT_MS).toISOString();

export function cancelOutcome(
  input: {
    start: string;
    createdAt: string | null | undefined;
    /** Vereinbarte Anzahlung ist noch nicht da: Der Termin ist nicht fest gebucht. */
    depositOpen: boolean;
    /** Schon bezahlt (Anzahlung und gegebenenfalls Rest) */
    paid: number;
    total: number;
    /** Die Anzahlung wurde schon einmal auf diesen Termin übernommen. */
    creditUsed: boolean;
  },
  now = new Date(),
): CancelOutcome {
  if (input.depositOpen) return "free";
  if (berlinDayKey(now) >= berlinDayKey(input.start) && fullPriceApplies(input.createdAt)) return input.total > 0 ? "full" : "free";
  if (!(input.paid > 0)) return "free";
  return now.getTime() <= new Date(creditUntil(input.start)).getTime() && !input.creditUsed ? "credit" : "forfeit";
}

/** „Neuer Termin“ behält die Anzahlung, alles andere ist storniert. */
export const statusAfterCancel = (outcome: CancelOutcome) => (outcome === "credit" ? "open" : "cancelled") as "open" | "cancelled";

/** Hinweis für sie (Startseite, Buchung, Mitteilung aufs Handy). */
export function cancelSummary(c: { outcome: CancelOutcome; paid: number; due: number }) {
  const euro = (n: number) => `${n.toLocaleString("de-DE")} €`;
  switch (c.outcome) {
    case "free":
      return { rule: "Nichts zu zahlen", detail: "Es war noch nichts bezahlt." };
    case "credit":
      return { rule: "Mehr als 48 Stunden vorher", detail: `Die bezahlten ${euro(c.paid)} gelten für einen neuen Termin.` };
    case "forfeit":
      return { rule: "Anzahlung verfällt", detail: `Du behältst die bezahlten ${euro(c.paid)}. Mehr ist nicht fällig.` };
    case "full":
      return {
        rule: "Am Tag des Termins: voller Betrag",
        detail: `Bezahlt: ${euro(c.paid)}. ${c.due > 0 ? `Noch offen: ${euro(c.due)}.` : "Es ist nichts mehr offen."}`,
      };
  }
}
