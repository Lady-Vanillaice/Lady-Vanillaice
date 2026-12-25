import type { CustomerSession } from "./customer-session.schema";
import {
  findCustomerNote,
  findPastBookings,
  isDuoBooking,
  toPastSession,
  type HistoryBooking,
  type HistoryNote,
  type PastSession,
} from "./calendar-history";
import {
  splitCustomerAdminNote,
  splitCustomerProfileExtras,
} from "./customer-special-rules";

export type CalendarCustomerInfo = {
  isDuo: boolean;
  /** Bei Duo-Terminen nur frühere Duos (Wunsch der Person), sonst alle. */
  past: PastSession[];
  profile: {
    vorlieben: string | null;
    tabus: string | null;
    safeword: string | null;
    gesundheit: string | null;
  };
};

/**
 * Kunden-Infos für kommende Termine (ab gestern), nach Buchungs-ID.
 * Fehler werden nur geloggt: der Kalender selbst muss immer laden.
 */
export async function loadCalendarCustomerInfo(): Promise<
  Map<string, CalendarCustomerInfo>
> {
  const info = new Map<string, CalendarCustomerInfo>();
  try {
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const [bookingResult, closureResult, noteResult] = await Promise.all([
      db
        .from("bookings")
        .select(
          "id, guest_name, guest_email, guest_phone, message, admin_note, duration, requested_start, studio_override, completed_at, fully_paid, cash_received_at, availability_slots(location, is_duo, duo_partner)",
        )
        .eq("status", "confirmed")
        .not("requested_start", "is", null),
      db.from("booking_session_closures").select("booking_id, crm_notes"),
      db
        .from("customer_notes")
        .select("email, pseudonym, vorlieben, tabus, admin_note"),
    ]);
    for (const result of [bookingResult, closureResult, noteResult])
      if (result.error) throw new Error(result.error.message);

    const bookings = (bookingResult.data ?? []) as HistoryBooking[];
    const notes = (noteResult.data ?? []) as HistoryNote[];
    const closures = new Map<string, string>(
      (closureResult.data ?? []).map(
        (row: { booking_id: string; crm_notes: string | null }) => [
          row.booking_id,
          row.crm_notes ?? "",
        ],
      ),
    );

    const from = Date.now() - 24 * 60 * 60_000;
    const upcoming = bookings
      .filter((booking) => Date.parse(booking.requested_start!) >= from)
      .map((booking) => ({
        booking,
        past: findPastBookings(booking, bookings, closures),
      }));

    // Raum und Ablauf stehen in der Session-Historie der jeweiligen Kunden-E-Mail.
    const emails = new Set(
      upcoming.flatMap(({ past }) =>
        past
          .map(({ booking }) =>
            (booking.guest_email ?? "").trim().toLowerCase(),
          )
          .filter(Boolean),
      ),
    );
    const { readCustomerSessions } = await import("./customer-session.server");
    const crm = new Map<string, CustomerSession>();
    await Promise.all(
      [...emails].map(async (email) => {
        try {
          for (const entry of await readCustomerSessions(
            supabaseAdmin as any,
            email,
          ))
            if (entry.bookingId) crm.set(entry.bookingId, entry);
        } catch (error) {
          console.error(
            "[calendar-history] sessions",
            error instanceof Error ? error.message : error,
          );
        }
      }),
    );

    for (const { booking, past } of upcoming) {
      const note = findCustomerNote(booking, notes);
      const extras = splitCustomerProfileExtras(
        splitCustomerAdminNote(note?.admin_note).adminNote,
      );
      const isDuo = isDuoBooking(booking);
      const sessions = past.map((entry) =>
        toPastSession(
          entry.booking,
          entry.sure,
          crm.get(entry.booking.id),
          closures.get(entry.booking.id),
        ),
      );
      info.set(booking.id, {
        isDuo,
        past: isDuo
          ? sessions.filter((session) => session.partner)
          : sessions,
        profile: {
          vorlieben: note?.vorlieben?.trim() || null,
          tabus: note?.tabus?.trim() || null,
          safeword: extras.safeword,
          gesundheit: extras.gesundheit,
        },
      });
    }
  } catch (error) {
    console.error(
      "[calendar-history]",
      error instanceof Error ? error.message : error,
    );
  }
  return info;
}
