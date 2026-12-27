// Regeln für „vergangene Anfrage ohne Anzahlung“ (Wunsch 27.12.2026):
// Ist der Tag vorbei und keine Zahlung da, wird die Anfrage automatisch abgelehnt.
import { berlinDateKey } from "./session-plan";

export const EXPIRABLE_STATUSES = ["pending", "open", "waiting_deposit"] as const;

const STATUS_LABEL: Record<string, string> = { pending: "Neu", open: "Neuer Termin", waiting_deposit: "Wartend" };
const DAY = 24 * 60 * 60_000;
const MONTHS = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];

export type ExpirableBooking = {
  status: string;
  duration?: string | null;
  duration_minutes?: number | null;
  requested_start?: string | null;
  message?: string | null;
  admin_note?: string | null;
  anzahlung_paid?: boolean | null;
  anzahlung_paid_at?: string | null;
  cash_received_at?: string | null;
  fully_paid?: boolean | null;
  completed_at?: string | null;
  deposit_exemption_reason?: string | null;
  updated_at?: string | null;
};

/** Zahlung eingetragen, in der Notiz vermerkt oder Anzahlung bewusst erlassen. */
function hasPayment(b: ExpirableBooking) {
  return Boolean(
    b.anzahlung_paid || b.anzahlung_paid_at || b.cash_received_at || b.fully_paid || b.completed_at || b.deposit_exemption_reason,
  ) || /bezahlt|gezahlt|überwiesen|erhalten|eingegangen|gutschein|guthaben|angerechnet/i.test(b.admin_note ?? "");
}

/** Spätester Tag (JJJJ-MM-TT) des Ausweichtermins aus dem Anfrage-Text. */
export function alternativeDateKey(message: string | null | undefined) {
  const text = (message ?? "").match(/(?:^|\n)(?:— )?Ausweichtermin(?: —\n|: )([^\n]*)/)?.[1] ?? "";
  const keys = [...text.matchAll(/\d{4}-\d{2}-\d{2}/g)].map((m) => m[0]);
  for (const m of text.matchAll(/(\d{1,2})\. (\p{L}+) (\d{4})/gu)) {
    const month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    if (month) keys.push(`${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  }
  return keys.sort().at(-1) ?? null;
}

export function isExpiredUnpaidRequest(b: ExpirableBooking, now = Date.now()) {
  if (!(EXPIRABLE_STATUSES as readonly string[]).includes(b.status)) return false;
  if (b.duration === "Custom Content" || !b.requested_start || hasPayment(b)) return false;
  const start = new Date(b.requested_start).getTime();
  if (!Number.isFinite(start)) return false;
  const today = berlinDateKey(new Date(now));
  const startDay = berlinDateKey(b.requested_start);
  // Es zählt der Starttag; eine Session über Mitternacht muss auch zu Ende sein.
  if (startDay >= today || start + (b.duration_minutes ?? 0) * 60_000 > now) return false;
  const alternative = alternativeDateKey(b.message);
  if (alternative && alternative >= today) return false;
  // Erst nach dem Tag noch bearbeitet (z. B. bewusst zurückgeholt): 7 Tage Ruhe lassen.
  if (b.updated_at && berlinDateKey(b.updated_at) > startDay && now - new Date(b.updated_at).getTime() < 7 * DAY) return false;
  return true;
}

/** Notiz mit dem alten Status, damit man es zurückdrehen kann. */
export function expiredNote(b: ExpirableBooking, now = Date.now()) {
  const day = berlinDateKey(new Date(now)).split("-").reverse().join(".");
  const line = `Automatisch abgelehnt am ${day}, Tag vorbei (vorher: ${STATUS_LABEL[b.status] ?? b.status})`;
  return [b.admin_note?.trim(), line].filter(Boolean).join("\n");
}
