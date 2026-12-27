/**
 * Custom-Preise an einer Stelle: Preisseite, Statusbild, Formular, Chat und Admin
 * lesen alle von hier. Ein Duo kostet das Doppelte, die Hälfte geht direkt an die Kollegin.
 */
import { parseCustomPartner } from "./custom-partner-choice";

export const CUSTOM_PRICES = { image: 10, minute: 30 };
export const CUSTOM_LIMITS = { images: 500, minutes: 180 };

export type CustomOrder = { images: number; minutes: number };
export type CustomQuote = CustomOrder & {
  isDuo: boolean;
  imagesTotal: number;
  minutesTotal: number;
  total: number;
  /** Was an Lady Vanilla Ice geht: alles, bei Duo die Hälfte. Nur das kommt ins Kassenbuch. */
  ownShare: number;
};

export function customQuote(order: CustomOrder, isDuo: boolean): CustomQuote | null {
  const factor = isDuo ? 2 : 1;
  const imagesTotal = order.images * CUSTOM_PRICES.image * factor;
  const minutesTotal = order.minutes * CUSTOM_PRICES.minute * factor;
  const total = imagesTotal + minutesTotal;
  if (!(total > 0)) return null;
  return { ...order, isDuo, imagesTotal, minutesTotal, total, ownShare: total / factor };
}

const NOTHING = /^(?:0|-+|–|keine?|nein|none|no)$/i;

/** Nur eindeutige Angaben. „3-4 min“ oder eine Dauer ohne Einheit ergibt null: lieber nachfragen als raten. */
function readNumber(text: string | undefined, unit: RegExp, max: number): number | null {
  const value = (text ?? "").trim();
  if (!value || NOTHING.test(value)) return 0;
  const match = value.match(/^(\d{1,4}(?:[.,]5)?)\s*([a-zäöü]*)\.?$/i);
  if (!match || !unit.test(match[2])) return null;
  const number = Number(match[1].replace(",", "."));
  return number > 0 && number <= max ? number : null;
}

/** Preis aus der gespeicherten Anfrage. null, wenn Umfang oder Single/Duo nicht eindeutig ist. */
export function quoteFromMessage(message: string | null | undefined): CustomQuote | null {
  // Nur die Zeilen aus dem Formular, nicht der freie Text des Kunden.
  const head = (message ?? "").split(/^Wunschvorstellung:/m)[0];
  const line = (label: string) => head.match(new RegExp(`^${label}:[ \\t]*(.*)$`, "m"))?.[1];
  const images = readNumber(line("Anzahl Bilder"), /^(?:|bild|bilder|fotos?|pictures?|images?|photos?)$/i, CUSTOM_LIMITS.images);
  const minutes = readNumber(line("Dauer Video"), /^(?:min|mins|minuten?|minutes?)$/i, CUSTOM_LIMITS.minutes);
  const partner = parseCustomPartner(head);
  if (images === null || !Number.isInteger(images) || minutes === null || !partner) return null;
  return customQuote({ images, minutes }, partner.isDuo);
}

export const euro = (amount: number, lang: "de" | "en" = "de") =>
  `${amount.toLocaleString(lang === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })} €`;
