/**
 * Sobald ein Termin fix ist, bekommt der Kunde immer den Link mit dem Countdown.
 * Diese Mail ist für alle Wege, auf denen sonst keine Bestätigung rausgeht
 * (von Hand eingetragen, Bi-Session, umgeplant, Anzahlung im Kassenbuch …).
 * „Bestätigen“ und „Anzahlung eingegangen“ schicken den Link in ihrer eigenen Mail mit.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentUrlFor, bookingStart, loadAppointmentBooking } from "./appointment-page.server";
import { missingShareInfo } from "./customer-profile-share.server";
import { firstName, isFixedUpcoming, realEmail } from "./countdown-share";

export async function isBookingFixed(db: SupabaseClient, bookingId: string): Promise<boolean> {
  try {
    return isFixedUpcoming(await loadAppointmentBooking(db, bookingId));
  } catch {
    // Im Zweifel als fix behandeln, damit niemand versehentlich eine Mail bekommt.
    return true;
  }
}

/** Schickt die Countdown-Mail einmal pro Termin und Startzeit. Wirft nie. */
export async function sendCountdownMail(db: SupabaseClient, bookingId: string): Promise<void> {
  try {
    const booking = await loadAppointmentBooking(db, bookingId);
    const email = realEmail(booking?.guest_email);
    if (!email || !isFixedUpcoming(booking)) return;
    const start = new Date(bookingStart(booking)!).toISOString();
    const mark = { booking_id: bookingId, automation: "countdown", start };
    const { data: sent, error } = await db.from("email_send_log").select("id")
      .in("status", ["sent", "pending"]).contains("metadata", mark).limit(1);
    if (error) throw new Error(error.message);
    if (sent?.length) return;
    const appointmentUrl = await appointmentUrlFor(db, bookingId);
    if (!appointmentUrl) return;
    const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
    await enqueueTransactionalEmail({
      templateName: "appointment-countdown",
      recipientEmail: email,
      templateData: {
        guestName: firstName(booking.guest_name) || undefined,
        wishDate: new Date(start).toLocaleString("de-DE", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Berlin" }) + " Uhr",
        duration: booking.duration ?? undefined,
        appointmentUrl,
        missingInfo: await missingShareInfo(db, booking),
      },
      idempotencyKey: `countdown-${bookingId}-${start}`,
      metadata: mark,
    });
  } catch (error) {
    console.error("Countdown-Mail fehlgeschlagen", bookingId, error);
  }
}

/** Nach einer Änderung: War der Termin vorher nicht fix und ist es jetzt, geht der Link raus. */
export async function countdownIfNewlyFixed(db: SupabaseClient, bookingId: string, wasFixed: boolean): Promise<boolean> {
  if (wasFixed) return false;
  try {
    if (!isFixedUpcoming(await loadAppointmentBooking(db, bookingId))) return false;
  } catch {
    return false;
  }
  await sendCountdownMail(db, bookingId);
  return true;
}
