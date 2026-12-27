import { realEmail, whatsappNumber } from "./countdown-share";

/** Womit ein Kunde schreibt: WhatsApp, Nachrichten-App (SMS/iMessage) oder E-Mail. */
export const CONTACT_WAYS = ["whatsapp", "sms", "email"] as const;
export type ContactWay = (typeof CONTACT_WAYS)[number];

export const messageApp = (way: ContactWay) => ({ whatsapp: "WhatsApp", sms: "SMS", email: "E-Mail" })[way];

/** Für Knöpfe an die Handynummer, neben denen schon ein eigener E-Mail-Knopf steht. */
export const phoneWay = (way: ContactWay): ContactWay => (way === "sms" ? "sms" : "whatsapp");

/** Kontaktweg aus dem Feld „Quelle“ eines eingetragenen Termins. Telegram, Persönlich usw. sagen nichts darüber. */
export function sourceWay(source: string | null | undefined): ContactWay | null {
  const value = String(source ?? "").trim();
  if (/^whats\s?app$/i.test(value)) return "whatsapp";
  if (/^(?:sms|imessage|nachrichten?(?: \(sms\))?)$/i.test(value)) return "sms";
  if (/^e-?mail$/i.test(value)) return "email";
  return null;
}

/**
 * Solange nichts von Hand eingestellt ist: zuerst die „Quelle“ des Termins, dann was angegeben wurde.
 * Handynummer = WhatsApp (so heißt das Feld auf der Homepage), nur E-Mail = E-Mail.
 */
export function guessContactWay({ phone, message, email }: { phone?: string | null; message?: string | null; email?: string | null }): ContactWay {
  const number = whatsappNumber(phone, message);
  const mail = realEmail(email);
  const source = sourceWay(message?.match(/^Quelle:\s*(.+)$/m)?.[1]);
  if (source && !(source === "email" && !mail && number)) return source;
  return !number && mail ? "email" : "whatsapp";
}

/**
 * Link-Angaben für einen Knopf, der die passende App mit fertigem Text öffnet.
 * number = nur Ziffern mit Ländervorwahl; leer = Kontakt in der App auswählen.
 * „?&body=“ verstehen iPhone und Android. SMS und E-Mail ohne neues Fenster, sonst bleibt auf dem iPhone eine leere Seite offen.
 */
export function messageLink(way: ContactWay, to: { number: string; email?: string | null }, text = "", subject = "Lady Vanilla Ice"): { href: string; target?: string; rel?: string } {
  const body = encodeURIComponent(text);
  if (way === "email") return { href: `mailto:${realEmail(to.email) ?? ""}${text ? `?subject=${encodeURIComponent(subject)}&body=${body}` : ""}` };
  if (way === "sms") return { href: `sms:${to.number ? `+${to.number}` : ""}${text ? `?&body=${body}` : ""}` };
  return { href: `https://wa.me/${to.number}${text ? `?text=${body}` : ""}`, target: "_blank", rel: "noopener noreferrer" };
}
