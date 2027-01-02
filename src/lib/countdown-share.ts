/** Gemeinsame Regeln für den Countdown-Link (Mail und WhatsApp). */
import type { CustomerLanguage } from "./customer-language";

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

/** Nummer für WhatsApp und SMS (nur Ziffern mit Ländervorwahl): aus dem Telefonfeld, sonst aus „Kontakt: …“ oder „WhatsApp: …“ in der Buchung. */
export function whatsappNumber(phone: string | null | undefined, message?: string | null): string {
  for (const raw of [phone, message?.match(/^(?:Kontakt|WhatsApp(?:\/Telefon)?):\s*(.+)$/m)?.[1]]) {
    const candidate = (raw ?? "").replace(/\(0\)/g, "").match(/\+?\d[\d\s()/.-]{6,}\d/)?.[0];
    if (!candidate) continue;
    const digits = candidate.replace(/\D/g, "").replace(/^00/, "").replace(/^0(?=491[567]\d{8})/, "").replace(/^0/, "49");
    if (digits.length >= 9 && digits.length <= 15) return digits;
  }
  return "";
}

/** Anrede nur mit Vornamen (Wunsch 27.12.2026). Paare wie „Anna & Tom“ und Pseudonyme aus einem Wort bleiben. */
export function firstName(name: string | null | undefined): string {
  const full = String(name ?? "").trim().replace(/\s+/g, " ");
  if (/\s(?:&|\+|und|and)\s/i.test(full)) return full;
  const [last, first] = full.split(/\s*,\s*/);
  const plain = (first || last || "").replace(/^(?:(?:herr|frau|dr\.?|prof\.?)\s+)+/i, "");
  return plain.split(" ")[0] || full;
}

/** Was der Kunde auf der Termin-Seite noch eintragen soll. */
export type MissingInfo = ("vorlieben" | "tabus" | "safeword")[];

/** Satz für WhatsApp, SMS und E-Mail. Fehlt nichts, bleibt er weg. */
export function missingInfoText(missing: MissingInfo | null | undefined, lang: CustomerLanguage = "de"): string | null {
  if (!missing?.length) return null;
  const words = lang === "en"
    ? { vorlieben: "your preferences", tabus: "your taboos", safeword: "your safeword" }
    : { vorlieben: "deine Vorlieben", tabus: "deine Tabus", safeword: "dein Safeword" };
  const list = missing.map((field) => words[field]);
  const text = list.length > 1 ? `${list.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "und"} ${list.at(-1)}` : list[0];
  return lang === "en"
    ? `I still need ${text} from you. Please enter this on the same page.`
    : `Mir ${list.length > 1 || missing[0] !== "safeword" ? "fehlen" : "fehlt"} noch ${text}. Trag das bitte auf derselben Seite ein.`;
}

export function countdownWhatsappText(name: string, start: string | null, fixed: boolean, url: string, lang: CustomerLanguage = "de", missing?: MissingInfo): string {
  const ask = missingInfoText(missing, lang);
  if (lang === "en") {
    const helloEn = `Hello ${firstName(name)}`.trim();
    const link = `${url}?lang=en`;
    const whenEn = start
      ? new Date(start).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })
      : null;
    if (!fixed) return `${helloEn}, here is your appointment page with a countdown and everything you still need to do: ${link}${ask ? `\n\n${ask}` : ""}`;
    return [
      `${helloEn},`,
      `your appointment is set${whenEn ? `: ${whenEn}` : ""}. ⏳ Your countdown starts now, and you may already look forward to me.`,
      `Here you can see how much longer you have to wait and what you need to do until then:\n${link}`,
      ask,
      "Lady Vanilla Ice",
    ].filter(Boolean).join("\n\n");
  }
  const hello = `Hallo ${firstName(name)}`.trim();
  const when = start
    ? new Date(start).toLocaleString("de-DE", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) + " Uhr"
    : null;
  if (!fixed) return `${hello}, hier ist deine Termin-Seite mit Countdown und allem, was du noch erledigen musst: ${url}${ask ? `\n\n${ask}` : ""}`;
  return [
    `${hello},`,
    `dein Termin steht fest${when ? `: ${when}` : ""}. ⏳ Ab jetzt läuft dein Countdown, und du darfst dich schon auf mich freuen.`,
    `Hier siehst du, wie lange du noch warten musst und was du bis dahin erledigen sollst:\n${url}`,
    ask,
    "Lady Vanilla Ice",
  ].filter(Boolean).join("\n\n");
}
