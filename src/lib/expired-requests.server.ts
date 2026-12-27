import { EXPIRABLE_STATUSES, expiredNote, isExpiredUnpaidRequest, type ExpirableBooking } from "./expired-requests";

type Row = ExpirableBooking & { id: string; updated_at: string };

/** Vergangene Anfragen ohne Anzahlung auf „Abgelehnt“ stellen. Verschickt bewusst keine Mail. */
export async function declineExpiredRequests(db: any, now = Date.now()) {
  const { data, error } = await db
    .from("bookings")
    .select("id, status, duration, duration_minutes, requested_start, message, admin_note, anzahlung_paid, anzahlung_paid_at, cash_received_at, fully_paid, completed_at, deposit_exemption_reason, updated_at")
    .in("status", [...EXPIRABLE_STATUSES])
    .lt("requested_start", new Date(now).toISOString())
    .limit(500);
  if (error) throw new Error(error.message);
  let declined = 0;
  for (const b of ((data ?? []) as Row[]).filter((row) => isExpiredUnpaidRequest(row, now))) {
    // Nur wenn sich seit dem Lesen nichts geändert hat (z. B. gerade eine Anzahlung eingetragen).
    const { data: changed, error: updateError } = await db
      .from("bookings")
      .update({ status: "declined", admin_note: expiredNote(b, now) })
      .eq("id", b.id)
      .eq("updated_at", b.updated_at)
      .select("id");
    if (updateError) console.error("Expired request could not be declined", b.id, updateError);
    else declined += changed?.length ?? 0;
  }
  return declined;
}
