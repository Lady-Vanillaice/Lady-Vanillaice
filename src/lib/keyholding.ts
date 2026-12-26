/** Chastity Keyholding – Preise und Helfer für Homepage, Statusbild und Kassenbuch. */

export const KEYHOLDING_STUDIO = "Keyholding";

export type KeyholdingPackage = {
  name: string;
  en: string;
  /** Preis in Euro (volle 5 €). null = „Preis auf Anfrage“. */
  price: number | null;
  days?: number;
  months?: number;
};

/** Einzige Stelle für die Preise: Homepage, Preise-Seite, Statusbild und Kassenbuch lesen von hier. */
export const KEYHOLDING_PACKAGES: ReadonlyArray<KeyholdingPackage> = [
  { name: "1 Woche", en: "1 week", price: null, days: 7 },
  { name: "1 Monat", en: "1 month", price: null, months: 1 },
  { name: "3 Monate", en: "3 months", price: null, months: 3 },
];

export const keyholdingHasPrices = KEYHOLDING_PACKAGES.every((p) => p.price != null);

/** Ende der Laufzeit, z. B. 31.01. + 1 Monat → 28./29.02. */
export function keyholdingEndDate(isoDate: string, pkg: Pick<KeyholdingPackage, "days" | "months">) {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  if (pkg.days) return new Date(Date.UTC(y, m - 1, d + pkg.days)).toISOString().slice(0, 10);
  const target = new Date(Date.UTC(y, m - 1 + (pkg.months ?? 1), d));
  if (target.getUTCDate() !== d) target.setUTCDate(0);
  return target.toISOString().slice(0, 10);
}
