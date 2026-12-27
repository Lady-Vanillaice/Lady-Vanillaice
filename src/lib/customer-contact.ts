/** Womit ein Kunde schreibt: normal WhatsApp, manche über die Nachrichten-App (SMS/iMessage). */
export type ContactWay = "whatsapp" | "sms";

export const messageApp = (way: ContactWay) => (way === "sms" ? "Nachrichten" : "WhatsApp");

/**
 * Link-Angaben für einen Knopf, der die passende App mit fertigem Text öffnet.
 * number = nur Ziffern mit Ländervorwahl; leer = Kontakt in der App auswählen.
 * „?&body=“ verstehen iPhone und Android. Ohne neues Fenster, sonst bleibt auf dem iPhone eine leere Seite offen.
 */
export function messageLink(way: ContactWay, number: string, text = ""): { href: string; target?: string; rel?: string } {
  if (way === "sms") return { href: `sms:${number ? `+${number}` : ""}${text ? `?&body=${encodeURIComponent(text)}` : ""}` };
  return { href: `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`, target: "_blank", rel: "noopener noreferrer" };
}
