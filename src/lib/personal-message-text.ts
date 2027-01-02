/**
 * Die „Persönliche Nachricht“ als reiner Text für WhatsApp und SMS.
 * Gleicher Inhalt wie email-templates/personal-message.tsx: Ändert sich dort ein Satz, hier mitziehen.
 */
import { hello, t, type EmailLang } from "./email-templates/lang";
import { missingInfoText, type MissingInfo } from "./countdown-share";
import { PAYPAL_ADDRESS } from "./payment-link";

/** Angaben wie für die E-Mail, schon mit localizeGuestData übersetzt. */
type Data = {
  lang?: EmailLang; guestName?: string; message?: string; appointmentUrl?: string; missingInfo?: MissingInfo; includeDepositInfo?: boolean;
  depositAmount?: string;
  /** PayPal-Link und der Betrag, der dort eingetragen ist. */
  payUrl?: string; payAmount?: string;
  depositPartnerName?: string; depositPartnerEmail?: string; depositPartnerAmount?: string; depositPartnerPayment?: string;
};

/**
 * Anzahlungshinweis für E-Mail, WhatsApp und SMS. *Text* steht für fett.
 * shared: Bei Duo geht ein Teil an die Kollegin.
 * pay: Mit Link muss der Kunde nur noch tippen. Ohne Link steht wie früher die PayPal-Adresse da.
 */
export function depositText(lang: EmailLang | undefined, amount: string | undefined, shared: boolean, pay?: { url?: string; amount?: string }) {
  const known = amount && !/^0([.,]0+)?\s*€$/.test(amount) ? `*${amount}*` : "";
  const link = pay?.url;
  const total = known ? t(lang, `Die Anzahlung beträgt insgesamt ${known}. `, `The deposit is ${known} in total. `) : "";
  const share = pay?.amount ? t(lang, `meinen Anteil von *${pay.amount}*`, `my share of *${pay.amount}*`) : t(lang, "meinen Anteil", "my share");
  const what = shared ? share : known ? t(lang, `die Anzahlung von ${known}`, `the deposit of ${known}`) : t(lang, "die vereinbarte Anzahlung", "the agreed deposit");
  const filledIn = pay?.amount
    ? t(lang, "Betrag und Empfänger sind schon eingetragen", "the amount and recipient are already filled in")
    : t(lang, "der Empfänger ist schon eingetragen", "the recipient is already filled in");
  return {
    /** Steht direkt hinter „ask“: der Link oder die PayPal-Adresse. */
    target: link ?? PAYPAL_ADDRESS,
    title: t(lang, "💳 *Anzahlung – Termin fixieren*", "💳 *Deposit – secure your appointment*"),
    ask: link
      ? `${shared ? total : ""}${t(lang, `Bitte schick mir ${what} per PayPal. Einfach antippen, ${filledIn}:`, `Please send me ${what} via PayPal. Just tap, ${filledIn}:`)}`
      : shared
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

/** Text zum Countdown-Link, solange die Anzahlung offen ist. */
export const countdownPending = (lang: EmailLang | undefined) => t(lang,
  "Hier siehst du, wie viele Tage du noch warten musst. Sobald deine Anzahlung da ist, läuft er bis auf die Sekunde genau.",
  "Here you can see how many days you still have to wait. As soon as your deposit has arrived, it runs to the exact second.");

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
    const deposit = depositText(lang, d.depositAmount, Boolean(d.depositPartnerName || d.depositPartnerAmount || d.depositPartnerPayment || d.depositPartnerEmail), { url: d.payUrl, amount: d.payAmount });
    parts.push(`${marked(`${deposit.title}\n${deposit.ask}`)}${d.payUrl ? "\n" : " "}${deposit.target}`, deposit.after);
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

  if (d.appointmentUrl) {
    parts.push([
      strong(t(lang, "⏳ Dein Countdown läuft", "⏳ Your countdown is running")),
      d.includeDepositInfo ? countdownPending(lang) : t(lang,
        "Freu dich schon auf mich: Hier siehst du, wie lange du noch warten musst, dazu Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Dort kannst du mir auch schreiben und deinen Termin am Vortag bestätigen.",
        "Start looking forward to me: here you can see how much longer you have to wait, plus the time, the place and everything you need to do until then. You can also write to me there and confirm your appointment the day before."),
      missingInfoText(d.missingInfo, lang),
      d.appointmentUrl,
    ].filter(Boolean).join("\n"));
  }
  if (!d.includeDepositInfo) parts.push(t(lang,
    "Wenn du noch Fragen hast oder vorab etwas mit mir besprechen möchtest, schreib mir einfach hier.",
    "If you still have questions or would like to discuss something with me beforehand, just write to me here."));
  parts.push(signature);
  return parts.filter(Boolean).join("\n\n");
}
