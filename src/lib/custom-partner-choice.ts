/**
 * Single oder Duo bei Custom-Anfragen. Steht als eigene Zeile in der Anfrage
 * (bookings.message), damit die Wahl auch in den Mails auftaucht. Bewusst nicht
 * als „Session-Art“ in der Admin-Notiz: Daraus liest der Abgleich mit Jolie, und
 * Custom-Kunden haben der Weitergabe ihrer Daten nicht zugestimmt.
 */
const LABEL = "Single oder Duo:";
const LINE_RE = /^Single oder Duo:[ \t]*(Single|Duo)(?:[ \t]+mit[ \t]+([^\n]+))?[ \t]*$/m;
const HEADER = "[CUSTOM ANFRAGE]";

export const ANY_PARTNER = "Kollegin nach Wahl von Lady Vanilla Ice";

export type CustomPartnerChoice = { isDuo: boolean; partner: string | null };

export function customPartnerLine(choice: CustomPartnerChoice) {
  if (!choice.isDuo) return `${LABEL} Single`;
  const partner = choice.partner?.replace(/\s+/g, " ").trim();
  return `${LABEL} Duo${partner ? ` mit ${partner}` : ""}`;
}

export function parseCustomPartner(message: string | null | undefined): CustomPartnerChoice | null {
  const m = (message ?? "").match(LINE_RE);
  if (!m) return null;
  return m[1] === "Duo" ? { isDuo: true, partner: m[2]?.trim() || null } : { isDuo: false, partner: null };
}

/** Trägt die Wahl ein oder ersetzt sie. Der übrige Text des Kunden bleibt unverändert. */
export function setCustomPartnerInMessage(message: string | null | undefined, choice: CustomPartnerChoice) {
  const text = message ?? "";
  const line = customPartnerLine(choice);
  if (LINE_RE.test(text)) return text.replace(LINE_RE, () => line);
  if (text.startsWith(HEADER)) return `${HEADER}\n${line}${text.slice(HEADER.length)}`;
  return [line, text].filter(Boolean).join("\n");
}
