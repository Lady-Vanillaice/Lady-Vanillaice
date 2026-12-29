/** Erste Chat-Nachricht zu einer Custom-Anfrage: Preis und Bitte um Vorauszahlung. */
import { ANY_PARTNER, parseCustomPartner } from "./custom-partner-choice";
import { CUSTOM_PRICES, euro, quoteFromMessage, type CustomQuote } from "./custom-prices";
import { ownDeposit, PAYPAL_ADDRESS } from "./payment-link";

type Lang = "de" | "en";

/** Gewählte Kollegin, null bei „Egal, such du aus“. */
export function chosenPartner(message: string | null | undefined): string | null {
  const partner = parseCustomPartner(message)?.partner ?? null;
  return partner === ANY_PARTNER ? null : partner;
}

function priceLines(q: CustomQuote, lang: Lang) {
  const en = lang === "en";
  const count = q.minutes.toLocaleString(en ? "en-GB" : "de-DE");
  const lines = [
    q.minutes ? `Video, ${count} ${q.minutes === 1 ? (en ? "minute" : "Minute") : en ? "minutes" : "Minuten"}: ${euro(q.minutesTotal, lang)}` : null,
    q.images ? `${q.images} ${q.images === 1 ? (en ? "picture" : "Bild") : en ? "pictures" : "Bilder"}: ${euro(q.imagesTotal, lang)}` : null,
  ].filter(Boolean);
  const label = q.isDuo ? (en ? "Total for the duo" : "Gesamt für das Duo") : en ? "Total" : "Gesamt";
  return [...lines, `${label}: ${euro(q.total, lang)}`].join("\n");
}

/** Was der Kunde an sie zahlt (bei Duo die Hälfte), null solange der Preis offen ist. */
export const customOwnAmount = (message: string | null | undefined) => ownDeposit(quoteFromMessage(message)?.ownShare, { shared: false });

/**
 * partnerPayment: Zahlungsweg der Kollegin aus dem privaten Speicher, falls hinterlegt.
 * payUrl: PayPal-Link über customOwnAmount(). Fehlt er, steht die PayPal-Adresse da.
 */
export function customPaymentMessage(input: { message: string | null | undefined; lang: Lang; partnerPayment?: string | null; payUrl?: string | null }) {
  const { message, lang } = input;
  const t = (de: string, en: string) => (lang === "en" ? en : de);
  const quote = quoteFromMessage(message);
  const hello = t("Danke für deine Custom-Anfrage 🖤", "Thank you for your custom request 🖤");

  if (!quote) {
    return [
      hello,
      t(
        "Damit ich dir den genauen Preis nennen kann, schreib mir bitte kurz: Wie viele Minuten soll dein Video haben, wie viele Bilder möchtest du, und soll ich allein oder mit einer Kollegin drehen?",
        "So that I can tell you the exact price, please let me know: how many minutes should your video be, how many pictures would you like, and should I shoot alone or with a colleague?",
      ),
      t(
        `Eine Minute Video kostet ${euro(CUSTOM_PRICES.minute)}, ein Bild ${euro(CUSTOM_PRICES.image)}. Mit einer Kollegin ist es das Doppelte. Bezahlt wird komplett im Voraus.`,
        `One minute of video is ${euro(CUSTOM_PRICES.minute, "en")}, one picture ${euro(CUSTOM_PRICES.image, "en")}. With a colleague it is double. Payment is due in full in advance.`,
      ),
    ].join("\n\n");
  }

  const partner = chosenPartner(message);
  const colleague = partner ?? t("meine Kollegin", "my colleague");
  const payment = input.partnerPayment?.trim();
  const payUrl = input.payUrl && lang === "en" ? `${input.payUrl}?lang=en` : input.payUrl;
  const half = euro(quote.ownShare, lang);
  const ask = quote.isDuo
    ? [
        t(`Bezahlt wird komplett im Voraus, je zur Hälfte an mich und an ${colleague}:`, `Payment is due in full in advance, half to me and half to ${colleague}:`),
        payUrl
          ? t(`1. ${half} an mich per PayPal, einfach antippen: ${payUrl}`, `1. ${half} to me via PayPal, just tap: ${payUrl}`)
          : t(`1. ${half} an mich per PayPal: ${PAYPAL_ADDRESS}`, `1. ${half} to me via PayPal: ${PAYPAL_ADDRESS}`),
        payment
          ? t(`2. ${half} an ${colleague}: ${payment}`, `2. ${half} to ${colleague}: ${payment}`)
          : t(`2. ${half} an ${colleague}. Wohin genau, schreibe ich dir hier im Chat.`, `2. ${half} to ${colleague}. I'll tell you here in the chat where to send it.`),
      ].join("\n")
    : payUrl
      ? t(
          `Bezahlt wird komplett im Voraus. Bitte schick mir ${euro(quote.total)} per PayPal. Einfach antippen, Betrag und Empfänger sind schon eingetragen:\n${payUrl}`,
          `Payment is due in full in advance. Please send me ${euro(quote.total, "en")} via PayPal. Just tap, the amount and recipient are already filled in:\n${payUrl}`,
        )
      : t(
        `Bezahlt wird komplett im Voraus. Bitte schick mir ${euro(quote.total)} per PayPal an: ${PAYPAL_ADDRESS}`,
        `Payment is due in full in advance. Please send me ${euro(quote.total, "en")} via PayPal to: ${PAYPAL_ADDRESS}`,
      );

  return [
    hello,
    priceLines(quote, lang),
    ask,
    t("Falls PayPal nicht klappt, geht auch eine Überweisung. Schreib mir dafür einfach kurz hier.", "If PayPal does not work, a bank transfer is also possible. Just let me know here."),
    t("Sobald alles bezahlt ist, setze ich deinen Wunsch um. Nach spätestens 7 Tagen ist dein Content fertig.", "As soon as everything is paid, I'll get started. Your content will be ready within 7 days at most."),
  ].join("\n\n");
}
