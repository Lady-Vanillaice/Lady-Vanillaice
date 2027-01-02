/**
 * Kunde storniert seinen Termin selbst auf der Termin-Seite.
 * Merker im privaten Speicher "private-appointments":
 *   booking/<id>.json → selfCancel  (was für den Kunden gilt)
 *   cancelled/<id>.json             (Karte auf der Admin-Startseite, bis sie „Erledigt“ antippt)
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, bookingStart, readStoredJson, saveAppointmentPage, type AppointmentPage } from "./appointment-page.server";
import { cancelOutcome, statusAfterCancel, type CancelOutcome } from "./cancellation-rules";
import { parseSessionType } from "./session-type";

export type SelfCancel = { at: string; start: string; outcome: CancelOutcome };

const sameTime = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(a && b && new Date(a).getTime() === new Date(b).getTime());

export function bookingMoney(booking: any) {
  const exempt = Boolean(booking.deposit_exemption_reason);
  const deposit = exempt ? 0 : Number(booking.anzahlung ?? 0);
  const rest = Number(booking.bar ?? 0);
  const depositPaid = deposit > 0 && Boolean(booking.anzahlung_paid);
  const restPaid = rest > 0 && Boolean(booking.cash_received_at || booking.fully_paid);
  return {
    total: deposit + rest,
    deposit,
    depositPaid,
    rest,
    restPaid,
    paid: (depositPaid ? deposit : 0) + (restPaid ? rest : 0),
  };
}

/** Gilt die Stornierung noch? Nach einem neuen Termin oder einer Änderung durch sie nicht mehr. */
export function activeCancel(page: Pick<AppointmentPage, "selfCancel"> | null, booking: any): SelfCancel | null {
  const c = page?.selfCancel;
  if (!c || !sameTime(c.start, bookingStart(booking)) || booking.status !== statusAfterCancel(c.outcome)) return null;
  return c;
}

/** Nach einer Absage am selben Tag noch zu zahlen. Immer frisch, falls sie den Betrag ändert oder die Zahlung einträgt. */
export function cancelDue(cancel: SelfCancel | null, booking: any) {
  const money = bookingMoney(booking);
  return cancel?.outcome === "full" && !money.restPaid ? money.rest : 0;
}

export function currentOutcome(page: AppointmentPage, booking: any, depositOpen: boolean, now = new Date()): CancelOutcome {
  const start = bookingStart(booking)!;
  const { paid, total } = bookingMoney(booking);
  return cancelOutcome({
    start, createdAt: booking.created_at, depositOpen: depositOpen && paid === 0, paid, total,
    creditUsed: page.selfCancel?.outcome === "credit" && !sameTime(page.selfCancel.start, start),
  }, now);
}

export async function cancelByCustomer(db: SupabaseClient, page: AppointmentPage, booking: any, outcome: CancelOutcome) {
  const record: SelfCancel = { at: new Date().toISOString(), start: bookingStart(booking)!, outcome };
  const before = page.selfCancel ?? null;
  // Merker zuerst: Er zählt erst, wenn auch der Status der Buchung dazu passt.
  page.selfCancel = record;
  await saveAppointmentPage(db, page);
  const bucket = (await appointmentStore(db, true))!;
  const card = await bucket.upload(`cancelled/${booking.id}.json`, JSON.stringify(record), { contentType: "application/json", cacheControl: "0", upsert: true });

  // Nur, wenn sich seit dem Öffnen nichts geändert hat (z. B. von ihr verschoben).
  let update = db.from("bookings").update({ status: statusAfterCancel(outcome) } as any).eq("id", booking.id).eq("status", booking.status);
  update = booking.requested_start ? update.eq("requested_start", booking.requested_start) : update.is("requested_start", null);
  const { data, error } = card.error ? { data: null, error: card.error } : await update.select("id");
  if (error || !data?.length) {
    page.selfCancel = before;
    await saveAppointmentPage(db, page);
    await bucket.remove([`cancelled/${booking.id}.json`]);
    if (error) console.error("Stornierung fehlgeschlagen", error);
    return false;
  }
  booking.status = statusAfterCancel(outcome);

  // Die Zeit taucht sofort wieder im Kalender auf.
  if (booking.slot_id) {
    try {
      const { releaseCancelledHiddenSlot } = await import("./slot-sync.server");
      await releaseCancelledHiddenSlot(db as any, booking.slot_id);
    } catch (slotError) {
      console.error("Zeit konnte nach der Stornierung nicht freigegeben werden", slotError);
    }
  }
  return true;
}

export const isDuoBooking = (booking: any) => parseSessionType(booking.admin_note)?.isDuo ?? Boolean(booking.slot?.is_duo);

/** Für sie: was bei dieser Stornierung gilt. */
export function adminCancelView(cancel: SelfCancel, booking: any) {
  const { total, paid } = bookingMoney(booking);
  return { ...cancel, total, paid, due: cancelDue(cancel, booking), isDuo: isDuoBooking(booking) };
}

/** Startseite: Stornierungen, die sie noch nicht abgehakt hat. */
export async function listCancellations(db: SupabaseClient) {
  const bucket = await appointmentStore(db, false);
  if (!bucket) return [];
  const { data: files, error } = await bucket.list("cancelled", { limit: 100 });
  if (error) throw new Error("Die Stornierungen konnten nicht geladen werden.");
  const ids = (files ?? []).map((f) => f.name.replace(/\.json$/, "")).filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (!ids.length) return [];
  const { data, error: bookingError } = await db
    .from("bookings")
    .select("id, guest_name, status, admin_note, requested_start, anzahlung, anzahlung_paid, deposit_exemption_reason, bar, cash_received_at, fully_paid, availability_slots(starts_at, is_duo)")
    .in("id", ids);
  if (bookingError) throw new Error(bookingError.message);
  const rows = await Promise.all((data ?? []).map(async (row: any) => {
    const booking = { ...row, slot: Array.isArray(row.availability_slots) ? row.availability_slots[0] ?? null : row.availability_slots };
    const cancel = activeCancel({ selfCancel: await readStoredJson<SelfCancel>(bucket, `cancelled/${row.id}.json`) }, booking);
    return cancel && { id: row.id as string, guestName: String(row.guest_name ?? ""), ...adminCancelView(cancel, booking) };
  }));
  return rows.filter((r): r is NonNullable<typeof r> => Boolean(r)).sort((a, b) => b.at.localeCompare(a.at));
}

export async function dismissCancellation(db: SupabaseClient, bookingId: string) {
  const bucket = await appointmentStore(db, false);
  const { error } = (await bucket?.remove([`cancelled/${bookingId}.json`])) ?? { error: null };
  if (error) throw new Error("Das konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
