/** Gemeinsame Regeln für den Countdown-Link (Mail und WhatsApp). */

/** Manuell eingetragene Kunden ohne Mail haben eine Kennung @intern.local. */
export const realEmail = (email: unknown): string | null => {
  const value = String(email ?? "").trim();
  return value && !/@intern\.local$/i.test(value) ? value : null;
};

/** Fix = bestätigt, keine Anzahlung mehr offen und noch nicht vorbei. Custom Content hat keinen Termin vor Ort. */
export function isFixedUpcoming(booking: any, now = Date.now()): boolean {
  const start = booking?.requested_start ?? booking?.slot?.starts_at ?? null;
  if (!start || booking.status !== "confirmed" || new Date(start).getTime() <= now) return false;
  if (/custom/i.test(booking.duration ?? "")) return false;
  return !(Number(booking.anzahlung ?? 0) > 0 && !booking.anzahlung_paid && !booking.deposit_exemption_reason);
}

/** Automatisch von Jolie übernommene Termine: Um diese Kunden kümmert sich Jolie. */
export const isFromJolie = (booking: any): boolean =>
  /Automatisch (?:aus|von) Jolies Kalender|^Jolie-Termin-ID:/m.test(`${booking?.message ?? ""}\n${booking?.admin_note ?? ""}`);

/** Nummer für wa.me: aus dem Telefonfeld, sonst aus „Kontakt: …“ in der Buchung. */
export function whatsappNumber(phone: string | null | undefined, message?: string | null): string {
  for (const raw of [phone, message?.match(/^Kontakt:\s*(.+)$/m)?.[1]]) {
    const candidate = (raw ?? "").replace(/\(0\)/g, "").match(/\+?\d[\d\s()/.-]{6,}\d/)?.[0];
    if (!candidate) continue;
    const digits = candidate.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "49");
    if (digits.length >= 9 && digits.length <= 15) return digits;
  }
  return "";
}

export function countdownWhatsappText(name: string, start: string | null, fixed: boolean, url: string): string {
  const when = start
    ? new Date(start).toLocaleString("de-DE", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) + " Uhr"
    : null;
  if (!fixed) return `Hallo ${name}, hier ist deine Termin-Seite mit Countdown und allem, was du noch erledigen musst: ${url}`;
  return [
    `Hallo ${name},`,
    `dein Termin steht fest${when ? `: ${when}` : ""}. ⏳ Ab jetzt läuft dein Countdown, und du darfst dich schon auf mich freuen.`,
    `Hier siehst du, wie lange du noch warten musst und was du bis dahin erledigen sollst:\n${url}`,
    "Lady Vanilla Ice",
  ].join("\n\n");
}

export const whatsappLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
