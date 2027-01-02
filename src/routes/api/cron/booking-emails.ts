import { parseSessionType } from "@/lib/session-type";
import { createFileRoute } from "@tanstack/react-router";
import { realLocation } from "@/lib/slot-location";

const HOUR = 60 * 60 * 1000;
const REVIEW_URL = "https://www.lady-vanillaice.com/erfahrungsberichte";

function formatBerlinDate(value: string) {
  return new Date(value).toLocaleString("de-DE", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

function durationLabel(minutes: number | null, fallback: string | null) {
  if (!minutes) return fallback ?? undefined;
  const hours = minutes / 60;
  return Number.isInteger(hours)
    ? `${minutes} Minuten (${hours.toLocaleString("de-DE")} Std.)`
    : `${minutes} Minuten`;
}

function sessionLabel(slot: any, adminNote?: string | null) {
  // Zuerst die Art dieser Buchung, sonst die Art des Tages-Zeitfensters.
  const type = parseSessionType(adminNote) ?? { isDuo: Boolean(slot?.is_duo), partner: slot?.duo_partner ?? null };
  if (type.isDuo) {
    const partner = type.partner?.replace("OPTIONAL_DUO::", "").trim();
    return `Duo Session${partner ? ` mit ${partner}` : ""}${slot?.is_content_shoot ? " + Content" : ""}`;
  }
  return slot?.is_content_shoot ? "Single Session + Content" : "Single Session";
}

export const Route = createFileRoute("/api/cron/booking-emails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET?.trim();
        if (secret) {
          const auth = request.headers.get("authorization") ?? "";
          if (auth !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
        }

        const now = Date.now();
        const rangeStart = new Date(now - 4 * 24 * HOUR).toISOString();
        const rangeEnd = new Date(now + 4 * 24 * HOUR).toISOString();
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { appointmentUrlFor } = await import("@/lib/appointment-page.server");
        const { arrivalForBooking } = await import("@/lib/arrival.server");
        const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");

        try {
          const { syncBookedSlotsToBookings, releaseAllCancelledHiddenSlots } = await import("@/lib/slot-sync.server");
          await syncBookedSlotsToBookings(supabaseAdmin);
          // Abgesagt, abgelehnt oder Anzahlung nicht rechtzeitig: Zeit wieder freigeben.
          await releaseAllCancelledHiddenSlots(supabaseAdmin);
        } catch (syncError) {
          console.error("Slot sync failed", syncError);
        }

        let expiredDeclined = 0;
        try {
          const { declineExpiredRequests } = await import("@/lib/expired-requests.server");
          expiredDeclined = await declineExpiredRequests(supabaseAdmin);
        } catch (expiredError) {
          console.error("Declining expired requests failed", expiredError);
        }

        const { data: bookings, error } = await supabaseAdmin
          .from("bookings")
          .select("id, guest_name, guest_email, duration, duration_minutes, requested_start, status, admin_note, anzahlung, anzahlung_paid, deposit_exemption_reason, studio_override, studio_address_override, availability_slots(location, location_address, is_duo, is_content_shoot, duo_partner)")
          .eq("status", "confirmed")
          .not("guest_email", "is", null)
          .not("requested_start", "is", null)
          .gte("requested_start", rangeStart)
          .lte("requested_start", rangeEnd)
          .limit(300);

        if (error) {
          console.error("Automatic booking email scan failed", error);
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }

        let reminders = 0;
        let followups = 0;
        const failures: string[] = [];

        // Der Cron läuft alle 10 Minuten: jede Mail nur einmal schicken und protokollieren.
        const alreadySent = async (bookingId: string, automation: string) => {
          const { data } = await supabaseAdmin
            .from("email_send_log")
            .select("id")
            .in("status", ["sent", "pending"])
            .gte("created_at", new Date(now - 12 * HOUR).toISOString())
            .contains("metadata", { booking_id: bookingId, automation })
            .limit(1);
          return Boolean(data?.length);
        };

        for (const booking of bookings ?? []) {
          if (!booking.requested_start || !booking.guest_email) continue;
          // Manuell eingetragene Termine ohne echte E-Mail-Adresse.
          if (/@intern\.local$/i.test(booking.guest_email)) continue;
          const slot = (Array.isArray(booking.availability_slots)
            ? booking.availability_slots[0]
            : booking.availability_slots) as any;
          const start = new Date(booking.requested_start).getTime();
          const durationMinutes = Number(booking.duration_minutes ?? 0);
          const end = start + Math.max(durationMinutes, 0) * 60_000;
          const studio = booking.studio_override?.trim() || realLocation(slot?.location) || undefined;
          const studioAddress = booking.studio_address_override?.trim() || slot?.location_address || undefined;
          const common = {
            guestName: booking.guest_name ?? undefined,
            wishDate: formatBerlinDate(booking.requested_start),
            duration: durationLabel(durationMinutes || null, booking.duration ?? null),
            studio,
            studioAddress,
            session: sessionLabel(slot, booking.admin_note),
          };

          const untilStart = start - now;
          if (untilStart >= 23 * HOUR && untilStart <= 25 * HOUR && !(await alreadySent(booking.id, "24h-reminder"))) {
            const result = await enqueueTransactionalEmail({
              templateName: "booking-reminder",
              recipientEmail: booking.guest_email,
              templateData: {
                ...common,
                appointmentUrl: await appointmentUrlFor(supabaseAdmin as any, booking.id),
                missingInfo: await (await import("@/lib/customer-profile-share.server")).missingShareInfoFor(supabaseAdmin as any, booking.id),
                arrival: (await arrivalForBooking(supabaseAdmin as any, { ...booking, slot })) ?? undefined,
              },
              idempotencyKey: `booking-reminder-24h-${booking.id}`,
              metadata: { booking_id: booking.id, automation: "24h-reminder" },
            });
            if (result.success) reminders += 1;
            else failures.push(`reminder:${booking.id}:${result.reason ?? "unknown"}`);
          }

          const sinceEnd = now - end;
          if (sinceEnd >= HOUR && sinceEnd < HOUR + 10 * 60_000) {
            const result = await enqueueTransactionalEmail({
              templateName: "booking-followup",
              recipientEmail: booking.guest_email,
              templateData: {
                guestName: booking.guest_name ?? undefined,
                reviewUrl: REVIEW_URL,
              },
              idempotencyKey: `booking-followup-60m-${booking.id}`,
              metadata: { booking_id: booking.id, automation: "60m-followup" },
            });
            if (result.success) followups += 1;
            else failures.push(`followup:${booking.id}:${result.reason ?? "unknown"}`);
          }
        }

        let longtermReminders = 0;
        try {
          const { sendLongtermExpiryReminders } = await import("@/lib/longterm-reminder.server");
          longtermReminders = (await sendLongtermExpiryReminders(supabaseAdmin)).sent;
        } catch (reminderError) {
          console.error("Longterm reminder failed", reminderError);
        }
        let longtermTaskMails = 0;
        try {
          const { sendLongtermTaskReminders } = await import("@/lib/longterm-reminder.server");
          longtermTaskMails = (await sendLongtermTaskReminders(supabaseAdmin)).sent;
        } catch (taskError) {
          console.error("Longterm task reminder failed", taskError);
        }
        try {
          const { sendCountdownTodoPush } = await import("@/lib/countdown-todo.server");
          await sendCountdownTodoPush(supabaseAdmin);
        } catch (countdownError) {
          console.error("Countdown todo push failed", countdownError);
        }
        let partnerSingles = 0;
        try {
          const { syncPartnerCalendar } = await import("@/lib/partner-sync.server");
          partnerSingles = (await syncPartnerCalendar(supabaseAdmin)).singles;
        } catch (partnerError) {
          console.error("Partner calendar sync failed", partnerError);
        }
        return Response.json({ expiredDeclined, partnerSingles, ok: failures.length === 0, scanned: bookings?.length ?? 0, reminders, followups, failures, longtermReminders, longtermTaskMails });
      },
    },
  },
});
