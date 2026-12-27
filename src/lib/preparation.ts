/**
 * „Vorbereitung“: Zusatz-Paket zu einer Session.
 * Bis zum Termin bekommt der Gast Bilder / Sprachnachrichten per WhatsApp.
 *
 *  - Basis:    1 Nachricht pro Woche (Mo)
 *  - Plus:     2 Nachrichten pro Woche (Mo, Fr)
 *  - Intensiv: 3 Nachrichten pro Woche (Mo, Mi, Fr)
 *
 * Die Tage sind dieselben wie bei der Langzeiterziehung, damit alles auf
 * dieselben Arbeitstage fällt. Der Preis richtet sich nach den Tagen bis zum
 * Termin (Wochenpreis anteilig, mindestens eine Woche) und wird immer auf
 * volle 5 € gerundet.
 *
 * Gespeichert wird nichts in neuen Spalten: Die Auswahl steht als Block in
 * der Buchungsnachricht, die Wochenpreise liegen in site_content.
 */

export type PrepPaket = "Basis" | "Plus" | "Intensiv";

export const PREP_PACKAGES: Array<{ key: PrepPaket; perWeek: number; weekdays: number[] }> = [
  { key: "Basis", perWeek: 1, weekdays: [1] },
  { key: "Plus", perWeek: 2, weekdays: [1, 5] },
  { key: "Intensiv", perWeek: 3, weekdays: [1, 3, 5] },
];

export const PREP_PRICES_SLUG = "vorbereitung-preise";
export const DEFAULT_PREP_PRICES: Record<PrepPaket, number> = { Basis: 50, Plus: 85, Intensiv: 110 };
/** So viele Tage muss der Termin mindestens entfernt sein. */
export const PREP_MIN_DAYS = 3;

export function parsePrepPrices(body: string | null | undefined): Record<PrepPaket, number> {
  const out = { ...DEFAULT_PREP_PRICES };
  try {
    const raw = JSON.parse(String(body ?? "")) as Record<string, unknown>;
    for (const p of PREP_PACKAGES) {
      const n = Number(raw?.[p.key]);
      if (Number.isFinite(n) && n > 0) out[p.key] = Math.round(n);
    }
  } catch {
    /* Standardpreise */
  }
  return out;
}

export function prepMessagesLabel(perWeek: number, lang: "de" | "en" = "de") {
  if (lang === "en") return `${perWeek} message${perWeek === 1 ? "" : "s"} per week`;
  return `${perWeek} Nachricht${perWeek === 1 ? "" : "en"} pro Woche`;
}

export function roundTo5(value: number) {
  return Math.round(value / 5) * 5;
}

/** Preis: Wochenpreis anteilig nach Tagen, mindestens eine Woche, auf 5 € gerundet. */
export function prepPrice(weekly: number, days: number) {
  return Math.max(roundTo5(weekly), roundTo5((weekly * Math.max(days, 7)) / 7));
}

function addDays(iso: string, days: number) {
  const t = new Date(`${iso}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

function weekday(iso: string) {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

export function daysBetween(fromKey: string, toKey: string) {
  return Math.round((Date.parse(`${toKey}T12:00:00Z`) - Date.parse(`${fromKey}T12:00:00Z`)) / 86_400_000);
}

export function berlinDateKey(value: string | Date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

export function prepPackage(paket: string) {
  const p = paket.toLowerCase();
  return PREP_PACKAGES.find((x) => p.includes(x.key.toLowerCase())) ?? PREP_PACKAGES[0];
}

/**
 * Nachrichten-Tage: nach dem Buchungstag bis zum Tag vor der Session.
 * Fällt kein fester Wochentag in den Zeitraum, gibt es eine Nachricht am Vortag.
 */
export function prepDates(paket: string, fromKey: string, sessionKey: string): string[] {
  const { weekdays } = prepPackage(paket);
  const out: string[] = [];
  let d = addDays(fromKey, 1);
  let guard = 0;
  while (d < sessionKey && guard++ < 400) {
    if (weekdays.includes(weekday(d))) out.push(d);
    d = addDays(d, 1);
  }
  const dayBefore = addDays(sessionKey, -1);
  if (!out.length && dayBefore > fromKey) out.push(dayBefore);
  return out;
}

/* ---------- Block in der Buchungsnachricht ---------- */

const fmt = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
};

export function prepMessageBlock(paket: PrepPaket, fromKey: string, sessionKey: string, price: number) {
  const pkg = prepPackage(paket);
  const days = daysBetween(fromKey, sessionKey);
  return [
    "— Vorbereitung —",
    `Paket ${pkg.key} · ${prepMessagesLabel(pkg.perWeek)}`,
    `ab ${fmt(fromKey)} bis zur Session (${days} Tage)`,
    `Preis: ${price} €`,
  ].join("\n");
}

export function parsePrepBlock(message: string | null | undefined): { paket: PrepPaket; ab: string; preis: number | null } | null {
  const m = String(message ?? "").match(/— Vorbereitung —\s*\nPaket (Basis|Plus|Intensiv)[^\n]*\nab (\d{2})\.(\d{2})\.(\d{4})[^\n]*(?:\nPreis:\s*(\d+))?/);
  if (!m) return null;
  return { paket: m[1] as PrepPaket, ab: `${m[4]}-${m[3]}-${m[2]}`, preis: m[5] ? Number(m[5]) : null };
}

export type PrepClient = {
  bookingId: string;
  kunde: string;
  phone: string | null;
  paket: PrepPaket;
  ab: string;
  sessionKey: string;
  preis: number | null;
  /** „anfrage“ = später über die Seite /vorbereitung gebucht (ohne Buchung im Kalender) */
  source?: "booking" | "anfrage";
};

/**
 * Handynummer für wa.me-Links (nur Ziffern mit Ländervorwahl).
 * Auch der häufige Tippfehler „049176…“ (statt 0049 oder +49) wird erkannt.
 */
export function whatsappNumber(phone: string | null | undefined) {
  const raw = String(phone ?? "").replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
  if (raw.startsWith("+")) return raw.replace(/\+/g, "");
  if (raw.startsWith("00")) return raw.slice(2);
  if (/^0491[567]\d{8,}$/.test(raw)) return raw.slice(1);
  return raw.replace(/^0/, "49");
}

/** Ideen-Schlüssel (gleiche Datei wie bei der Langzeiterziehung). */
export const prepIdeaKunde = (bookingId: string) => `vorbereitung:${bookingId}`;

/** Lädt bestätigte Buchungen mit Vorbereitung (db = Supabase-Client mit Leserechten). */
export async function loadPrepClients(db: any): Promise<PrepClient[]> {
  const query = (column: "message" | "admin_note") =>
    db
      .from("bookings")
      .select("id, guest_name, guest_phone, requested_start, message, admin_note, status, anzahlung_paid, availability_slots(starts_at)")
      .in("status", ["confirmed", "open", "rescheduling"])
      .like(column, "%— Vorbereitung —%")
      .limit(300);
  const [fromMessage, fromNote] = await Promise.all([query("message"), query("admin_note")]);
  if (fromMessage.error) throw new Error(fromMessage.error.message);
  if (fromNote.error) throw new Error(fromNote.error.message);
  const seen = new Set<string>();
  const data = [...(fromNote.data ?? []), ...(fromMessage.data ?? [])].filter((b: any) => !seen.has(b.id) && seen.add(b.id));
  const out: PrepClient[] = [];
  for (const b of data as any[]) {
    // „Neuer Termin“: nur weiterführen, wenn schon angezahlt wurde.
    if (b.status === "open" && !b.anzahlung_paid) continue;
    const prep = parsePrepBlock(b.admin_note) ?? parsePrepBlock(b.message);
    if (!prep) continue;
    const slot = Array.isArray(b.availability_slots) ? b.availability_slots[0] : b.availability_slots;
    const start = b.requested_start ?? slot?.starts_at;
    if (!start) continue;
    out.push({
      bookingId: b.id,
      kunde: String(b.guest_name ?? "").trim() || "Gast",
      phone: b.guest_phone ?? null,
      paket: prep.paket,
      ab: prep.ab,
      sessionKey: berlinDateKey(start),
      preis: parsePrepSurcharge(b.admin_note) ?? prep.preis,
    });
  }
  return out.sort((a, b) => a.sessionKey.localeCompare(b.sessionKey));
}

/* ---------- Kassenbuch: Vorbereitung als Aufpreis (wie Latex) ---------- */

const PREP_LINE_RE = /(?:^|\n)Vorbereitung-Aufpreis:\s*([\d.,]+)\s*€?[^\n]*/;
const PREP_LINE_RE_GLOBAL = /(?:^|\n)Vorbereitung-Aufpreis:[^\n]*/g;

export function prepSurchargeLine(amount: number) {
  return `Vorbereitung-Aufpreis: ${amount.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

export function parsePrepSurcharge(note: string | null | undefined): number | null {
  const match = (note ?? "").match(PREP_LINE_RE);
  if (!match?.[1]) return null;
  const raw = match[1].includes(",") ? match[1].replace(/\./g, "").replace(",", ".") : match[1];
  const amount = Number(raw);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

/** Setzt, ändert oder entfernt (bei 0) die Vorbereitungs-Zeile in einer Notiz. */
export function setPrepSurchargeInNote(note: string | null | undefined, amount: number): string {
  const clean = (note ?? "").replace(PREP_LINE_RE_GLOBAL, "").replace(/^\n+/, "").trim();
  if (!(amount > 0)) return clean;
  return [clean || null, prepSurchargeLine(amount)].filter(Boolean).join("\n\n");
}
