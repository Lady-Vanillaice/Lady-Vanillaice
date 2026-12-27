/**
 * Die „Persönliche Nachricht“ als reiner Text für WhatsApp und SMS.
 * Gleicher Inhalt wie email-templates/personal-message.tsx: Ändert sich dort ein Satz, hier mitziehen.
 */
import { hello, t, type EmailLang } from "./email-templates/lang";

/** Angaben wie für die E-Mail, schon mit localizeGuestData übersetzt. */
type Data = {
  lang?: EmailLang; guestName?: string; message?: string; appointmentUrl?: string; includeDepositInfo?: boolean;
  depositAmount?: string;
  depositPartnerName?: string; depositPartnerEmail?: string; depositPartnerAmount?: string; depositPartnerPayment?: string;
};

export const PAYPAL_ADDRESS = "info@herzblutmadl.com";

/**
 * Anzahlungshinweis für E-Mail, WhatsApp und SMS. *Text* steht für fett.
 * shared: Bei Duo geht ein Teil an die Kollegin.
 */
export function depositText(lang: EmailLang | undefined, amount: string | undefined, shared: boolean) {
  const known = amount && !/^0([.,]0+)?\s*€$/.test(amount) ? `*${amount}*` : "";
  return {
    title: t(lang, "💳 *Anzahlung – Termin fixieren*", "💳 *Deposit – secure your appointment*"),
    ask: shared
      ? t(lang,
          `${known ? `Die Anzahlung beträgt insgesamt ${known}. ` : ""}Bitte schick mir meinen Anteil davon per PayPal an:`,
          `${known ? `The deposit is ${known} in total. ` : ""}Please send me my share of it via PayPal to:`)
      : t(lang,
          `Bitte schick mir ${known ? `die Anzahlung von ${known}` : "die vereinbarte Anzahlung"} per PayPal an:`,
          `Please send me ${known ? `the deposit of ${known}` : "the agreed deposit"} via PayPal to:`),
    after: t(lang, "🔒 Sobald sie da ist, ist dein Termin fest für dich reserviert.", "🔒 As soon as it has arrived, your appointment is reserved for you."),
    transfer: t(lang, "💬 Falls PayPal nicht klappt, geht auch eine Überweisung. Schreib mir dafür einfach kurz.", "💬 If PayPal does not work, a bank transfer is also possible. Just send me a short message."),
  };
}

/** Bei offener Anzahlung ist die Anrede lockerer: „Hallo Max 🖤“. */
export const depositHello = (lang: EmailLang | undefined, name?: string) => `${hello(lang, name).replace(/,\s*$/, "")} 🖤`;

/** Überschrift der Vorlage „Anzahlung“ (onHoldText) fett setzen. */
export const boldHeadline = (message: string) => message.replace(/^(📅 )([^*\n]+)$/m, "$1*$2*");

const SIGNATURE = /\n+((?:(?:Liebe|Herzliche|Viele|Beste|Mit|Kind|Best)[^\n]*\n)?[—–-]?\s*Lady Vanilla ?Ice)\s*$/i;

/** bold: WhatsApp zeigt *Text* fett, in einer SMS stünden dort nur Sternchen. */
export function personalMessageText(d: Data, bold: boolean): string {
  const { lang } = d;
  const strong = (text: string) => (bold ? `*${text}*` : text);
  const marked = (text: string) => (bold ? text : text.replace(/\*([^*\n]+)\*/g, "$1"));
  const own = (d.message ?? "").trim();
  // Manche Vorlagen haben schon Anrede und Gruß. Der Gruß rückt dann ganz ans Ende.
  const signature = own.match(SIGNATURE)?.[1]?.trim() ?? (d.includeDepositInfo ? "Lady Vanilla Ice 👑" : "Lady Vanilla Ice");
  const message = own.replace(SIGNATURE, "").trim();
  const parts: Array<string | null> = [
    /^(?:hallo|hello|hi|hey|lieber|liebe|guten)\b/i.test(message) ? null : (d.includeDepositInfo ? depositHello : hello)(lang, d.guestName),
    marked(boldHeadline(message)),
  ];

  if (d.includeDepositInfo) {
    const deposit = depositText(lang, d.depositAmount, Boolean(d.depositPartnerName || d.depositPartnerAmount || d.depositPartnerPayment || d.depositPartnerEmail));
    parts.push(marked(`${deposit.title}\n${deposit.ask} ${PAYPAL_ADDRESS}`), deposit.after);
    const payment = d.depositPartnerPayment || d.depositPartnerEmail;
    if (d.depositPartnerName || d.depositPartnerAmount || payment) {
      parts.push([
        strong(t(lang, "💎 Duo-Termin – Anzahlung geteilt", "💎 Duo appointment – split deposit")),
        `${t(lang, "Ein Teil der Anzahlung geht an", "Part of the deposit goes to")} ${d.depositPartnerName || t(lang, "meine Kollegin", "my colleague")}.`,
        d.depositPartnerAmount ? `${t(lang, "Anteil", "Share")}: ${d.depositPartnerAmount}` : null,
        payment ? `${t(lang, "Zahlung", "Payment")}: ${payment}` : null,
      ].filter(Boolean).join("\n"));
    }
    parts.push(deposit.transfer);
  }

  // Bei offener Anzahlung bleibt die Nachricht kurz, der Countdown-Link folgt mit dem festen Termin.
  if (d.appointmentUrl && !d.includeDepositInfo) {
    parts.push([
      strong(t(lang, "⏳ Dein Countdown läuft", "⏳ Your countdown is running")),
      t(lang,
        "Freu dich schon auf mich: Hier siehst du, wie lange du noch warten musst, dazu Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Dort kannst du mir auch schreiben und deinen Termin am Vortag bestätigen.",
        "Start looking forward to me: here you can see how much longer you have to wait, plus the time, the place and everything you need to do until then. You can also write to me there and confirm your appointment the day before."),
      d.appointmentUrl,
    ].join("\n"));
  }
  if (!d.includeDepositInfo) parts.push(t(lang,
    "Wenn du noch Fragen hast oder vorab etwas mit mir besprechen möchtest, schreib mir einfach hier.",
    "If you still have questions or would like to discuss something with me beforehand, just write to me here."));
  parts.push(signature);
  return parts.filter(Boolean).join("\n\n");
}
