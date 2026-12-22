/**
 * Beschreibungstext eines Termins für die Kalender-App am Handy (iCal-Abo).
 * Kalender-Apps zeigen nur einfachen Text: deshalb kurze Kopfzeilen mit Symbol,
 * Wichtiges (Geld, Kontakt, Safeword, Tabus) zuerst und nichts doppelt.
 *
 * Es wird nur die Anzeige sortiert, die Buchung selbst bleibt unverändert.
 * Unbekannter Text landet unter „Notiz“, damit nichts verloren geht.
 */
export type CalendarEventBooking = {
  guest_email?: string | null;
  guest_phone?: string | null;
  duration?: string | null;
  duration_minutes?: number | null;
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

/** Reihenfolge und Überschriften im Kalender. */
const LAYOUT: Array<[SectionKey, string]> = [
  ["safeword", "🔑 SAFEWORD"],
  ["tabus", "🛑 TABUS & GRENZEN"],
  ["gesundheit", "🩺 GESUNDHEIT"],
  ["vorlieben", "❤️ VORLIEBEN & WÜNSCHE"],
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
  /^(?:Session-Art:.*|Jolie-Termin-ID:.*|\[\[[^\]]*\]\]|Manuell durch Admin eingetragen\..*|Automatisch von Jolie übernommen\.)$/i;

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

function durationLabel(b: CalendarEventBooking) {
  const minutes = b.duration_minutes;
  if (!minutes) return b.duration?.trim() || null;
  return minutes < 60
    ? `${minutes} Minuten`
    : `${minutes} Minuten (${(minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Std.)`;
}

export function calendarEventText(b: CalendarEventBooking): string {
  const request = parseText(b.message);
  const note = parseText(b.admin_note);

  const head: string[] = [];
  const onsite = Number(b.bar ?? 0);
  const deposit = Number(b.anzahlung ?? 0);
  const method = note.method ?? request.method;
  if (onsite > 0)
    head.push(`💶 Vor Ort: ${euro(onsite)}${method ? ` (${method})` : ""}`);
  if (deposit > 0) {
    head.push(
      b.anzahlung_paid
        ? `✅ Anzahlung: ${euro(deposit)} erhalten${b.anzahlung_method ? ` (${b.anzahlung_method})` : ""}`
        : `⚠️ Anzahlung: ${euro(deposit)} noch offen`,
    );
  }
  for (const line of new Set([...request.surcharges, ...note.surcharges]))
    head.push(`➕ ${line}`);
  const duration = durationLabel(b);
  if (duration) head.push(`⏱️ ${duration}`);

  const contact: string[] = [];
  const seen = new Set<string>();
  for (const phone of [b.guest_phone, ...request.phones, ...note.phones]) {
    const value = phone?.trim();
    if (!value) continue;
    const key = value.replace(/\D/g, "").slice(-9) || norm(value);
    if (seen.has(key)) continue;
    seen.add(key);
    contact.push(`📱 ${value}`);
  }
  // Platzhalter-Adressen von Hand eingetragener Termine sind keine echten E-Mails.
  if (b.guest_email && !/@intern\.local$/i.test(b.guest_email))
    contact.push(`✉️ ${b.guest_email}`);
  const source = request.source ?? note.source;
  if (source) contact.push(`👋 Kam über ${source}`);

  const blocks = [head.join("\n"), contact.join("\n")];
  for (const [key, title] of LAYOUT) {
    let text = merge(request.sections[key], note.sections[key]);
    if (key === "ausweich")
      text = text
        .replace(/^Datum:\s*/i, "")
        .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3.$2.$1");
    if (text) blocks.push(`${title}\n${text}`);
  }
  const answer = personalMessage(b.confirmation_note);
  if (answer) blocks.push(`↩️ DEINE ANTWORT AN DEN KUNDEN\n${answer}`);

  return blocks.filter(Boolean).join("\n\n");
}
