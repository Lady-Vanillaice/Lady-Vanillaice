/** Fertige Texte für den Admin, auf Deutsch und Englisch. */
import type { CustomerLanguage } from "./customer-language";
import { firstName } from "./countdown-share";

export const contactText = (name: string, lang: CustomerLanguage) =>
  lang === "en"
    ? `Hello ${firstName(name)}, this is Lady Vanilla Ice. I am writing to you about your booking request.`
    : `Hallo ${firstName(name)}, ich melde mich wegen deiner Buchungsanfrage bei Lady Vanilla Ice.`;

/** Erinnerung an Kunden, die länger nicht da waren (Admin → Stammkunden). */
export const comeBackText = (name: string, lang: CustomerLanguage) =>
  (lang === "en"
    ? [
        `Hello ${firstName(name)},`,
        "it is time for your next visit to me. 🖤",
        "You can find my available dates here:\nhttps://www.lady-vanillaice.com/kalender?lang=en",
        "Choose a day and write to me.",
        "Lady Vanilla Ice",
      ]
    : [
        `Hallo ${firstName(name)},`,
        "es wird Zeit für deinen nächsten Besuch bei mir. 🖤",
        "Meine freien Termine findest du hier:\nhttps://www.lady-vanillaice.com/kalender",
        "Such dir einen Tag aus und schreib mir.",
        "Lady Vanilla Ice",
      ]
  ).join("\n\n");

export const reviewText = (lang: CustomerLanguage) =>
  (lang === "en"
    ? [
        "I assume that our time together has left a lasting impression.",
        "Now you will complete one more small task for me: write an honest and detailed review of your session. Describe how you experienced it, which moments impressed you most and what has stayed in your memory.",
        "Leave your review here:\nhttps://www.lady-vanillaice.com/erfahrungsberichte?lang=en",
        "Take a few minutes for it. I read every single review personally.",
        "I am expecting your review. 🖤",
      ]
    : [
        "Ich gehe davon aus, dass unsere gemeinsame Zeit einen bleibenden Eindruck hinterlassen hat.",
        "Jetzt erfüllst du noch eine kleine Aufgabe für mich: Verfasse einen ehrlichen und ausführlichen Erfahrungsbericht über deine Session. Beschreibe, wie du sie erlebt hast, welche Momente dich besonders beeindruckt haben und was dir in Erinnerung geblieben ist.",
        "Deinen Bericht hinterlässt du hier:\nhttps://www.lady-vanillaice.com/erfahrungsberichte",
        "Nimm dir dafür ein paar Minuten Zeit. Ich lese jeden einzelnen Bericht persönlich.",
        "Ich erwarte deinen Bericht. 🖤",
      ]
  ).join("\n\n");

/**
 * Weg zum Studio 60, überall derselbe Text (Termin-Nachricht und Termin-Seite).
 * Der deutsche Text bleibt EINE Zeile und beginnt mit „Beim Studio 60 kannst du direkt vor Ort parken.“:
 * daran erkennt calendar-event-text.ts ihn und lässt ihn im Handy-Kalender weg.
 */
export const STUDIO60_ARRIVAL = {
  de: "Beim Studio 60 kannst du direkt vor Ort parken. Am Parkplatz führt eine Treppe nach oben. Ist die Tür dort offen, geh hinein und nimm die Treppe bis ganz nach oben. Ist die Tür zu, geh vom Parkplatz hinaus, dann links und gleich wieder links. Dort führt eine Treppe hinauf zum Eingang. Klingele bei „Studio60“ und geh dann die Treppe bis ganz nach oben. Oben klingelst du bitte noch einmal, ich erwarte dich dort.",
  en: "You can park directly at Studio 60. There are stairs leading up from the car park. If the door there is open, go in and take the stairs all the way to the top. If the door is closed, leave the car park, turn left and then immediately left again. Stairs there lead up to the entrance. Ring the bell marked “Studio60” and then take the stairs all the way to the top. Please ring once more when you get there; I will be waiting for you.",
};

/** „Studio60, Gärtnerstraße 60, 80992 München — Raum X“ → „Studio60, München“. Straße und Raum gibt es erst bei festem Termin. */
export function studioShortName(location: string) {
  const name = location.split(/,|\s[—–-]\s/)[0].trim();
  if (/(?:stra(?:ß|ss)e|str\.|weg|platz|allee|gasse)\s*\d/i.test(name)) return "";
  const city = location.match(/\b\d{5}\s+([^,—–]+)/)?.[1].trim();
  return name && city && !name.includes(city) ? `${name}, ${city}` : name;
}

/** Vorlage „Anzahlung“. Betrag und PayPal-Adresse ergänzt der Anzahlungshinweis (personal-message-text.ts). */
export const onHoldText = (date: string, time: string, studio: string, lang: CustomerLanguage) => {
  const day = lang === "en" ? date && longDay(date) : date.split("-").reverse().join(".");
  const clock = day && time ? (lang === "en" ? ` at ${time}` : ` um ${time} Uhr`) : "";
  const headline = lang === "en" ? "📅 Your appointment is on hold for you" : "📅 Dein Termin ist vorgemerkt";
  return [headline, day && `${day}${clock}`, studio && `📍 ${studio}`].filter(Boolean).join("\n");
};

/** Textvorlagen in den Buchungsdetails. */
export const MESSAGE_TEMPLATES: ReadonlyArray<{ label: string } & Record<CustomerLanguage, string>> = [
  {
    label: "Anfrage erhalten",
    de: "Danke für deine Anfrage. Ich prüfe den gewünschten Termin und melde mich schnellstmöglich mit einer verbindlichen Rückmeldung.",
    en: "Thank you for your request. I will check the date you asked for and get back to you with a definite answer as soon as possible.",
  },
  {
    label: "Termin-Erinnerung",
    de: "Ich freue mich auf unseren Termin. Bitte sei pünktlich und melde dich kurz, falls sich bei deiner Anreise etwas ändert.",
    en: "I am looking forward to our appointment. Please be on time and let me know if anything changes on your way here.",
  },
  {
    label: "Danke danach",
    de: "Danke für dein Vertrauen und unsere gemeinsame Zeit. Ich wünsche dir einen angenehmen Nachklang.",
    en: "Thank you for your trust and our time together. I hope you enjoy the afterglow.",
  },
];

const DAY = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", DAY);
const euro = (value: number) => `${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const PAYMENT: Record<string, string> = { "überweisung": "bank transfer", bar: "cash", karte: "card", sonstige: "other", "sofortüberweisung": "instant transfer" };

/** Englische Fassung von „Termin fixiert · Zahlung, Adresse & Anfahrt“. */
export function fixedAppointmentTextEn(a: {
  name: string; date: string; time: string; minutes: number; studio: string; address: string; duoPartner: string | null;
  deposit: number; depositMethod: string; depositPaidDate: string; noDeposit: boolean; rest: number; restPaidDate: string; directions: string | null;
}) {
  const method = a.depositMethod.trim();
  return [
    `Hello ${firstName(a.name)},`,
    "",
    "your appointment is now confirmed.",
    "",
    `Appointment: ${a.date ? longDay(a.date) : "to be arranged"}${a.time ? ` at ${a.time}` : ""}`,
    `Duration: ${a.minutes > 0 ? `${a.minutes} minutes${a.minutes % 60 === 0 ? ` (${a.minutes / 60} ${a.minutes === 60 ? "hr" : "hrs"})` : ""}` : "to be arranged"}`,
    `Location: ${a.studio || "to be arranged"}`,
    a.address ? `Address: ${a.address}` : null,
    `Session: ${a.duoPartner === null ? "Single session" : `Duo session${a.duoPartner ? ` with ${a.duoPartner}` : ""}`}`,
    "",
    a.noDeposit ? "Deposit: not required" : `Deposit already paid: ${euro(a.deposit)}${method ? ` by ${PAYMENT[method.toLowerCase()] ?? method}` : ""}`,
    !a.noDeposit && a.depositPaidDate ? `Deposit received on: ${longDay(a.depositPaidDate)}` : null,
    `Remaining amount: ${euro(a.rest)} – please pay in cash on site.`,
    a.restPaidDate ? `Received on site on: ${longDay(a.restPaidDate)}` : null,
    "",
    "Address & directions",
    "Here you will find all the important information about the address and how to get there. Please allow enough time for your journey and ring the bell punctually at the agreed time.",
    /studio\s*60/i.test(a.studio)
      ? STUDIO60_ARRIVAL.en
      : a.directions,
    "",
    "What happens on site",
    "After you arrive, we will first have a preliminary talk. Then you can take a shower. After that I will take you to the room and the actual session begins. At the end we will take time for a talk afterwards.",
    "",
    "I am looking forward to our appointment.",
    "",
    "Kind regards\nLady Vanilla Ice",
  ].filter((line): line is string => line !== null).join("\n");
}
