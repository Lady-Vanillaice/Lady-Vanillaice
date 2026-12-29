/** PayPal-Zahlungslink: gemeinsame Regeln und Texte (Browser und Server). */

/** Hierhin gehen alle PayPal-Zahlungen. */
export const PAYPAL_ADDRESS = "info@herzblutmadl.com";

/** Erkennt den Zahlungslink in verschickten Nachrichten. */
export const PAY_LINK_PATH = "/zahlen/";

/**
 * Was der Kunde über PayPal zahlt. Bei Duo mit geteilter Anzahlung nur ihr Anteil,
 * null = Anteil unbekannt, dann trägt der Kunde den Betrag bei PayPal selbst ein.
 */
export function ownDeposit(deposit: number | null | undefined, partner: { shared: boolean; amount?: number | null }): number | null {
  const total = Number(deposit ?? 0);
  if (!(total > 0)) return null;
  if (!partner.shared) return total;
  if (typeof partner.amount !== "number") return null;
  const own = Math.round((total - partner.amount) * 100) / 100;
  return own > 0 ? own : null;
}

/** Fertige PayPal-Seite: Empfänger und Betrag sind eingetragen. */
export function paypalCheckoutUrl(input: { amount: number | null; returnUrl: string }) {
  const q = new URLSearchParams({
    cmd: "_xclick",
    business: PAYPAL_ADDRESS,
    currency_code: "EUR",
    item_name: "Zahlung",
    no_shipping: "1",
    return: input.returnUrl,
  });
  if (input.amount) q.set("amount", input.amount.toFixed(2));
  return `https://www.paypal.com/cgi-bin/webscr?${q}`;
}
