/**
 * Die „Persönliche Nachricht“ als reiner Text für WhatsApp und SMS.
 * Gleicher Inhalt wie email-templates/personal-message.tsx: Ändert sich dort ein Satz, hier mitziehen.
 */
import { hello, t, type EmailLang } from "./email-templates/lang";

/** Angaben wie für die E-Mail, schon mit localizeGuestData übersetzt. */
type Data = {
  lang?: EmailLang; guestName?: string; message?: string; appointmentUrl?: string; includeDepositInfo?: boolean;
  duration?: string; studio?: string; studioAddress?: string; totalAmount?: string; depositAmount?: string; restAmount?: string; priceItems?: Array<{ label: string; amount: string }>;
  depositPartnerName?: string; depositPartnerEmail?: string; depositPartnerAmount?: string; depositPartnerPayment?: string;
};

const SIGNATURE = /\n+((?:(?:Liebe|Herzliche|Viele|Beste|Mit|Kind|Best)[^\n]*\n)?[—–-]?\s*Lady Vanilla ?Ice)\s*$/i;

/** bold: WhatsApp zeigt *Text* fett, in einer SMS stünden dort nur Sternchen. */
export function personalMessageText(d: Data, bold: boolean): string {
  const { lang } = d;
  const strong = (text: string) => (bold ? `*${text}*` : text);
  const own = (d.message ?? "").trim();
  // Manche Vorlagen haben schon Anrede und Gruß. Der Gruß rückt dann ganz ans Ende.
  const signature = own.match(SIGNATURE)?.[1]?.trim() ?? "Lady Vanilla Ice";
  const message = own.replace(SIGNATURE, "").trim();
  const parts: Array<string | null> = [
    /^(?:hallo|hello|hi|hey|lieber|liebe|guten)\b/i.test(message) ? null : hello(lang, d.guestName),
    message,
  ];

  if (d.includeDepositInfo) {
    parts.push([
      strong(t(lang, "💳 Anzahlung – Termin fixieren", "💳 Deposit – secure your appointment")),
      t(lang,
        `Wenn du mit dem einverstanden bist, was ich dir geschrieben habe, leiste bitte eine Anzahlung von ${d.depositAmount || "dem vereinbarten Betrag"} – erst dann ist dein Termin verbindlich für dich reserviert.`,
        `If you agree with what I have written to you, please pay a deposit of ${d.depositAmount || "the agreed amount"} – only then is your appointment reserved for you.`),
      `${t(lang, "Meine PayPal-Adresse für meinen Anteil lautet:", "My PayPal address for my share is:")} info@herzblutmadl.com`,
    ].join("\n"));
    const items = d.priceItems ?? [];
    const rows = [
      d.duration ? `${t(lang, "Dauer", "Duration")}: ${d.duration}` : null,
      d.studio ? `Studio: ${d.studio}` : null,
      d.studioAddress ? `${t(lang, "Adresse", "Address")}: ${d.studioAddress}` : null,
      ...(d.totalAmount ? items.map((item) => `${item.label}: ${item.amount}`) : []),
      d.totalAmount ? strong(`${items.length ? t(lang, "Gesamtbetrag", "Total") : t(lang, "Gesamtpreis", "Total price")}: ${d.totalAmount}`) : null,
      d.depositAmount ? `${t(lang, "Anzahlung", "Deposit")}: ${d.depositAmount}` : null,
      d.restAmount ? `${t(lang, "Restbetrag (bar vor Ort)", "Remaining amount (cash on site)")}: ${d.restAmount}` : null,
      d.restAmount ? t(lang, "💶 Bitte bring den Restbetrag in bar zum Termin mit – Kartenzahlung ist vor Ort nicht möglich.", "💶 Please bring the remaining amount in cash – card payment is not possible on site.") : null,
    ].filter(Boolean);
    parts.push(rows.length ? rows.join("\n") : t(lang,
      "Die genaue Höhe der Anzahlung richtet sich nach der gewünschten Dauer der Session. Sobald wir uns über die Stundenzahl einig sind, teile ich dir den exakten Betrag mit.",
      "The exact deposit depends on how long you would like the session to be. As soon as we have agreed on the number of hours, I will tell you the exact amount."));
    const payment = d.depositPartnerPayment || d.depositPartnerEmail;
    if (d.depositPartnerName || d.depositPartnerAmount || payment) {
      parts.push([
        strong(t(lang, "💎 Duo-Termin – Anzahlung geteilt", "💎 Duo appointment – split deposit")),
        `${t(lang, "Ein Teil der Anzahlung geht an", "Part of the deposit goes to")} ${d.depositPartnerName || t(lang, "meine Kollegin", "my colleague")}.`,
        d.depositPartnerAmount ? `${t(lang, "Anteil", "Share")}: ${d.depositPartnerAmount}` : null,
        payment ? `${t(lang, "Zahlung", "Payment")}: ${payment}` : null,
      ].filter(Boolean).join("\n"));
    }
    parts.push(t(lang, "Falls PayPal bei dir nicht klappt, geht zur Not auch eine Sofortüberweisung – schreib mir dafür einfach kurz.", "If PayPal does not work for you, an instant bank transfer is also possible – just send me a short message."));
  }

  if (d.appointmentUrl) {
    parts.push([
      strong(t(lang, "⏳ Dein Countdown läuft", "⏳ Your countdown is running")),
      t(lang,
        "Freu dich schon auf mich: Hier siehst du, wie lange du noch warten musst, dazu Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Dort kannst du mir auch schreiben und deinen Termin am Vortag bestätigen.",
        "Start looking forward to me: here you can see how much longer you have to wait, plus the time, the place and everything you need to do until then. You can also write to me there and confirm your appointment the day before."),
      d.appointmentUrl,
    ].join("\n"));
  }
  parts.push(t(lang,
    "Wenn du noch Fragen hast oder vorab etwas mit mir besprechen möchtest, schreib mir einfach hier.",
    "If you still have questions or would like to discuss something with me beforehand, just write to me here."));
  parts.push(signature);
  return parts.filter(Boolean).join("\n\n");
}
