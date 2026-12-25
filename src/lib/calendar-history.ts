import type { CustomerSession } from "./customer-session.schema";
import { parseSessionType } from "./session-type";
import { realLocation } from "./slot-location";
import { AUTO_NAME } from "./partner-sync";
import { parseClosureNotes } from "./closure-notes";

/**
 * Frühere Sessions und gespeicherte Kundendaten für den Handy-Kalender.
 * Reine Zuordnung ohne Datenbank; geladen wird in calendar-history.server.ts.
 */
type Slot = {
  location?: string | null;
  is_duo?: boolean | null;
  duo_partner?: string | null;
};
export type HistoryBooking = {
  id: string;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  message: string | null;
  admin_note: string | null;
  duration: string | null;
  requested_start: string | null;
  studio_override: string | null;
  completed_at: string | null;
  fully_paid: boolean | null;
  cash_received_at: string | null;
  availability_slots: Slot | Slot[] | null;
};
export type HistoryNote = {
  email: string | null;
  pseudonym: string | null;
  vorlieben: string | null;
  tabus: string | null;
  admin_note: string | null;
};
export type PastSession = {
  date: string;
  place: string | null;
  room: string | null;
  partner: string | null;
  activities: string | null;
  /** false = nur derselbe Vorname, könnte ein anderer Kunde sein. */
  sure: boolean;
};

const norm = (value: string | null | undefined) =>
  (value ?? "").toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();
const isFullName = (name: string) => name.split(" ").length >= 2;
const isInternal = (email: string) => !email || email.endsWith("@intern.local");

function phoneKeys(b: HistoryBooking) {
  const lines = [
    ...(b.message ?? "").matchAll(/^(?:Kontakt|WhatsApp):\s*(.+)$/gim),
  ].map((match) => match[1]);
  return [b.guest_phone ?? "", ...lines]
    .map((value) => value.replace(/\D/g, ""))
    .filter((digits) => digits.length >= 8)
    .map((digits) => digits.slice(-9));
}

/** "sure" = gleiche E-Mail, Nummer oder voller Name; "maybe" = nur ein Name-Wort gleich. */
function sameCustomer(
  a: HistoryBooking,
  b: HistoryBooking,
): "sure" | "maybe" | null {
  const emailA = norm(a.guest_email);
  const emailB = norm(b.guest_email);
  if (emailA && emailA === emailB) return "sure";
  const phonesA = phoneKeys(a);
  const phonesB = phoneKeys(b);
  if (phonesA.some((phone) => phonesB.includes(phone))) return "sure";
  const name = norm(a.guest_name);
  // „Kunde von Jolie“ ist nur ein Platzhalter: dahinter stecken verschiedene Kunden.
  if (!name || name === norm(AUTO_NAME) || name !== norm(b.guest_name)) return null;
  if (isFullName(name)) return "sure";
  // Nur ein Vorname oder Pseudonym: verschiedene Adressen oder Nummern = verschiedene Kunden.
  if (!isInternal(emailA) && !isInternal(emailB)) return null;
  return phonesA.length && phonesB.length ? null : "maybe";
}

const wasDone = (b: HistoryBooking, closures: Map<string, string>) =>
  Boolean(
    b.completed_at || b.fully_paid || b.cash_received_at || closures.has(b.id),
  );

const isRealSession = (b: HistoryBooking) =>
  !b.duration?.startsWith("Nur Liegezeit") &&
  !/^Nur Liegezeit/m.test(b.admin_note ?? "") &&
  !/^Custom Content/.test(b.message ?? "");

/**
 * Single oder Duo: zuerst die Angabe in der Notiz, dann das Zeitfenster. Ältere
 * Duos stehen manchmal nur in der Dauer („Duo Session“).
 */
function sessionTypeOf(b: HistoryBooking) {
  const slot = Array.isArray(b.availability_slots)
    ? b.availability_slots[0]
    : b.availability_slots;
  return (
    parseSessionType(b.admin_note) ?? {
      isDuo: Boolean(slot?.is_duo) || /^Duo Session/i.test(b.duration ?? ""),
      partner: slot?.is_duo ? (slot.duo_partner ?? null) : null,
    }
  );
}

export const isDuoBooking = (b: HistoryBooking) => sessionTypeOf(b).isDuo;

/** Abgeschlossene Sessions desselben Kunden vor diesem Termin, neueste zuerst. */
export function findPastBookings(
  current: HistoryBooking,
  all: HistoryBooking[],
  closures: Map<string, string>,
  now = Date.now(),
) {
  const start = Date.parse(current.requested_start ?? "");
  return all
    .flatMap((booking) => {
      const when = Date.parse(booking.requested_start ?? "");
      if (booking.id === current.id || !(when < start) || when > now) return [];
      if (!wasDone(booking, closures) || !isRealSession(booking)) return [];
      const match = sameCustomer(current, booking);
      return match ? [{ booking, sure: match === "sure" }] : [];
    })
    .sort(
      (a, b) =>
        Date.parse(b.booking.requested_start!) -
        Date.parse(a.booking.requested_start!),
    );
}

export function toPastSession(
  booking: HistoryBooking,
  sure: boolean,
  crm: CustomerSession | undefined,
  closureNotes: string | undefined,
): PastSession {
  const slot = Array.isArray(booking.availability_slots)
    ? booking.availability_slots[0]
    : booking.availability_slots;
  const location =
    crm?.place?.trim() ||
    booking.studio_override?.trim() ||
    realLocation(slot?.location) ||
    "";
  const slotRoom = [location, realLocation(slot?.location) ?? ""]
    .map((value) => value.match(/\s[—–-]\s*Raum\s+(.+)$/i)?.[1]?.trim())
    .find(Boolean);
  const closure = parseClosureNotes(closureNotes);
  const type = sessionTypeOf(booking);
  const partner = type.isDuo
    ? type.partner?.replace(/^OPTIONAL_DUO::/, "").trim() || "Kollegin"
    : null;
  return {
    date: new Date(booking.requested_start!).toLocaleDateString("de-DE", {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }),
    // Nur der Studio-Name, die Adresse macht den Text unnötig lang.
    place:
      location
        .replace(/\s[—–-]\s*Raum\s.*$/i, "")
        .split(",")[0]
        .trim() || null,
    room: crm?.room?.trim() || closure.room || slotRoom || null,
    partner: crm?.colleague?.trim() || partner,
    activities: crm?.activities?.trim() || closure.activities || null,
    sure,
  };
}

/** Gespeicherte Kundendaten: zuerst über die E-Mail, sonst über den vollen Namen. */
export function findCustomerNote(
  booking: HistoryBooking,
  notes: HistoryNote[],
) {
  const email = norm(booking.guest_email);
  const name = norm(booking.guest_name);
  return (
    notes.find((note) => email && norm(note.email) === email) ??
    (isFullName(name)
      ? notes.find((note) => norm(note.pseudonym) === name)
      : undefined)
  );
}
