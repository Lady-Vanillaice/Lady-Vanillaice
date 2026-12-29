/**
 * Macht aus den (deutsch gebauten) Angaben einer Kunden-Mail die englische Fassung.
 * Eigene Texte der Lady und des Kunden bleiben, wie sie geschrieben wurden.
 */
import type { CustomerLanguage } from "@/lib/customer-language";
import { firstName } from "@/lib/countdown-share";

/** Mails, die an Kunden gehen. Alles andere geht an den Admin und bleibt deutsch. */
const GUEST_TEMPLATES = new Set([
  "appointment-countdown", "booking-confirmation", "booking-confirmed", "booking-declined", "booking-followup",
  "booking-reminder", "chat-reply", "chat-welcome", "contentdreh-reply", "duo-price-confirmation",
  "payment-reminder", "personal-message", "worn-items-offer",
]);
export const isGuestTemplate = (name: string) => GUEST_TEMPLATES.has(name);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WORDS: Record<string, string> = {
  Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday",
  Januar: "January", Februar: "February", "März": "March", April: "April", Mai: "May", Juni: "June", Juli: "July", August: "August",
  September: "September", Oktober: "October", November: "November", Dezember: "December",
  Minuten: "minutes", Minute: "minute", Stunden: "hours", Stunde: "hour", Bilder: "pictures",
};

const PHRASES: Record<string, string> = {
  "noch offen": "to be arranged",
  "Diese Leistungen biete ich nicht an — bitte suche dir hierfür eine andere Domina.":
    "I do not offer these services — please look for another dominatrix for this.",
  "Leider ist der gebuchte Termin bereits belegt — bitte versuche es erneut über meinen Kalender.":
    "Unfortunately, the time you booked is already taken — please try again using my calendar.",
  "Aktuell zählen diese Praktiken noch nicht zu meinem Gebiet — bitte versuch es in 1–2 Monaten nochmal.":
    "These practices are not part of what I offer at the moment — please try again in 1–2 months.",
  "Leider habe ich von dir keine Antwort mehr erhalten — bitte melde dich erneut, falls du weiterhin an einem Termin interessiert bist.":
    "Unfortunately, I have not heard back from you — please get in touch again if you are still interested in an appointment.",
  Vorbereitung: "Preparation", "Getragene Wäsche": "Worn items", Langzeiterziehung: "Long-term training", "Cam-Session": "Cam session",
};

/** Datum, Dauer, Session-Art und feste Sätze. */
export function toEnglish(text: string): string {
  const whole = PHRASES[text.trim()];
  if (whole) return whole;
  return text
    .replace(/Custom Content Anfrage/g, "Custom content request")
    .replace(/Content[ -]Dreh/g, "Content shoot")
    .replace(/Nur Liegezeit/g, "Restraint time only")
    .replace(/Liegezeit/g, "Restraint time")
    .replace(/Vorbereitung \(Paket ([^)]+)\)/g, "Preparation ($1 package)")
    .replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (all, d, m, y) => (MONTHS[Number(m) - 1] ? `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}` : all))
    .replace(/\b(\d{1,2})\. (?=[A-ZÄ][a-zä]+)/g, "$1 ")
    .replace(/(\d),(\d+)(?= (?:Std|Stunde))/g, "$1.$2")
    .replace(/(\d) Std\.?/g, (_all, n) => (n === "1" ? "1 hr" : `${n} hrs`))
    .replace(/ um (?=\d{1,2}:\d{2})/g, " at ")
    .replace(/(\d{1,2}:\d{2}) Uhr/g, "$1")
    .replace(/(Duo Session) mit /g, "$1 with ")
    .replace(/[A-Za-zÄÖÜäöüß]+/g, (word) => WORDS[word] ?? word);
}

/** 1.200,50 € wird zu 1,200.50 € */
const amount = (text: string) => text.replace(/\d[\d.,]*/g, (n) => n.replace(/[.,]/g, (c) => (c === "." ? "," : ".")));

/** Überschriften, die das Buchungsformular selbst in die Nachricht des Kunden schreibt. */
const HEADINGS: Array<[RegExp, string]> = [
  [/^Erfahrung:$/gm, "Experience:"], [/^Vorlieben & Wünsche:$/gm, "Preferences & wishes:"], [/^Tabus & Grenzen:$/gm, "Taboos & limits:"],
  [/^Gesundheitliche Hinweise:$/gm, "Health notes:"], [/^Weitere Nachricht:$/gm, "Further message:"], [/^Wunschvorstellung:$/gm, "What you have in mind:"],
];

/** Links zur Homepage öffnen gleich die englische Seite. */
export function englishUrl(url: string) {
  try {
    const parsed = new URL(url);
    if (!/(^|\.)lady-vanillaice\.com$/.test(parsed.hostname)) return url;
    parsed.searchParams.set("lang", "en");
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Anrede nur mit Vornamen und alle Angaben in der Sprache des Kunden. */
export function localizeGuestData(data: Record<string, any>, lang: CustomerLanguage): Record<string, any> {
  const out: Record<string, any> = { ...data, lang };
  for (const key of ["guestName", "name"]) if (typeof out[key] === "string") out[key] = firstName(out[key]) || undefined;
  if (lang !== "en") return out;
  const each = (keys: string[], change: (text: string) => string) => {
    for (const key of keys) if (typeof out[key] === "string") out[key] = change(out[key]);
  };
  each(["wishDate", "proposedDate", "duration", "session", "reasonText", "topic"], toEnglish);
  each(["totalAmount", "depositAmount", "restAmount", "depositPartnerAmount", "payAmount"], amount);
  each(["appointmentUrl", "payUrl", "chatUrl", "link", "reviewUrl", "acceptUrl", "declineUrl"], englishUrl);
  if (typeof out.message === "string") out.message = HEADINGS.reduce((text, [from, to]) => text.replace(from, to), out.message);
  if (Array.isArray(out.priceItems)) {
    out.priceItems = out.priceItems.map((item: { label: string; amount: string }) => ({ label: toEnglish(item.label), amount: amount(item.amount) }));
  }
  return out;
}
