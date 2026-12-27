import type { CalendarCustomerInfo } from "./calendar-history.server";
import type { PastSession } from "./calendar-history";

/**
 * Beschreibungstext eines Termins für die Kalender-App am Handy (iCal-Abo).
 * Kalender-Apps zeigen nur einfachen Text: deshalb kurze Kopfzeilen mit Symbol.
 * Reihenfolge ist Wunsch der Person: Anzahlung, vor Ort, Kontakt, Vorlieben,
 * Tabus, Safeword, frühere Sessions, danach der Rest.
 *
 * Es wird nur die Anzeige sortiert, die Buchung selbst bleibt unverändert.
 * Unbekannter Text landet unter „Notiz“, damit nichts verloren geht.
 */
export type CalendarEventBooking = {
  guest_email?: string | null;
  guest_phone?: string | null;
  message?: string | null;
  admin_note?: string | null;
  confirmation_note?: string | null;
  anzahlung?: number | string | null;
  anzahlung_paid?: boolean | null;
  anzahlung_method?: string | null;
  bar?: number | string | null;
};

type SectionKey =
  | "safeword"
  | "tabus"
  | "gesundheit"
  | "vorlieben"
  | "outfit"
  | "wunsch"
  | "erfahrung"
  | "spielwelt"
  | "liegezeit"
  | "vorbereitung"
  | "nachricht"
  | "notiz"
  | "ausweich";
type Sections = Partial<Record<SectionKey, string>>;

/** Stehen immer da, auch wenn nichts angegeben wurde. */
const MAIN_LAYOUT: Array<["vorlieben" | "tabus" | "safeword", string]> = [
  ["vorlieben", "❤️ VORLIEBEN & WÜNSCHE"],
  ["tabus", "🛑 TABUS & GRENZEN"],
  ["safeword", "🔑 SAFEWORD"],
];

/** Weitere Angaben unter den früheren Sessions, nur wenn vorhanden. */
const MORE_LAYOUT: Array<[SectionKey, string]> = [
  ["wunsch", "🎬 CUSTOM-WUNSCH"],
  ["outfit", "👠 OUTFIT"],
  ["erfahrung", "⭐ ERFAHRUNG"],
  ["spielwelt", "🎭 SPIELWELT"],
  ["liegezeit", "⛓️ LIEGEZEIT"],
  ["vorbereitung", "📲 VORBEREITUNG"],
  ["nachricht", "💬 NACHRICHT VOM KUNDEN"],
  ["notiz", "📝 NOTIZ"],
  ["ausweich", "🔁 AUSWEICHTERMIN"],
];

/** Zeile besteht nur aus der Überschrift, der Text folgt darunter. */
const BLOCK_HEADINGS: Record<string, SectionKey> = {
  "vorlieben & wünsche": "vorlieben",
  vorlieben: "vorlieben",
  "tabus & grenzen": "tabus",
  tabus: "tabus",
  "gesundheitliche hinweise": "gesundheit",
  safeword: "safeword",
  erfahrung: "erfahrung",
  "outfit / kleidung": "outfit",
  "custom-content-wunsch": "wunsch",
  "weitere nachricht": "nachricht",
  nachricht: "nachricht",
  "weitere notiz": "notiz",
};

/** Überschrift und Text in einer Zeile („Spielwelt: …“), nur am Absatzanfang. */
const INLINE_HEADINGS: Record<string, SectionKey> = {
  spielwelt: "spielwelt",
  liegezeit: "liegezeit",
  ausweichtermin: "ausweich",
};

const DROP_LINE =
  /^(?:Session-Art:.*|Einwilligung:.*|Jolie-Termin-ID:.*|Jolie-Bestätigung:.*|\[\[[^\]]*\]\]|Manuell durch Admin eingetragen\..*|Automatisch von Jolie übernommen\.)$/i;

type Parsed = {
  sections: Sections;
  phones: string[];
  source: string | null;
  method: string | null;
  surcharges: string[];
};

function parseText(value: string | null | undefined): Parsed {
  const collected: Partial<Record<SectionKey, string[]>> = {};
  const result: Parsed = {
    sections: {},
    phones: [],
    source: null,
    method: null,
    surcharges: [],
  };
  const add = (key: SectionKey, line: string) =>
    (collected[key] ??= []).push(line);
  let current: SectionKey | "technik" | "art" = "notiz";
  let paragraphStart = true;

  for (const raw of (value ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const atStart = paragraphStart;
    paragraphStart = !line;

    const marker = line
      .match(
        /^[—-]\s*(Session-Art|Technische Buchungsdaten|Ausweichtermin|Vorbereitung)\s*[—-]$/i,
      )?.[1]
      ?.toLowerCase();
    if (marker) {
      current =
        marker === "session-art"
          ? "art"
          : marker === "ausweichtermin"
            ? "ausweich"
            : marker === "vorbereitung"
              ? "vorbereitung"
              : "technik";
      paragraphStart = true;
      continue;
    }
    if (line === "—") {
      current = "notiz";
      paragraphStart = true;
      continue;
    }

    const rest = line.match(/^\[RESTZAHLUNG:\s*([^\]]+)\]$/i);
    const onsite = line.match(/^Vor Ort Zahlungsmethode:\s*(.*)$/i);
    if (rest || onsite) {
      result.method =
        (rest?.[1] ?? (result.method || onsite?.[1]) ?? "").trim() || null;
      continue;
    }
    if (DROP_LINE.test(line)) continue;
    if (/^(?:Latex|Liegezeit|Vorbereitung)-Aufpreis:/i.test(line)) {
      result.surcharges.push(line);
      continue;
    }

    const heading = line.match(/^([^:]{3,30}):$/)?.[1]?.toLowerCase();
    if (heading && Object.hasOwn(BLOCK_HEADINGS, heading)) {
      current = BLOCK_HEADINGS[heading];
      continue;
    }

    // Ein Safeword soll immer oben stehen, egal wo es notiert wurde.
    const safeword = line.match(/^Safeword:\s+(.+)$/i)?.[1];
    if (safeword) {
      add("safeword", safeword);
      continue;
    }

    if (atStart || current === "technik") {
      const inline = line.match(/^([^:]{3,20}):\s+(.+)$/);
      const label = inline?.[1]?.toLowerCase() ?? "";
      const text = inline?.[2]?.trim() ?? "";
      if (label === "whatsapp" || label === "kontakt") {
        result.phones.push(text);
        paragraphStart = true;
        continue;
      }
      if (label === "quelle") {
        result.source = text;
        paragraphStart = true;
        continue;
      }
      if (label === "wunschtermin") continue;
      if (label === "notiz") {
        current = "notiz";
        add("notiz", text);
        continue;
      }
      if (inline && Object.hasOwn(INLINE_HEADINGS, label)) {
        add(INLINE_HEADINGS[label], text);
        paragraphStart = true;
        continue;
      }
    }

    if (current === "technik") {
      if (line && !/^(?:Gewünschter Start|Dauer):/i.test(line))
        add("notiz", line);
      continue;
    }
    if (current === "art") {
      // „Duo Session (mit …)“ steht schon im Titel des Termins.
      if (line && !/^(?:Duo|Single) Session/i.test(line)) add("notiz", line);
      continue;
    }
    add(current, raw.trimEnd());
  }

  for (const [key, lines] of Object.entries(collected) as Array<
    [SectionKey, string[]]
  >) {
    const text = tidy(lines.join("\n"));
    if (text) result.sections[key] = text;
  }
  return result;
}

/** Leere Angaben („-“) weglassen, höchstens eine Leerzeile. */
function tidy(text: string) {
  const clean = text.replace(/\n[ \t]*\n(?:[ \t]*\n)*/g, "\n\n").trim();
  return /^[-–—.\s]*$/.test(clean) ? "" : clean;
}

const norm = (text: string) =>
  text.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

/** Anfrage und Notiz enthalten oft denselben Text: nur einmal zeigen. */
function merge(a: string | undefined, b: string | undefined) {
  if (!a || !b) return a || b || "";
  if (norm(a).includes(norm(b))) return a;
  if (norm(b).includes(norm(a))) return b;
  return `${a}\n\n${b}`;
}

/** Zeilen aus der automatischen Bestätigungs-Mail (Adresse, Anfahrt, Ablauf …). */
const STANDARD_MAIL_LINES = [
  /^Hallo .*,$/,
  /^dein Termin ist hiermit verbindlich fixiert\.$/i,
  /^FIXIERT!/,
  /^(?:Termin|Dauer|Ort|Adresse|Session|Bar|Anzahlung|Anzahlung bereits geleistet|Anzahlung erhalten am|Restbetrag|Vor Ort erhalten am): /,
  /^Adresse & Anfahrt$/,
  /^Hier erhältst du alle wichtigen Informationen zu Adresse und Anfahrt\./,
  /^Beim Studio 60 kannst du direkt vor Ort parken\./,
  /^Parken kannst du drinnen am Parkplatz\./,
  /^Ablauf vor Ort$/,
  /^Nach deiner Ankunft führen wir zuerst ein Vorgespräch\./,
  /^Ich freue mich auf unseren Termin\.(?: Bitte sei pünktlich.*)?$/,
  /^Liebe Grüße$/,
  /^Lady Vanilla ?Ice$/i,
  /^Danke für deine Anfrage\. Ich prüfe den gewünschten Termin/,
  /^Dein Termin ist vorgemerkt\. Bitte überweise die vereinbarte Anzahlung/,
  /^Danke für dein Vertrauen und unsere gemeinsame Zeit\./,
];

function personalMessage(note: string | null | undefined) {
  return tidy(
    (note ?? "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .filter((line) => !STANDARD_MAIL_LINES.some((re) => re.test(line.trim())))
      .join("\n"),
  );
}

const euro = (value: number) =>
  `${value.toLocaleString("de-DE", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })} €`;

const MAX_SESSIONS = 3;
const MAX_ACTIVITY_LENGTH = 700;

function pastSessionText(session: PastSession) {
  const head = [
    `📅 ${session.date}`,
    session.partner ? `Duo mit ${session.partner}` : "Single",
  ].join(" · ");
  const place = `📍 ${session.place ?? "Ort nicht eingetragen"} · ${session.room ? `Raum: ${session.room}` : "Raum nicht eingetragen"}`;
  const full = tidy(session.activities ?? "");
  const short = Array.from(full)
    .slice(0, MAX_ACTIVITY_LENGTH)
    .join("")
    .trimEnd();
  const activities = !full
    ? "Ablauf nicht eingetragen"
    : short.length < full.length
      ? `${short} … (Rest im Admin)`
      : full;
  return [head, place, activities].join("\n");
}

function historyText(past: PastSession[], isDuo: boolean) {
  const sure = past.filter((session) => session.sure);
  const list = sure.length ? sure : past;
  if (!list.length && isDuo)
    return "🆕 ERSTES DUO\nBisher keine gemeinsame Duo-Session eingetragen.";
  if (!list.length)
    return "🆕 ERSTE SESSION\nBisher keine gemeinsame Session eingetragen.";
  const title = sure.length
    ? `🔁 SCHON DA GEWESEN: ${sure.length} ${isDuo ? "Duo-" : ""}${sure.length === 1 ? "Session" : "Sessions"}`
    : "❓ VIELLEICHT SCHON DA GEWESEN\nGleicher Name, bitte prüfen, ob es derselbe Kunde ist:";
  const older = list.length - MAX_SESSIONS;
  return [
    title,
    ...list.slice(0, MAX_SESSIONS).map(pastSessionText),
    older > 0 ? `+ ${older} ältere (im Admin beim Kunden)` : null,
  ]
    .filter(Boolean)
    .join("\n\n")
    .replace(`${title}\n\n`, `${title}\n`);
}

/** Anfragen über die Homepage haben keine „Quelle“, von Hand eingetragene schon. */
function contactText(b: CalendarEventBooking, request: Parsed, note: Parsed) {
  const isManual =
    /Manuell durch Admin eingetragen|Custom Content – manuell/i.test(
      b.message ?? "",
    );
  const source =
    request.source ??
    note.source ??
    (isManual || !b.message ? null : "Homepage");
  const lines = [`💬 Kontakt über: ${source ?? "nicht eingetragen"}`];
  const seen = new Set<string>();
  for (const phone of [b.guest_phone, ...request.phones, ...note.phones]) {
    const value = phone?.trim();
    if (!value) continue;
    const key = value.replace(/\D/g, "").slice(-9) || norm(value);
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`📱 ${value}`);
  }
  // Platzhalter-Adressen von Hand eingetragener Termine sind keine echten E-Mails.
  if (b.guest_email && !/@intern\.local$/i.test(b.guest_email))
    lines.push(`✉️ ${b.guest_email}`);
  return lines.join("\n");
}

export function calendarEventText(
  b: CalendarEventBooking,
  customer?: CalendarCustomerInfo | null,
): string {
  const request = parseText(b.message);
  const note = parseText(b.admin_note);

  const money: string[] = [];
  const onsite = Number(b.bar ?? 0);
  const deposit = Number(b.anzahlung ?? 0);
  const method = note.method ?? request.method;
  if (deposit <= 0) money.push("➖ Anzahlung: keine");
  else if (b.anzahlung_paid)
    money.push(
      `✅ Anzahlung: ${euro(deposit)} erhalten${b.anzahlung_method ? ` (${b.anzahlung_method})` : ""}`,
    );
  else money.push(`⚠️ Anzahlung: ${euro(deposit)} noch offen`);
  money.push(
    `💶 Vor Ort zu zahlen: ${euro(onsite)}${onsite > 0 && method ? ` (${method})` : ""}`,
  );
  for (const line of new Set([...request.surcharges, ...note.surcharges]))
    money.push(`➕ ${line}`);

  const blocks = [money.join("\n"), contactText(b, request, note)];
  const section = (key: SectionKey) =>
    merge(request.sections[key], note.sections[key]);

  for (const [key, title] of MAIN_LAYOUT) {
    const saved = tidy(customer?.profile[key] ?? "");
    const text =
      section(key) ||
      (saved
        ? `${saved}\n(aus dem Kundenprofil)`
        : customer
          ? "Nicht angegeben"
          : "");
    if (text) blocks.push(`${title}\n${text}`);
  }
  const health =
    section("gesundheit") || tidy(customer?.profile.gesundheit ?? "");
  if (health) blocks.push(`🩺 GESUNDHEIT\n${health}`);

  // Ohne geladene Kundendaten (Fehler, alte Termine) nichts behaupten.
  if (customer) blocks.push(historyText(customer.past, customer.isDuo));

  for (const [key, title] of MORE_LAYOUT) {
    let text = section(key);
    if (key === "ausweich")
      text = text
        .replace(/^Datum:\s*/i, "")
        .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3.$2.$1");
    if (text) blocks.push(`${title}\n${text}`);
  }
  const answer = personalMessage(b.confirmation_note);
  if (answer) blocks.push(`↩️ DEINE ANTWORT AN DEN KUNDEN\n${answer}`);

  return blocks.join("\n\n");
}
