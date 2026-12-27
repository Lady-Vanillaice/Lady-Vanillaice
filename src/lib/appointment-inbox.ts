/** Nur drei Bereiche (Wunsch 27.12.2026). Was genau los ist, zeigt das Schild auf der Karte. */
export const INBOX_TABS = {
  offen: { label: "Offen", empty: "Keine offenen Anfragen." },
  neuer_termin: { label: "Neuer Termin", empty: "Niemand wartet auf einen neuen Termin." },
  archiv: { label: "Archiv", empty: "Noch nichts im Archiv." },
} as const;

export type InboxTab = keyof typeof INBOX_TABS;

type InboxBooking = {
  status: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
};

/** Bisheriger Termin ist frei, ein Ersatztermin fehlt noch: eigener Bereich, zählt nicht als „Offen“. */
export function needsNewAppointment(booking: { status: string }) {
  // „rescheduling“ ist der frühere Status „Umplanen“ (seit 27.12.2026 abgeschafft).
  return booking.status === "open" || booking.status === "rescheduling";
}

/**
 * Bereich auf der Seite „Termin-Anfragen“ und Zahl in der Leiste unten. Neue Anfragen und offene
 * Anzahlungen bleiben unter „Offen“, bis sie bestätigt oder abgelehnt sind. Bestätigte: null (Terminplan).
 */
export function inboxTab(booking: { status: string }): InboxTab | null {
  if (needsNewAppointment(booking)) return "neuer_termin";
  if (booking.status === "pending" || booking.status === "waiting_deposit") return "offen";
  if (booking.status === "cancelled" || booking.status === "declined") return "archiv";
  return null;
}

export function matchesAppointmentSearch(booking: InboxBooking, query: string) {
  const normalized = query.trim().toLocaleLowerCase("de-DE");
  if (!normalized) return true;
  return [booking.guest_name, booking.guest_email, booking.guest_phone ?? ""]
    .some(value => value.toLocaleLowerCase("de-DE").includes(normalized));
}

export type StatusTab = "offen" | "wartend" | "geschlossen";

export type StatusBooking = {
  duration?: string | null;
  status: string;
  message: string | null;
  requested_start?: string | null;
  completed_at?: string | null;
  fully_paid?: boolean | null;
  cash_received_at?: string | null;
  anzahlung_paid?: boolean | null;
  deposit_exemption_reason?: string | null;
  created_at: string;
};

/** Offen, wartend oder geschlossen – gilt für die Listen Custom, Duo und Content-Dreh. */
export function statusBucket(b: StatusBooking): StatusTab | null {
  const s = b.status;
  const appointmentIsPast = Boolean(
    b.requested_start && new Date(b.requested_start).getTime() < Date.now(),
  );
  if ((b.message ?? "").includes("[DUO PREISANTWORT AUSSTEHEND]")) return null;
  if (b.completed_at || b.fully_paid || b.cash_received_at) return "geschlossen";
  if (s === "cancelled" || s === "declined") return "geschlossen";
  if ((s === "confirmed" || s === "waiting_deposit") && appointmentIsPast) return "geschlossen";
  if (s === "waiting_deposit") return "wartend";
  // Bezahltes Custom ohne Termin steht in keinem Terminplan: sichtbar lassen, bis es fertig verschickt ist.
  if (s === "confirmed" && b.duration === "Custom Content" && !b.requested_start) return "wartend";
  if (s === "confirmed") return b.anzahlung_paid || b.deposit_exemption_reason ? null : "wartend";
  if (needsNewAppointment(b)) return "offen";
  // Custom Content reserviert keine Zeit im Kalender: bleibt offen, bis die Anfrage bearbeitet ist.
  if (b.duration === "Custom Content") return "offen";
  // Duo-Anfrage mit angenommenem Preis: neue Anfrage, wartet auf ihre Antwort.
  if (s === "pending" && (b.message ?? "").includes("[DUO PREIS AKZEPTIERT]")) return "offen";
  // pending: älter als 24h → geschlossen, sonst offen
  const ageMs = Date.now() - new Date(b.created_at).getTime();
  if (ageMs > 24 * 60 * 60 * 1000) return "geschlossen";
  return "offen";
}

/**
 * Nächster Termin zuerst: ab heute aufsteigend nach Datum und Uhrzeit, danach vergangene Tage
 * (der jüngste zuerst), ganz unten Anfragen ohne Datum in bisheriger Reihenfolge.
 */
export function sortByNextAppointment<T>(items: T[], startOf: (item: T) => string | null | undefined, now = new Date()): T[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const rank = (time: number) => (Number.isNaN(time) ? 2 : time >= today.getTime() ? 0 : 1);
  return items
    .map((item) => ({ item, time: new Date(startOf(item) ?? "").getTime() }))
    .sort((a, b) => {
      const group = rank(a.time);
      if (group !== rank(b.time)) return group - rank(b.time);
      if (group === 2) return 0;
      return group === 0 ? a.time - b.time : b.time - a.time;
    })
    .map(({ item }) => item);
}
