/** Getragene Wäsche – gemeinsame Helfer für Seite und Admin. */

import type { CustomerLanguage } from "./customer-language";
import { firstName } from "./countdown-share";

export const WORN_ITEMS_STUDIO = "Getragene Wäsche";

export const WORN_ITEM_OPTIONS = [
  { key: "Höschen", en: "Panties" },
  { key: "Socken", en: "Socks" },
  { key: "Nylons / Strumpfhose", en: "Nylons / tights" },
  { key: "String", en: "Thong" },
  { key: "BH", en: "Bra" },
  { key: "Latex", en: "Latex" },
  { key: "Etwas anderes", en: "Something else" },
] as const;

/** Preise immer auf volle 5 € runden. */
export function roundTo5(value: number) {
  return Math.max(0, Math.round(value / 5) * 5);
}

/** WhatsApp-Link mit vorausgefülltem Text (Nummer in internationales Format). */
export function whatsappLink(phone: string, text: string) {
  let digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = "49" + digits.slice(1);
  digits = digits.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function wornItemsOfferMessage(name: string, price: number, text: string, lang: CustomerLanguage = "de") {
  const en = lang === "en";
  return [
    `${en ? "Hello" : "Hallo"} ${firstName(name)},`,
    "",
    en ? "thank you for your request for my worn items." : "danke für deine Anfrage zu meiner getragenen Wäsche.",
    "",
    text.trim(),
    "",
    en ? `My price for you: ${price} €` : `Mein Preis für dich: ${price} €`,
    "",
    en
      ? "If you agree, send me a short message and you will get the payment details."
      : "Wenn du einverstanden bist, schick mir kurz eine Nachricht – dann bekommst du die Zahlungsinfos.",
    "",
    "Lady Vanilla Ice",
  ].join("\n");
}
