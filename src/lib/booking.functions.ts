import { createServerFn } from "@tanstack/react-start";
import { realLocation } from "./slot-location";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customerAliasList, splitCustomerAdminNote, splitCustomerProfileExtras } from "@/lib/customer-special-rules";
import { profileFromMessage, rememberCustomerProfile, rememberProfileAfterRename } from "@/lib/remember-customer-profile";
import { z } from "zod";
import { sessionPriceForMinutes } from "@/lib/session-pricing";
import { parseEuroInput } from "@/lib/latex-surcharge";
import { loadPriceItems } from "@/lib/email-price-items";

// Admin bootstrap via a client-callable endpoint has been removed to prevent
// privilege-escalation races. Admin roles must be granted via a migration
// or through the admin access-request approval flow.

export const getMyRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roles, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);

    if (error) {
      return {
        isAdmin: false,
        userId: context.userId,
        email: context.claims?.email ?? null,
        roles: [] as string[],
        reason: `Rollen konnten nicht geladen werden: ${error.message}`,
      };
    }

    const roleList = (roles ?? []).map((r) => r.role as string);
    const isAdmin = roleList.includes("admin");

    // Check whether any admin exists at all — helps explain "first admin" path
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "admin");

    let reason: string;
    if (isAdmin) {
      reason = "Du bist als Admin freigeschaltet. Lade die Seite neu, falls das Dashboard nicht erscheint.";
    } else if ((count ?? 0) === 0) {
      reason = "Es existiert noch kein Admin. Bitte lasse dich manuell freischalten (per Datenbank-Migration).";
    } else {
      reason = `Dein Konto (${context.claims?.email ?? context.userId}) ist eingeloggt, hat aber keine Admin-Rolle. Es existiert bereits ein anderer Admin – bitte lass dich von dieser Person freischalten.`;
    }

    return {
      isAdmin,
      userId: context.userId,
      email: context.claims?.email ?? null,
      roles: roleList,
      adminCount: count ?? 0,
      reason,
    };
  });

async function ensureAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

export const getCalendarFeedUrl = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const token = process.env.CALENDAR_FEED_TOKEN;
    if (!token) throw new Error("CALENDAR_FEED_TOKEN nicht gesetzt");
    return { token };
  });

/* ---------- ADMIN: slot management ---------- */

const slotInput = z.object({
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  location: z.string().trim().min(1).max(200),
  is_duo: z.boolean().optional().default(false),
  is_content_shoot: z.boolean().optional().default(false),
  duo_partner: z.string().trim().max(120).optional().nullable(),
  internal_note: z.string().max(500).optional().nullable(),
  buffer_minutes: z.number().int().min(0).max(240).optional(),
  is_hidden: z.boolean().optional().default(false),
});

export const createSlot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => slotInput.parse(d))
  .handler(async ({ data, context }) => {
    const { error, data: row } = await context.supabase
      .from("availability_slots")
      .insert({
        starts_at: data.starts_at,
        ends_at: data.ends_at,
        location: data.location,
        is_duo: data.is_duo,
        is_content_shoot: data.is_content_shoot,
        duo_partner: data.is_duo ? (data.duo_partner?.trim() || null) : null,
        is_hidden: data.is_hidden ?? false,
        ...(typeof data.buffer_minutes === "number" ? { buffer_minutes: data.buffer_minutes } : {}),
      })
      .select()
      .single();
    if (error) throw new Error(error.message);

    if (row && (data.internal_note || context.userId)) {
      const { error: metaErr } = await context.supabase
        .from("availability_slot_admin_meta")
        .insert({
          slot_id: row.id,
          internal_note: data.internal_note ?? null,
          created_by: context.userId,
        });
      if (metaErr) throw new Error(metaErr.message);
    }

    return row;
  });

const vacationInput = z.object({
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
}).superRefine((value, ctx) => {
  if (new Date(value.ends_at).getTime() <= new Date(value.starts_at).getTime()) {
    ctx.addIssue({ code: "custom", message: "Das Urlaubsende muss nach dem Beginn liegen." });
  }
});

export const createVacation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => vacationInput.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { data: row, error } = await context.supabase
      .from("availability_slots")
      .insert({
        starts_at: data.starts_at,
        ends_at: data.ends_at,
        location: "__URLAUB__",
        status: "booked",
        buffer_minutes: 0,
        is_duo: false,
        is_content_shoot: false,
        duo_partner: null,
        is_hidden: false,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateSlotBuffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      buffer_minutes: z.number().int().min(0).max(240),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("availability_slots")
      .update({ buffer_minutes: data.buffer_minutes })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateSlotTimes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      starts_at: z.string().datetime(),
      ends_at: z.string().datetime(),
      // Optional: Standort nachträglich ändern (inkl. Markierung „öffentlich verborgen“).
      location: z.string().trim().min(1).max(260).optional(),
    }).superRefine((value, ctx) => {
      if (new Date(value.ends_at).getTime() <= new Date(value.starts_at).getTime()) {
        ctx.addIssue({ code: "custom", message: "Das Ende muss nach dem Beginn liegen." });
      }
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: slot, error: slotErr } = await context.supabase
      .from("availability_slots")
      .select("id, buffer_minutes")
      .eq("id", data.id)
      .maybeSingle();
    if (slotErr) throw new Error(slotErr.message);
    if (!slot) throw new Error("Zeitfenster nicht gefunden.");

    const { data: bookings, error: bookingErr } = await context.supabase
      .from("bookings")
      .select("requested_start, duration_minutes, status, updated_at")
      .eq("slot_id", data.id)
      .in("status", ["confirmed", "waiting_deposit"])
      .not("requested_start", "is", null)
      .not("duration_minutes", "is", null);
    if (bookingErr) throw new Error(bookingErr.message);

    const newStart = new Date(data.starts_at).getTime();
    const newEnd = new Date(data.ends_at).getTime();
    const bufferMs = (slot.buffer_minutes ?? 30) * 60_000;
    const conflicting = (bookings ?? []).find((booking) => {
      if (booking.status === "waiting_deposit" && booking.updated_at) {
        const expired = new Date(booking.updated_at).getTime() + 24 * 60 * 60_000 <= Date.now();
        if (expired) return false;
      }
      const bookingStart = new Date(booking.requested_start!).getTime();
      const bookingEnd = bookingStart + booking.duration_minutes! * 60_000;
      return bookingStart - bufferMs < newStart || bookingEnd + bufferMs > newEnd;
    });
    if (conflicting) {
      throw new Error("Das Zeitfenster kann nicht so weit verkürzt werden, weil ein bestätigter oder reservierter Termin inklusive Puffer außerhalb liegen würde.");
    }

    const { error } = await context.supabase
      .from("availability_slots")
      .update({
        starts_at: data.starts_at,
        ends_at: data.ends_at,
        ...(data.location ? { location: data.location } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setSlotHidden = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      is_hidden: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("availability_slots")
      .update({ is_hidden: data.is_hidden })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteSlot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("availability_slots")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Link zur Termin-Seite des Kunden (Countdown, Aufgaben, Chat) für E-Mails. */
async function loadAppointmentUrl(bookingId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { appointmentUrlFor } = await import("./appointment-page.server");
  return appointmentUrlFor(supabaseAdmin as any, bookingId);
}

/** Vorlieben, Tabus, Safeword: was der Kunde auf der Termin-Seite noch eintragen soll. */
async function loadMissingInfo(bookingId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { missingShareInfoFor } = await import("./customer-profile-share.server");
  return missingShareInfoFor(supabaseAdmin as any, bookingId);
}

/** Anfahrt (z. B. Royal Suite) für Bestätigungs-Mails, nur bei festem Termin. */
async function loadArrival(bookingId: string, note?: string | null, justPaid = false) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { arrivalForMail } = await import("./arrival.server");
  return arrivalForMail(supabaseAdmin as any, bookingId, note, justPaid);
}

const DECLINE_REASON_TEXTS = {
  services_not_offered:
    "Diese Leistungen biete ich nicht an — bitte suche dir hierfür eine andere Domina.",
  slot_taken:
    "Leider ist der gebuchte Termin bereits belegt — bitte versuche es erneut über meinen Kalender.",
  not_yet_offered:
    "Aktuell zählen diese Praktiken noch nicht zu meinem Gebiet — bitte versuch es in 1–2 Monaten nochmal.",
  no_response:
    "Leider habe ich von dir keine Antwort mehr erhalten — bitte melde dich erneut, falls du weiterhin an einem Termin interessiert bist.",
} as const;

function isBlockingBooking(booking: { id?: string | null; status?: string | null; updated_at?: string | null }) {
  if (booking.status !== "waiting_deposit") return true;
  if (!booking.updated_at) return true;
  return new Date(booking.updated_at).getTime() + 24 * 60 * 60_000 > Date.now();
}

export const updateBookingStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["pending", "confirmed", "cancelled", "declined", "waiting_deposit", "open"]),
      admin_note: z.string().max(1000).optional().nullable(),
      confirmation_note: z.string().max(2000).optional().nullable(),
      decline_reason: z
        .enum(["services_not_offered", "slot_taken", "not_yet_offered", "no_response"])
        .optional()
        .nullable(),
      anzahlung: z.number().min(0).max(1_000_000).optional(),
      bar: z.number().min(0).max(1_000_000).optional(),
      anzahlung_method: z.string().trim().max(100).optional().nullable(),
      anzahlung_paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
      deposit_partner_name: z.string().trim().max(120).optional().nullable(),
      deposit_partner_email: z.string().trim().email().max(200).optional().nullable(),
      deposit_partner_amount: z.number().min(0).max(1_000_000).optional().nullable(),
      deposit_partner_payment: z.string().trim().max(300).optional().nullable(),
      deposit_exemption_reason: z.enum(["regular_customer", "trust", "exception", "colleague_guarantees", "spontaneous"]).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // Fetch booking details before update so we can send a confirmation email.
    const { data: booking, error: fetchErr } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email, duration, slot_id, requested_start, anzahlung_paid, availability_slots(starts_at)")
      .eq("id", data.id)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");

    const updatePayload: {
      status: typeof data.status;
      admin_note?: string | null;
      confirmation_note?: string | null;
      anzahlung?: number;
      bar?: number;
      anzahlung_method?: string | null;
      anzahlung_paid?: boolean;
      anzahlung_paid_at?: string | null;
      deposit_exemption_reason?: "regular_customer" | "trust" | "exception" | "colleague_guarantees" | "spontaneous" | null;
    } = {
      status: data.status,
      // Nur ändern, wenn mitgeschickt. Sonst löscht jeder Statuswechsel die Notizen (samt Ablauf und Aufpreisen).
      ...(data.admin_note !== undefined ? { admin_note: data.admin_note } : {}),
      ...(data.confirmation_note !== undefined ? { confirmation_note: data.confirmation_note } : {}),
    };
    if (["confirmed", "waiting_deposit", "cancelled"].includes(data.status)) {
      if (typeof data.anzahlung === "number") updatePayload.anzahlung = data.anzahlung;
      if (typeof data.bar === "number") updatePayload.bar = data.bar;
      if (data.anzahlung_paid_at) {
        updatePayload.anzahlung_method = data.anzahlung_method?.trim() || null;
        updatePayload.anzahlung_paid = true;
        updatePayload.anzahlung_paid_at = `${data.anzahlung_paid_at}T12:00:00.000Z`;
      }
      if (data.deposit_exemption_reason) {
        updatePayload.deposit_exemption_reason = data.deposit_exemption_reason;
        updatePayload.anzahlung = 0;
        updatePayload.anzahlung_method = null;
        updatePayload.anzahlung_paid = false;
        updatePayload.anzahlung_paid_at = null;
      }
    }

    const { error } = await context.supabase
      .from("bookings")
      .update(updatePayload)
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    // Bestätigte Anfrage: Vorlieben & Tabus des Kunden dauerhaft merken.
    if (data.status === "confirmed" || data.status === "waiting_deposit") {
      const startIso = booking.requested_start ?? (booking as any).availability_slots?.starts_at ?? null;
      await rememberCustomerProfile(context.supabase, {
        email: booking.guest_email,
        name: booking.guest_name,
        ...profileFromMessage(
          ((await context.supabase.from("bookings").select("message").eq("id", data.id).maybeSingle()).data as { message?: string | null } | null)?.message ?? null,
        ),
        mode: "merge",
        dateLabel: startIso ? new Date(startIso).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : null,
      });
    }

    // „Anzahlung fehlt noch“: Bestätigt oder Anzahlung eingetragen → jetzt im Kalender blockieren.
    if (!booking.slot_id && (data.status === "confirmed" || (data.status === "waiting_deposit" && data.anzahlung_paid_at))) {
      const { supabaseAdmin: deferredDb } = await import("@/integrations/supabase/client.server");
      const { activateDeferredBooking } = await import("./deferred-booking.server");
      await activateDeferredBooking(deferredDb, data.id, context.userId);
    }

    // Anfrage ohne Zeitfenster reserviert oder bestätigt: Uhrzeit im Kalender belegen.
    if (!booking.slot_id && (data.status === "confirmed" || data.status === "waiting_deposit")) {
      const { supabaseAdmin: linkDb } = await import("@/integrations/supabase/client.server");
      const { linkBookingToDaySlot } = await import("./slot-sync.server");
      await linkBookingToDaySlot(linkDb, data.id);
    }

    // A reserved/confirmed booking blocks only its requested hours via the
    // bookings row. The availability window itself stays open so other hours
    // on the same day remain bookable.
    if (booking.slot_id && ["declined", "cancelled", "open"].includes(data.status)) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // Kommt der Termin nicht zustande, taucht die Zeit sofort wieder auf.
        const { releaseCancelledHiddenSlot } = await import("./slot-sync.server");
        await releaseCancelledHiddenSlot(supabaseAdmin, booking.slot_id);
      } catch (slotErr) {
        console.error("Failed to reopen slot after booking status change", slotErr);
      }
    }

    // Send confirmation / reservation email to the guest.
    if ((data.status === "confirmed" || data.status === "waiting_deposit") && booking.guest_email && !/@intern\.local$/i.test(booking.guest_email)) {
      try {
        const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");

        const slot = booking.availability_slots as { starts_at?: string } | null;
        const startIso = (booking as { requested_start?: string | null }).requested_start ?? slot?.starts_at ?? null;
        const wishDate = startIso
          ? new Date(startIso).toLocaleString("de-DE", {
              dateStyle: "full",
              timeStyle: "short",
              timeZone: "Europe/Berlin",
            })
          : undefined;

        const anzahlungNum = typeof data.anzahlung === "number" ? data.anzahlung : 0;
        const barNum = typeof data.bar === "number" ? data.bar : 0;
        const totalNum = anzahlungNum + barNum;
        const fmt = (n: number) => `${n.toLocaleString("de-DE")} €`;
        const totalAmount = totalNum > 0 ? fmt(totalNum) : undefined;
        const restAmount = barNum > 0 ? fmt(barNum) : undefined;
        const depositAmount = anzahlungNum > 0 ? fmt(anzahlungNum) : undefined;

        // A reservation is always "deposit pending" — treat confirmed with unpaid deposit the same way.
        const isReservation = data.status === "waiting_deposit";
        const depositPaid = Boolean(data.anzahlung_paid_at || booking.anzahlung_paid);
        const depositPending = isReservation || (anzahlungNum > 0 && !depositPaid);

        await enqueueTransactionalEmail({
          templateName: "booking-confirmed",
          recipientEmail: booking.guest_email,
          templateData: {
            guestName: booking.guest_name ?? undefined,
            wishDate,
            duration: booking.duration ?? undefined,
            totalAmount,
            depositAmount,
            restAmount,
            priceItems: await loadPriceItems(context.supabase, booking.id, totalAmount),
            appointmentUrl: await loadAppointmentUrl(booking.id),
            missingInfo: await loadMissingInfo(booking.id),
            arrival: depositPending ? undefined : await loadArrival(booking.id, data.confirmation_note),
            confirmationNote: data.confirmation_note?.trim() ? data.confirmation_note.trim() : undefined,
            depositPending,
            depositPaid: !isReservation && depositPaid,
            depositPartnerName: data.deposit_partner_name ?? undefined,
            depositPartnerEmail: data.deposit_partner_email ?? undefined,
            depositPartnerAmount: typeof data.deposit_partner_amount === "number"
              ? fmt(data.deposit_partner_amount)
              : undefined,
            depositPartnerPayment: data.deposit_partner_payment ?? undefined,
            ...(depositPending ? await payFields(booking.id, anzahlungNum, {
              shared: Boolean(data.deposit_partner_name || data.deposit_partner_email || data.deposit_partner_payment || typeof data.deposit_partner_amount === "number"),
              amount: data.deposit_partner_amount,
            }) : {}),
          },
          idempotencyKey: isReservation
            ? `booking-reserved-${booking.id}`
            : `booking-confirmed-${booking.id}-${startIso ?? ""}`,
        });
      } catch (err) {
        console.error("Failed to enqueue confirmation/reservation email", err);
      }
    }



    // Send rejection email when declining with a reason.
    if (data.status === "declined" && data.decline_reason && booking.guest_email) {
      try {
        const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
        const reasonText = DECLINE_REASON_TEXTS[data.decline_reason];
        await enqueueTransactionalEmail({
          templateName: "booking-declined",
          recipientEmail: booking.guest_email,
          templateData: {
            guestName: booking.guest_name ?? undefined,
            reasonText,
          },
          idempotencyKey: `booking-declined-${booking.id}-${data.decline_reason}`,
        });
      } catch (err) {
        console.error("Failed to enqueue declined booking email", err);
      }
    }

    return { ok: true };
  });

export const deleteBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    // Zuerst alle Daten merken, die für einen bestehenden Kassenbucheintrag
    // benötigt werden. Das Kassenbuch darf beim Löschen der Anfrage nicht
    // nachträglich verändert werden.
    const { data: booking, error: fetchErr } = await supabaseAdmin
      .from("bookings")
      .select("id, slot_id, status, guest_name, duration, duration_minutes, anzahlung, anzahlung_method, anzahlung_paid, anzahlung_paid_at, bar, cash_received_at, fully_paid, completed_at, requested_start, studio_override, admin_note, created_at, availability_slots(starts_at, ends_at, location, is_duo, is_content_shoot)")
      .eq("id", data.id)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(fetchErr.message);
    }

    if (!booking) {
      throw new Error("Buchung nicht gefunden.");
    }

    const shouldKeepCashBookEntry =
      ["confirmed", "cancelled", "rescheduling"].includes(booking.status) ||
      Boolean(booking.anzahlung_paid || booking.cash_received_at || booking.fully_paid || booking.completed_at);

    if (shouldKeepCashBookEntry) {
      const slot = (Array.isArray(booking.availability_slots)
        ? booking.availability_slots[0]
        : booking.availability_slots) as {
          starts_at?: string;
          ends_at?: string;
          location?: string;
          is_duo?: boolean;
          is_content_shoot?: boolean;
        } | null;
      const appointmentStart = booking.requested_start ?? slot?.starts_at ?? booking.created_at;
      const depositDate = booking.anzahlung_paid_at ? String(booking.anzahlung_paid_at).slice(0, 10) : null;
      const deposit = depositDate && Number(booking.anzahlung ?? 0) > 0 ? Number(booking.anzahlung ?? 0) : 0;
      const cash = booking.cash_received_at || booking.fully_paid ? Number(booking.bar ?? 0) : 0;
      const bookingType = slot?.is_duo
        ? slot.is_content_shoot ? "Duo + Content" : "Duo"
        : slot?.is_content_shoot ? "Single + Content" : "Single";
      const duration = booking.duration_minutes
        ? `${booking.duration_minutes} Min.`
        : booking.duration?.trim() || null;
      const archiveNote = [
        "Archivierter Kassenbucheintrag (zugehörige Buchungsanfrage gelöscht).",
        `Art: ${bookingType}`,
        duration ? `Dauer: ${duration}` : null,
        booking.admin_note?.trim() || null,
      ].filter(Boolean).join(" · ");

      // Die Buchungs-ID wird als feste ID verwendet. Dadurch ist der Vorgang
      // auch dann idempotent, wenn das Löschen nach dem Archivieren scheitert
      // und erneut ausgeführt wird.
      const { error: archiveErr } = await supabaseAdmin
        .from("cash_book_entries")
        .upsert({
          id: booking.id,
          studio: booking.studio_override?.trim() || realLocation(slot?.location) || "—",
          // A received deposit belongs to the month in which it was paid,
          // not to the appointment month. Fall back to the appointment date
          // only when there is no dated payment to archive.
          datum: depositDate ?? String(appointmentStart).slice(0, 10),
          kunde: booking.guest_name,
          anzahlung: deposit,
          anzahlung_method: booking.anzahlung_method?.trim() || null,
          bar: cash,
          notiz: archiveNote,
          created_by: context.userId,
          created_at: booking.created_at,
        }, { onConflict: "id", ignoreDuplicates: true });

      if (archiveErr) {
        throw new Error(`Kassenbucheintrag konnte nicht gesichert werden: ${archiveErr.message}`);
      }
    }

    // Buchung endgültig löschen.
    const { error: deleteErr } = await supabaseAdmin
      .from("bookings")
      .delete()
      .eq("id", data.id);

    if (deleteErr) {
      throw new Error(deleteErr.message);
    }

    // Termin-Seite und Chat des Kunden mit entfernen.
    try {
      const { deleteAppointmentPage } = await import("./appointment-page.server");
      await deleteAppointmentPage(supabaseAdmin as any, data.id);
    } catch (pageErr) {
      console.error("Termin-Seite konnte nicht gelöscht werden", pageErr);
    }

    // Zeit wieder freigeben, wenn kein anderer aktiver Termin daran hängt.
    if (booking.slot_id) {
      const { releaseCancelledHiddenSlot } = await import("./slot-sync.server");
      await releaseCancelledHiddenSlot(supabaseAdmin, booking.slot_id, { bookingRemoved: true });
    }

    return { ok: true };
  });

export const sendPaymentReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email, duration, requested_start, anzahlung, anzahlung_paid, availability_slots(starts_at)")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    if (!booking.guest_email) throw new Error("Keine Email-Adresse hinterlegt.");
    if (booking.anzahlung_paid) throw new Error("Anzahlung ist bereits als bezahlt markiert.");

    const slot = booking.availability_slots as { starts_at?: string } | null;
    const startIso = (booking as { requested_start?: string | null }).requested_start ?? slot?.starts_at ?? null;
    const wishDate = startIso
      ? new Date(startIso).toLocaleString("de-DE", {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: "Europe/Berlin",
        })
      : undefined;

    const anzahlungNum = Number(booking.anzahlung) || 0;
    const depositAmount = anzahlungNum > 0
      ? `${anzahlungNum.toLocaleString("de-DE")} €`
      : undefined;

    const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
    const result = await enqueueTransactionalEmail({
      templateName: "payment-reminder",
      recipientEmail: booking.guest_email,
      templateData: {
        guestName: booking.guest_name ?? undefined,
        wishDate,
        duration: booking.duration ?? undefined,
        depositAmount,
        payUrl: (await payFields(booking.id, anzahlungNum)).payUrl,
      },
      idempotencyKey: `payment-reminder-${booking.id}-${Date.now()}`,
    });

    if (!result.success) {
      throw new Error(`Email konnte nicht versendet werden: ${result.reason}`);
    }
    return { ok: true };
  });

/** PayPal-Link für Kunden-Mails: Link und der Betrag, der dort schon eingetragen ist. */
async function payFields(bookingId: string, deposit: number | null | undefined, partner: { shared: boolean; amount?: number | null } = { shared: false }) {
  const { ownDeposit } = await import("./payment-link");
  const { paymentLinkFor } = await import("./payment-link.server");
  const own = ownDeposit(deposit, partner);
  return { payUrl: await paymentLinkFor(bookingId, own), payAmount: own ? `${own.toLocaleString("de-DE")} €` : undefined };
}

async function personalPayFields(
  data: { id: string; includeDepositInfo: boolean; depositOverride?: number | null; depositPartnerName?: string | null; depositPartnerEmail?: string | null; depositPartnerAmount?: number | null; depositPartnerPayment?: string | null },
  savedDeposit: number | null,
) {
  if (!data.includeDepositInfo) return {};
  return payFields(data.id, data.depositOverride ?? savedDeposit, {
    shared: Boolean(data.depositPartnerName || data.depositPartnerEmail || data.depositPartnerPayment || typeof data.depositPartnerAmount === "number"),
    amount: data.depositPartnerAmount,
  });
}

const fmtEuro = (n: number) => `${n.toLocaleString("de-DE")} €`;

function computePersonalMessageAmounts(
  booking: { duration_minutes: number | null; anzahlung?: number | null; bar?: number | null },
  override: { deposit?: number | null; bar?: number | null },
) {
  const overrideDeposit = typeof override.deposit === "number" && override.deposit >= 0 ? override.deposit : null;
  const overrideBar = typeof override.bar === "number" && override.bar >= 0 ? override.bar : null;
  const savedDeposit = booking.anzahlung != null && Number(booking.anzahlung) >= 0 ? Number(booking.anzahlung) : null;
  const savedBar = booking.bar != null && Number(booking.bar) >= 0 ? Number(booking.bar) : null;
  const durationTotal = sessionPriceForMinutes(booking.duration_minutes);
  const deposit = overrideDeposit ?? savedDeposit ?? 0;
  // Explizit gespeicherte Beträge sind historische Vereinbarungen und bleiben unverändert.
  const bar = overrideBar ?? (overrideDeposit != null && durationTotal != null
    ? Math.round(Math.max(0, durationTotal - deposit) * 100) / 100
    : savedBar != null && savedBar > 0 ? savedBar
    : durationTotal != null ? Math.round(Math.max(0, durationTotal - deposit) * 100) / 100 : null);

  const total = deposit != null && bar != null ? deposit + bar : durationTotal;
  const rest = bar;

  return {
    totalAmount: total ? fmtEuro(total) : undefined,
    depositAmount: deposit != null ? fmtEuro(deposit) : undefined,
    restAmount: rest != null && rest > 0 ? fmtEuro(rest) : undefined,
  };
}


const personalMessageInput = z.object({
  id: z.string().uuid(),
  message: z.string().max(2000),
  includeDepositInfo: z.boolean().optional().default(false),
  depositOverride: z.number().min(0).max(1_000_000).optional().nullable(),
  barOverride: z.number().min(0).max(1_000_000).optional().nullable(),
  depositPartnerName: z.string().trim().max(120).optional().nullable(),
  depositPartnerEmail: z.string().trim().email().max(200).optional().nullable(),
  depositPartnerAmount: z.number().min(0).max(1_000_000).optional().nullable(),
  depositPartnerPayment: z.string().trim().max(300).optional().nullable(),
});

export const sendPersonalMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    personalMessageInput.extend({ message: z.string().trim().min(1).max(2000), via: z.enum(["email", "app"]).optional().default("email") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email, duration, duration_minutes, anzahlung, bar")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    if (data.via === "email" && !booking.guest_email) throw new Error("Keine Email-Adresse hinterlegt.");

    // Persist the note + any admin-entered deposit/bar so the UI stays in sync.
    const updatePayload: { confirmation_note: string; anzahlung?: number; bar?: number } = {
      confirmation_note: data.message,
    };
    if (typeof data.depositOverride === "number") updatePayload.anzahlung = data.depositOverride;
    if (typeof data.barOverride === "number") updatePayload.bar = data.barOverride;
    const { error: paymentSaveError } = await context.supabase.from("bookings").update(updatePayload).eq("id", data.id);
    if (paymentSaveError) throw new Error("Die Beträge konnten nicht gespeichert werden: " + paymentSaveError.message);
    // WhatsApp und SMS schickt sie selbst ab, hier wird nur gespeichert.
    if (data.via === "app") return { ok: true };

    const amounts = computePersonalMessageAmounts(booking, {
      deposit: data.depositOverride,
      bar: data.barOverride,
    });

    const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
    const result = await enqueueTransactionalEmail({
      templateName: "personal-message",
      recipientEmail: booking.guest_email,
      templateData: {
        guestName: booking.guest_name ?? undefined,
        message: data.message,
        duration: booking.duration ?? undefined,
        includeDepositInfo: data.includeDepositInfo,
        ...amounts,
        appointmentUrl: await loadAppointmentUrl(data.id),
        missingInfo: await loadMissingInfo(data.id),
        depositPartnerName: data.depositPartnerName ?? undefined,
        depositPartnerEmail: data.depositPartnerEmail ?? undefined,
        depositPartnerAmount: typeof data.depositPartnerAmount === "number"
          ? fmtEuro(data.depositPartnerAmount)
          : undefined,
        depositPartnerPayment: data.depositPartnerPayment ?? undefined,
        ...(await personalPayFields(data, booking.anzahlung)),
      },
      idempotencyKey: `personal-message-${booking.id}-${Date.now()}`,
    });

    if (!result.success) {
      throw new Error(`Email konnte nicht versendet werden: ${result.reason}`);
    }
    return { ok: true };
  });

export const previewPersonalMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => personalMessageInput.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select("guest_name, guest_email, duration, duration_minutes, anzahlung, bar")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");

    const amounts = computePersonalMessageAmounts(booking, {
      deposit: data.depositOverride,
      bar: data.barOverride,
    });

    const React = await import("react");
    const { render } = await import("@react-email/components");
    const { TEMPLATES } = await import("@/lib/email-templates/registry");
    const entry = TEMPLATES["personal-message"];
    const { localizeGuestData } = await import("@/lib/email/localize");
    const { customerLanguage } = await import("./customer-language.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const lang = (await customerLanguage(supabaseAdmin as any, booking.guest_email)) ?? "de";
    const guestData = localizeGuestData(
      {
        guestName: booking.guest_name ?? undefined,
        message: data.message,
        duration: booking.duration ?? undefined,
        includeDepositInfo: data.includeDepositInfo,
        ...amounts,
        appointmentUrl: await loadAppointmentUrl(data.id),
        missingInfo: await loadMissingInfo(data.id),
        depositPartnerName: data.depositPartnerName ?? undefined,
        depositPartnerEmail: data.depositPartnerEmail ?? undefined,
        depositPartnerAmount: typeof data.depositPartnerAmount === "number"
          ? fmtEuro(data.depositPartnerAmount)
          : undefined,
        depositPartnerPayment: data.depositPartnerPayment ?? undefined,
        ...(await personalPayFields(data, booking.anzahlung)),
      },
      lang,
    );
    const html = await render(React.createElement(entry.component, guestData));
    const { personalMessageText } = await import("./personal-message-text");
    const subject =
      typeof entry.subject === "function" ? entry.subject({ lang }) : entry.subject;
    return { html, subject, whatsappText: personalMessageText(guestData, true), smsText: personalMessageText(guestData, false) };
  });


export const sendContentdrehReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      proposedDate: z.string().trim().min(1).max(200),
      price: z.string().trim().min(1).max(50),
      depositAmount: z.string().trim().max(50).optional().nullable(),
      message: z.string().trim().max(2000).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    if (!booking.guest_email) throw new Error("Keine Email-Adresse hinterlegt.");

    // „1.200 €“ hat Tausenderpunkte. Nicht lesbare Beträge trägt der Kunde bei PayPal selbst ein.
    const contentDeposit = parseEuroInput((data.depositAmount ?? "").replace(/\.(?=\d{3}(?:\D|$))/g, ""));
    const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
    const result = await enqueueTransactionalEmail({
      templateName: "contentdreh-reply",
      recipientEmail: booking.guest_email,
      templateData: {
        guestName: booking.guest_name ?? undefined,
        proposedDate: data.proposedDate,
        price: data.price,
        depositAmount: data.depositAmount || undefined,
        message: data.message || undefined,
        payUrl: (await payFields(booking.id, contentDeposit)).payUrl,
      },
      idempotencyKey: `contentdreh-reply-${booking.id}-${Date.now()}`,
    });

    if (!result.success) {
      throw new Error(`Email konnte nicht versendet werden: ${result.reason}`);
    }
    return { ok: true };
  });


export const updateBookingPersonalDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    preferences: z.string().trim().max(2000).optional().nullable(),
    taboos: z.string().trim().max(2000).optional().nullable(),
    health_notes: z.string().trim().max(2000).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { data: current, error: fetchError } = await context.supabase.from("bookings").select("message, guest_email, guest_name, requested_start").eq("id", data.id).maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!current) throw new Error("Buchung nicht gefunden.");
    const stripSection = (value: string, heading: string) => value.replace(
      new RegExp("(?:^|\\n\\n)" + heading + ":\\n[\\s\\S]*?(?=\\n\\n(?:Vorlieben & Wünsche|Tabus & Grenzen|Gesundheitliche Hinweise|—)|$)", "g"), ""
    );
    let base = current.message ?? "";
    for (const heading of ["Vorlieben & Wünsche", "Tabus & Grenzen", "Gesundheitliche Hinweise"]) base = stripSection(base, heading);
    base = base.replace(/\n{3,}/g, "\n\n").trim();
    const sections = [
      data.preferences ? "Vorlieben & Wünsche:\n" + data.preferences : null,
      data.taboos ? "Tabus & Grenzen:\n" + data.taboos : null,
      data.health_notes ? "Gesundheitliche Hinweise:\n" + data.health_notes : null,
    ].filter(Boolean);
    const manualMarker = "—\nManuell durch Admin eingetragen.";
    const markerIndex = base.indexOf(manualMarker);
    const beforeMarker = markerIndex >= 0 ? base.slice(0, markerIndex).trim() : base;
    const afterMarker = markerIndex >= 0 ? manualMarker : "";
    const message = [beforeMarker, ...sections, afterMarker].filter(Boolean).join("\n\n").slice(0, 2000);
    // Ab jetzt ist es ihr Text: Klingt er nach einer Bemerkung, sieht der Kunde ihn erst nach ihrer Freigabe.
    const before = profileFromMessage(current.message);
    if ((data.preferences || null) !== before.vorlieben || (data.taboos || null) !== before.tabus) {
      const [{ supabaseAdmin }, { markFormEdited }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./customer-profile-share.server")]);
      await markFormEdited(supabaseAdmin as any, data.id);
    }
    const { error } = await context.supabase.from("bookings").update({ message }).eq("id", data.id);
    if (error) throw new Error(error.message);
    // Vorlieben & Tabus auch dauerhaft beim Kunden merken (für nächste Termine).
    await rememberCustomerProfile(context.supabase, {
      email: current.guest_email,
      name: current.guest_name,
      vorlieben: data.preferences ?? null,
      tabus: data.taboos ?? null,
      gesundheit: data.health_notes ?? null,
      mode: "replace",
    });
    return { ok: true };
  });


export const updateBookingNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      admin_note: z.string().max(2000).nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { error } = await context.supabase
      .from("bookings")
      .update({ admin_note: data.admin_note?.trim() ? data.admin_note.trim() : null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- ADMIN: override schedule (date/time/duration) ---------- */

export const updateBookingSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      requested_start: z.string().datetime().nullable(),
      duration_minutes: z.number().int().min(15).max(24 * 60).nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    let resolvedSlotId: string | undefined;

    if ((data.requested_start && !data.duration_minutes) || (!data.requested_start && data.duration_minutes)) {
      throw new Error("Bitte Datum, Uhrzeit und Dauer gemeinsam ausfüllen.");
    }

    if (data.requested_start && data.duration_minutes) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: booking, error: bookingErr } = await context.supabase
        .from("bookings")
        .select("id, slot_id, status")
        .eq("id", data.id)
        .maybeSingle();
      if (bookingErr) throw new Error(bookingErr.message);
      if (!booking) throw new Error("Buchung nicht gefunden.");

      const requestedStart = new Date(data.requested_start);
      const requestedEnd = new Date(requestedStart.getTime() + data.duration_minutes * 60_000);
      if (!Number.isFinite(requestedStart.getTime())) {
        throw new Error("Bitte gib eine gültige Uhrzeit ein.");
      }

      const dayStart = new Date(requestedStart);
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

     // Offene Zeitfenster des gewählten Tages laden
const { data: openDaySlots, error: slotErr } = await supabaseAdmin
  .from("availability_slots")
  .select("id, starts_at, ends_at, buffer_minutes, status, is_hidden")
  .eq("status", "open")
  .eq("is_hidden", false)
  .lt("starts_at", dayEnd.toISOString())
  .gt("ends_at", dayStart.toISOString())
  .order("starts_at", { ascending: true });

if (slotErr) throw new Error(slotErr.message);

// Das bisherige Zeitfenster zusätzlich laden.
// Dadurch kann ein bereits bestätigter Termin weiter bearbeitet werden,
// auch wenn sein Slot inzwischen gebucht oder ausgeblendet ist.
let currentSlot: {
  id: string;
  starts_at: string;
  ends_at: string;
  buffer_minutes: number | null;
  status: string;
  is_hidden: boolean;
} | null = null;

if (booking.slot_id) {
  const { data, error: currentSlotErr } = await supabaseAdmin
    .from("availability_slots")
    .select("id, starts_at, ends_at, buffer_minutes, status, is_hidden")
    .eq("id", booking.slot_id)
    .maybeSingle();

  if (currentSlotErr) throw new Error(currentSlotErr.message);
  currentSlot = data;
}

const daySlots = [...(openDaySlots ?? [])];

if (
  currentSlot &&
  !daySlots.some((slot) => slot.id === currentSlot.id)
) {
  daySlots.push(currentSlot);
}
      const containingSlot = (daySlots ?? []).find((slot) => {
        const slotStart = new Date(slot.starts_at).getTime();
        const slotEnd = new Date(slot.ends_at).getTime();
        return requestedStart.getTime() >= slotStart && requestedEnd.getTime() <= slotEnd;
      });

      // Admin-Ueberschreibungen duerfen auch ausserhalb eines sichtbaren freien
      // Zeitfensters liegen. Ein passendes offenes Zeitfenster wird weiterhin
      // verwendet, wenn eines existiert; es ist aber keine Voraussetzung mehr.
      const { data: blockers, error: blockersErr } = await supabaseAdmin
        .from("bookings")
        .select("id, requested_start, duration_minutes, status, updated_at")
        .neq("id", data.id)
        .in("status", ["pending", "waiting_deposit", "confirmed"])
        .not("requested_start", "is", null)
        .not("duration_minutes", "is", null);
      if (blockersErr) throw new Error(blockersErr.message);

      const bufferMs = (containingSlot?.buffer_minutes ?? currentSlot?.buffer_minutes ?? 30) * 60_000;
      const conflicts = (blockers ?? []).some((blocked) => {
        if (!isBlockingBooking(blocked)) return false;
        if (!blocked.requested_start || !blocked.duration_minutes) return false;
        const blockedStart = new Date(blocked.requested_start).getTime() - bufferMs;
        const blockedEnd = new Date(blocked.requested_start).getTime() + blocked.duration_minutes * 60_000 + bufferMs;
        return requestedStart.getTime() < blockedEnd && requestedEnd.getTime() > blockedStart;
      });

      if (conflicts) {
        throw new Error("Diese Uhrzeit überschneidet sich mit einem anderen Termin oder der Pause dazwischen. Bitte wähle eine andere Uhrzeit.");
      }

      if (containingSlot && booking.slot_id !== containingSlot.id) {
        resolvedSlotId = containingSlot.id;
      }
    }

    const { error } = await context.supabase
      .from("bookings")
      .update({
        requested_start: data.requested_start,
        duration_minutes: data.duration_minutes,
        ...(resolvedSlotId ? { slot_id: resolvedSlotId } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- ADMIN: override payment amounts ---------- */
export const updateBookingType = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
  z.object({
  id: z.string().uuid(),
  booking_type: z.enum(["single", "duo"]),
  duo_partner: z.string().trim().max(120).optional().nullable(),
  is_content_shoot: z.boolean(),
}).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error: bookingErr } = await context.supabase
      .from("bookings")
      .select("id, slot_id, requested_start, duration_minutes, admin_note")
      .eq("id", data.id)
      .maybeSingle();

    if (bookingErr) throw new Error(bookingErr.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");

    // Session-Art immer an der Buchung selbst merken (nicht nur am gemeinsamen Tages-Zeitfenster).
    {
      const { setSessionTypeInNote } = await import("./session-type");
      const nextNote = setSessionTypeInNote((booking as { admin_note?: string | null }).admin_note, {
        isDuo: data.booking_type === "duo",
        partner: data.booking_type === "duo" ? data.duo_partner?.trim() || null : null,
      });
      const { error: noteErr } = await context.supabase.from("bookings").update({ admin_note: nextNote }).eq("id", booking.id);
      if (noteErr) throw new Error(noteErr.message);
    }

    const classification = {
      is_duo: data.booking_type === "duo",
      is_content_shoot: data.is_content_shoot,
      duo_partner:
        data.booking_type === "duo"
          ? data.duo_partner?.trim() || null
          : null,
    };

    let slotId = booking.slot_id;
    if (!slotId) {
      if (!booking.requested_start) {
        throw new Error("Bitte zuerst Datum und Uhrzeit des Termins speichern.");
      }

      const startsAt = new Date(booking.requested_start);
      const durationMinutes = booking.duration_minutes ?? 60;
      const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

      const { data: newSlot, error: createSlotErr } = await context.supabase
        .from("availability_slots")
        .insert({
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
          status: "booked",
          is_hidden: true,
          ...classification,
        })
        .select("id")
        .single();

      if (createSlotErr || !newSlot) {
        throw new Error(createSlotErr?.message ?? "Termin-Slot konnte nicht angelegt werden.");
      }

      slotId = newSlot.id;
      const { error: linkErr } = await context.supabase
        .from("bookings")
        .update({ slot_id: slotId })
        .eq("id", booking.id);
      if (linkErr) throw new Error(linkErr.message);
    } else {
      // Das Zeitfenster nur ändern, wenn es dem Termin allein gehört (eigener, versteckter Slot).
      // Öffentliche Tages-Zeitfenster mit mehreren Gästen bleiben unverändert.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: ownSlot } = await supabaseAdmin
        .from("availability_slots")
        .select("id, status, is_hidden")
        .eq("id", slotId)
        .maybeSingle();
      const { data: sharing } = await supabaseAdmin
        .from("bookings")
        .select("id")
        .eq("slot_id", slotId)
        .neq("id", booking.id)
        .in("status", ["pending", "waiting_deposit", "confirmed", "rescheduling"]);
      const ownsSlot = ownSlot?.status === "booked" && ownSlot?.is_hidden && !(sharing ?? []).length;
      if (ownsSlot) {
        const { error: slotErr } = await context.supabase
          .from("availability_slots")
          .update(classification)
          .eq("id", slotId);
        if (slotErr) throw new Error(slotErr.message);
      }
    }

    return { ok: true };
  });
export const updateBookingPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      anzahlung: z.number().min(0).max(1_000_000),
      bar: z.number().min(0).max(1_000_000),
      anzahlung_method: z.string().max(100).nullable().optional(),
      deposit_exemption_reason: z.enum(["regular_customer", "trust", "exception", "colleague_guarantees", "spontaneous"]).nullable().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { supabaseAdmin: fixDb } = await import("@/integrations/supabase/client.server");
    const { countdownIfNewlyFixed, isBookingFixed } = await import("./countdown-mail.server");
    const wasFixed = await isBookingFixed(fixDb, data.id);
    const payload: { anzahlung: number; bar: number; anzahlung_method?: string | null; anzahlung_paid?: boolean; anzahlung_paid_at?: string | null; deposit_exemption_reason?: string | null } = {
      anzahlung: data.deposit_exemption_reason ? 0 : data.anzahlung,
      bar: data.bar,
      deposit_exemption_reason: data.deposit_exemption_reason ?? null,
    };
    if (data.deposit_exemption_reason) {
      payload.anzahlung_method = null;
      payload.anzahlung_paid = false;
      payload.anzahlung_paid_at = null;
    } else if (data.anzahlung_method !== undefined) {
      const trimmed = data.anzahlung_method?.trim() ?? "";
      payload.anzahlung_method = trimmed.length ? trimmed : null;
    }
    const { error } = await context.supabase
      .from("bookings")
      .update(payload)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, newlyFixed: await countdownIfNewlyFixed(fixDb, data.id, wasFixed) };
  });

/* ---------- ADMIN: mark deposit as received and send final confirmation ---------- */

export const markDepositPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
  z.object({
    id: z.string().uuid(),
    anzahlung_paid_at: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/),
  }).parse(d),
)
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error: fetchErr } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email, duration, duration_minutes, requested_start, anzahlung, bar, confirmation_note, availability_slots(starts_at)")
      .eq("id", data.id)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    if (!booking.guest_email) throw new Error("Keine Gast-E-Mail hinterlegt.");

    const anzahlungNum = Number(booking.anzahlung || 0);
    if (anzahlungNum <= 0) {
      throw new Error("Es ist keine Anzahlung hinterlegt, die als eingegangen markiert werden könnte.");
    }

    // „Anzahlung fehlt noch“: Jetzt erst im Kalender blockieren (vor dem Markieren,
    // damit bei einer Überschneidung nichts halb gespeichert wird).
    {
      const { supabaseAdmin: deferredDb } = await import("@/integrations/supabase/client.server");
      const { activateDeferredBooking } = await import("./deferred-booking.server");
      await activateDeferredBooking(deferredDb, data.id, context.userId);
    }

    const { error } = await context.supabase
      .from("bookings")
     .update({
  anzahlung_paid: true,
  anzahlung_paid_at: `${data.anzahlung_paid_at}T12:00:00.000Z`,
})
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    // Reservierung bezahlt: fest bestätigt, sonst liefe die Reservierung nach 24 Std. ab.
    const { error: confirmErr } = await context.supabase
      .from("bookings")
      .update({ status: "confirmed" })
      .eq("id", data.id)
      .eq("status", "waiting_deposit");
    if (confirmErr) throw new Error(confirmErr.message);

    // Ohne echte E-Mail-Adresse (manuell eingetragen) keine Bestätigungsmail.
    if (/@intern\.local$/i.test(booking.guest_email ?? "")) {
      return { ok: true };
    }

    // Send final confirmation email with rest-amount hint.
    try {
      const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
      const { firstName } = await import("./countdown-share");

      const slot = booking.availability_slots as { starts_at?: string } | null;
      const startIso = (booking as { requested_start?: string | null }).requested_start ?? slot?.starts_at ?? null;
      const wishDate = startIso
        ? new Date(startIso).toLocaleString("de-DE", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: "Europe/Berlin",
          })
        : undefined;

      const barExplicit = Number(booking.bar);
      const hasExplicitBar = Number.isFinite(barExplicit) && barExplicit > 0;

      // Fallback: if admin did not fill "bar", derive the rest from the current duration price.
      let restNum = hasExplicitBar ? barExplicit : 0;
      let totalNum = anzahlungNum + restNum;

      if (!hasExplicitBar && booking.duration_minutes) {
        const computedTotal = sessionPriceForMinutes(booking.duration_minutes) ?? 0;
        if (computedTotal > anzahlungNum) {
          restNum = computedTotal - anzahlungNum;
          totalNum = computedTotal;
        }
      }

      const fmt = (n: number) => `${n.toLocaleString("de-DE")} €`;
      const totalAmount = totalNum > 0 ? fmt(totalNum) : undefined;
      const restAmount = restNum > 0 ? fmt(restNum) : undefined;
      const depositAmount = anzahlungNum > 0 ? fmt(anzahlungNum) : undefined;

      // Include restAmount in idempotency key so a re-send with new bar amount goes through.
      const idemp = `booking-deposit-paid-${booking.id}-${restNum}`;

      await enqueueTransactionalEmail({
        templateName: "booking-confirmed",
        recipientEmail: booking.guest_email,
        templateData: {
          guestName: firstName(booking.guest_name) || undefined,
          wishDate,
          duration: booking.duration ?? undefined,
          totalAmount,
          depositAmount,
          restAmount,
          priceItems: await loadPriceItems(context.supabase, booking.id, totalAmount),
          appointmentUrl: await loadAppointmentUrl(booking.id),
            missingInfo: await loadMissingInfo(booking.id),
          arrival: await loadArrival(booking.id, booking.confirmation_note, true),
          confirmationNote: booking.confirmation_note?.trim() ? booking.confirmation_note.trim() : undefined,
          depositPending: false,
          depositPaid: true,
        },
        idempotencyKey: idemp,
      });
    } catch (err) {
      console.error("Failed to enqueue deposit-paid email", err);
    }


    return { ok: true };
  });

export const updateDepositPaidDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      anzahlung_paid_at: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { supabaseAdmin: fixDb } = await import("@/integrations/supabase/client.server");
    const { countdownIfNewlyFixed, isBookingFixed } = await import("./countdown-mail.server");
    const wasFixed = await isBookingFixed(fixDb, data.id);

    const { error } = await context.supabase
      .from("bookings")
      .update({
        anzahlung_paid: true,
        anzahlung_paid_at: `${data.anzahlung_paid_at}T12:00:00.000Z`,
      })
      .eq("id", data.id);

    if (error) throw new Error(error.message);

    {
      const { supabaseAdmin: deferredDb } = await import("@/integrations/supabase/client.server");
      const { activateDeferredBooking } = await import("./deferred-booking.server");
      await activateDeferredBooking(deferredDb, data.id, context.userId);
    }

    return { ok: true, newlyFixed: await countdownIfNewlyFixed(fixDb, data.id, wasFixed) };
  });

export const updateBookingStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      studio: z.string().trim().min(1).max(200),
      studio_address: z.string().trim().max(300).nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { error } = await (context.supabase as any).rpc("admin_update_booking_studio", {
      p_booking_id: data.id,
      p_location: data.studio,
      p_location_address: data.studio_address || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- ADMIN: manual booking (e.g. from Telegram / E-Mail) ---------- */

const manualBookingInput = z.object({
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  location: z.string().trim().min(1).max(200),
  guest_name: z.string().trim().min(1).max(120),
  guest_contact: z.string().trim().max(200).optional().nullable(),
  guest_email: z.string().trim().email().max(200).optional().nullable(),
  language: z.enum(["de", "en"]).optional().nullable(),
  contact_way: z.enum(["whatsapp", "sms", "email"]).optional().nullable(),
  calendar_day_type: z.enum(["single", "duo"]).optional(),
  calendar_duo_partner: z.string().trim().max(120).optional().nullable(),
  source: z.string().trim().max(60).optional().nullable(),
  internal_note: z.string().trim().max(2000).optional().nullable(),
  preferences: z.string().trim().max(2000).optional().nullable(),
  outfit: z.string().trim().max(1000).optional().nullable(),
  taboos: z.string().trim().max(2000).optional().nullable(),
  health_notes: z.string().trim().max(2000).optional().nullable(),
  booking_type: z.enum(["single", "duo", "content", "custom_content"]),
  liegezeit_only: z.boolean().default(false),
  liegezeit_duration_minutes: z.number().int().min(15).max(24 * 60).nullable().optional(),
  liegezeit_type: z.enum(["beaufsichtigt", "unbeaufsichtigt"]).nullable().optional(),
  duo_partner: z.string().trim().max(120).optional().nullable(),
  total_amount: z.number().min(0).max(1_000_000),
  deposit_amount: z.number().min(0).max(1_000_000),
  deposit_method: z.string().trim().min(1).max(100).nullable(),
  deposit_paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  deposit_exemption_reason: z.enum(["regular_customer", "trust", "exception", "colleague_guarantees", "spontaneous"]).nullable(),
  onsite_method: z.string().trim().min(1).max(100).nullable(),
  onsite_paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  // „Anzahlung fehlt noch“: Termin sofort im Kalender belegen, Anzahlung bleibt als offen vermerkt.
  deposit_pending: z.boolean().optional().default(false),
}).superRefine((data, ctx) => {
  if (data.liegezeit_only && !data.liegezeit_duration_minutes) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["liegezeit_duration_minutes"], message: "Bitte eine gültige Liegezeit angeben." });
  }
  if (!data.liegezeit_only && data.total_amount <= 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["total_amount"], message: "Der Sessionpreis muss größer als 0 € sein." });
  }
});

// „Anzahlung fehlt noch“: Buchung mit offener Anzahlung anlegen und die Zeit
// trotzdem sofort im Kalender belegen. Der Kunde bekommt dabei keine Mail.
async function createDeferredManualBooking(
  data: z.infer<typeof manualBookingInput>,
  durationMinutes: number,
  adminUserId: string,
) {
  if (!(data.deposit_amount > 0)) {
    throw new Error("Bitte den Betrag der offenen Anzahlung eintragen.");
  }
  if (data.deposit_amount > data.total_amount) {
    throw new Error("Die Anzahlung darf nicht höher als der Gesamtpreis sein.");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const contact = data.guest_contact?.trim() ?? "";
  const guestEmail = data.guest_email?.trim() || `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`;
  const profileSections = [
    data.outfit ? `Outfit / Kleidung:\n${data.outfit}` : null,
    data.preferences ? `Vorlieben & Wünsche:\n${data.preferences}` : null,
    data.taboos ? `Tabus & Grenzen:\n${data.taboos}` : null,
    data.health_notes ? `Gesundheitliche Hinweise:\n${data.health_notes}` : null,
  ].filter(Boolean);
  const originLines = [
    data.source ? `Quelle: ${data.source}` : null,
    contact ? `Kontakt: ${contact}` : null,
  ].filter(Boolean);
  const message = [
    ...originLines,
    ...profileSections,
    "—\nManuell durch Admin eingetragen. Anzahlung fehlt noch.",
  ].join("\n\n").slice(0, 2000);
  const combinedInternalNote = [
    data.outfit ? `Outfit / Kleidung:\n${data.outfit}` : null,
    data.preferences ? `Vorlieben & Wünsche:\n${data.preferences}` : null,
    data.taboos ? `Tabus & Grenzen:\n${data.taboos}` : null,
    data.health_notes ? `Gesundheitliche Hinweise:\n${data.health_notes}` : null,
    data.internal_note ? `Weitere Notiz:\n${data.internal_note}` : null,
    data.onsite_method ? `Vor Ort Zahlungsmethode: ${data.onsite_method}` : null,
  ].filter(Boolean).join("\n\n") || null;
  const duoPartner = data.booking_type === "duo"
    ? data.duo_partner?.trim() || data.calendar_duo_partner?.trim() || null
    : data.booking_type === "single" && data.calendar_day_type === "duo"
      ? data.calendar_duo_partner?.trim() || null
      : null;
  if ((data.booking_type === "duo" || (data.booking_type === "single" && data.calendar_day_type === "duo")) && !duoPartner) {
    throw new Error("Bitte die Duo-Partnerin für diesen Tag angeben.");
  }

  const { data: inserted, error } = await supabaseAdmin
    .from("bookings")
    .insert({
      slot_id: null,
      guest_name: data.guest_name,
      guest_email: guestEmail,
      duration:
        data.booking_type === "duo"
          ? "Duo Session"
          : data.booking_type === "custom_content"
            ? "Custom Content"
            : data.booking_type === "content"
              ? "Content Dreh"
              : `${durationMinutes} Minuten`,
      duration_minutes: durationMinutes,
      requested_start: data.starts_at,
      message,
      status: "waiting_deposit",
      admin_note: combinedInternalNote,
      studio_override: data.location,
      anzahlung: data.deposit_amount,
      anzahlung_method: null,
      anzahlung_paid: false,
      anzahlung_paid_at: null,
      deposit_exemption_reason: null,
      bar: data.total_amount - data.deposit_amount,
      cash_received_at: data.onsite_paid_at ? `${data.onsite_paid_at}T12:00:00.000Z` : null,
      fully_paid: false,
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(error?.message ?? "Termin konnte nicht gespeichert werden.");

  const { saveDeferredSlot, activateDeferredBooking, deleteDeferredSlot } = await import("./deferred-booking.server");
  try {
    await saveDeferredSlot(supabaseAdmin, inserted.id, {
      starts_at: data.starts_at,
      ends_at: data.ends_at,
      location: data.location,
      booking_type: data.booking_type,
      duo_partner: duoPartner,
      internal_note: combinedInternalNote,
    });
    await activateDeferredBooking(supabaseAdmin, inserted.id, adminUserId);
  } catch (saveError) {
    // Überschneidung o. Ä.: nichts halb gespeichert lassen.
    await supabaseAdmin.from("bookings").delete().eq("id", inserted.id);
    await deleteDeferredSlot(supabaseAdmin, inserted.id).catch(() => undefined);
    throw saveError;
  }
  return { ok: true, slot_id: null, deposit_pending: true, booking_ids: [] as string[] };
}

export const createManualBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => manualBookingInput.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const depositExemptionReason =
      data.deposit_exemption_reason === "spontaneous"
        ? "exception"
        : data.deposit_exemption_reason;

    const startsAt = new Date(data.starts_at);
    const endsAt = new Date(data.ends_at);
    if (!(endsAt > startsAt)) {
      throw new Error("Endzeit muss nach Startzeit liegen.");
    }
    const durationMinutes = data.liegezeit_only
      ? data.liegezeit_duration_minutes!
      : Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000);
    if (durationMinutes < 15) {
      throw new Error("Termin muss mindestens 15 Minuten dauern.");
    }
    // Eine feste E-Mail-Kennung für diesen Kunden, damit Vorlieben & Tabus
    // dauerhaft beim Kunden gemerkt werden können.
    const profileEmail = data.guest_email?.trim() ||
      `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`;
    // Sprache vor den Mails merken, damit gleich die erste Nachricht stimmt.
    if (data.language) {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { saveCustomerLanguage } = await import("./customer-language.server");
      await saveCustomerLanguage(db as any, profileEmail, data.language);
    }
    if (data.contact_way) {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { saveContactWay } = await import("./customer-contact.server");
      // Nur für die Knöpfe im Admin: Der Termin soll daran nicht scheitern.
      await saveContactWay(db as any, { phone: data.guest_contact, email: profileEmail }, data.contact_way).catch((e) => console.error(e));
    }
    const rememberProfile = () =>
      data.booking_type === "custom_content"
        ? Promise.resolve()
        : rememberCustomerProfile(context.supabase, {
            email: profileEmail,
            name: data.guest_name,
            vorlieben: data.preferences ?? null,
            tabus: data.taboos ?? null,
            gesundheit: data.health_notes ?? null,
            safeword: data.internal_note?.match(/^\s*Safeword:\s*(.+)$/im)?.[1]?.trim() ?? null,
            mode: "replace",
          });
    if (data.deposit_pending && !data.liegezeit_only) {
      const deferredResult = await createDeferredManualBooking({ ...data, guest_email: profileEmail }, durationMinutes, context.userId);
      await rememberProfile();
      return deferredResult;
    }
    if (!depositExemptionReason && data.deposit_amount > 0 && !data.deposit_paid_at) {
      throw new Error("Das Eingangsdatum der Zahlung fehlt.");
    }
    if (data.booking_type !== "custom_content" && !depositExemptionReason && data.deposit_amount <= 0) {
      throw new Error("Die erhaltene Anzahlung muss größer als 0 € sein.");
    }
    if (data.deposit_amount > data.total_amount) {
      throw new Error("Die Anzahlung darf nicht höher als der Gesamtpreis sein.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const contact = data.guest_contact?.trim() ?? "";
    const guestEmail = profileEmail;
    await rememberProfile();
    const profileSections = [
      data.outfit ? `Outfit / Kleidung:\n${data.outfit}` : null,
      data.preferences ? `${data.booking_type === "custom_content" ? "Custom-Content-Wunsch" : "Vorlieben & Wünsche"}:\n${data.preferences}` : null,
      data.taboos ? `Tabus & Grenzen:\n${data.taboos}` : null,
      data.health_notes ? `Gesundheitliche Hinweise:\n${data.health_notes}` : null,
    ].filter(Boolean);
    const originLines = [
      data.source ? `Quelle: ${data.source}` : null,
      contact ? `Kontakt: ${contact}` : null,
    ].filter(Boolean);
    const message = data.booking_type === "custom_content"
      ? "Custom Content – manuell durch Admin eingetragen."
      : [
          ...originLines,
          ...profileSections,
          "—\nManuell durch Admin eingetragen.",
        ].join("\n\n").slice(0, 2000);
    const combinedInternalNote = [
      data.outfit ? `Outfit / Kleidung:\n${data.outfit}` : null,
      data.preferences ? `Vorlieben & Wünsche:\n${data.preferences}` : null,
      data.taboos ? `Tabus & Grenzen:\n${data.taboos}` : null,
      data.health_notes ? `Gesundheitliche Hinweise:\n${data.health_notes}` : null,
      data.internal_note ? `Weitere Notiz:\n${data.internal_note}` : null,
      data.onsite_method ? `Vor Ort Zahlungsmethode: ${data.onsite_method}` : null,
    ].filter(Boolean).join("\n\n") || null;

    if (data.liegezeit_only) {
      const liegezeitNote = [
        combinedInternalNote,
        `Nur Liegezeit – keine Session: ${durationMinutes} Minuten`,
        `Art: ${data.liegezeit_type ?? "unbeaufsichtigt"}`,
        `Preis: ${data.total_amount.toLocaleString("de-DE", { style: "currency", currency: "EUR" })}`,
        `Standort: ${data.location}`,
      ].filter(Boolean).join("\n\n");
      const liegezeitMessage = [
        ...originLines,
        ...profileSections,
        `—\nNur Liegezeit (${durationMinutes} Minuten), keine Session. Manuell durch Admin eingetragen.`,
      ].join("\n\n").slice(0, 2000);
      const { data: liegezeitBooking, error: liegezeitErr } = await supabaseAdmin
        .from("bookings")
        .insert({
          slot_id: null,
          guest_name: data.guest_name,
          guest_email: guestEmail,
          duration: `Nur Liegezeit · ${durationMinutes} Minuten`,
          duration_minutes: null,
          requested_start: data.starts_at,
          message: liegezeitMessage,
          status: "confirmed",
          admin_note: liegezeitNote,
          studio_override: data.location,
          anzahlung: depositExemptionReason ? 0 : data.deposit_amount,
          anzahlung_method: depositExemptionReason ? data.onsite_method : data.deposit_method,
          anzahlung_paid: !depositExemptionReason && data.deposit_amount > 0,
          anzahlung_paid_at: !depositExemptionReason && data.deposit_amount > 0 && data.deposit_paid_at ? `${data.deposit_paid_at}T12:00:00.000Z` : null,
          deposit_exemption_reason: depositExemptionReason,
          bar: data.total_amount - (depositExemptionReason ? 0 : data.deposit_amount),
          cash_received_at: data.onsite_paid_at ? `${data.onsite_paid_at}T12:00:00.000Z` : null,
          fully_paid: Boolean(data.onsite_paid_at) || (!depositExemptionReason && data.total_amount === data.deposit_amount),
        })
        .select("id")
        .single();
      if (liegezeitErr || !liegezeitBooking) throw new Error(liegezeitErr?.message ?? "Termin konnte nicht gespeichert werden.");
      const { sendCountdownMail } = await import("./countdown-mail.server");
      await sendCountdownMail(supabaseAdmin, liegezeitBooking.id);
      return { ok: true, slot_id: null, liegezeit_only: true, booking_ids: [liegezeitBooking.id] };
    }

    // First check only real blocked/reserved/booked slots. Open availability
    // windows must not block a manual booking; they are resized below.
    const { data: blocking, error: blockingErr } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, status, location, is_content_shoot")
      .neq("status", "open")
      .lt("starts_at", endsAt.toISOString())
      .gt("ends_at", startsAt.toISOString());
    if (blockingErr) throw new Error(blockingErr.message);

    // Erlaubt genau eine parallele Kombination aus normaler Session + Content.
    // Zwei normale Termine oder zwei Content-Termine zur selben Zeit bleiben gesperrt.
    const newIsContentAppointment = data.booking_type === "content" || data.booking_type === "custom_content";
    const incompatibleBlocking = (blocking ?? []).filter(
      (slot) => Boolean(slot.is_content_shoot) === newIsContentAppointment,
    );
    if (incompatibleBlocking.length > 0) {
      throw new Error(
        newIsContentAppointment
          ? "In diesem Zeitraum existiert bereits ein anderer Content-Termin."
          : "In diesem Zeitraum existiert bereits ein anderer normaler Termin.",
      );
    }

    const { data: openOverlaps, error: openOverlapErr } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, status, location, buffer_minutes, is_duo, is_content_shoot, duo_partner, is_hidden")
      .eq("status", "open")
      .lt("starts_at", endsAt.toISOString())
      .gt("ends_at", startsAt.toISOString());
    if (openOverlapErr) throw new Error(openOverlapErr.message);

    const inferredDuoPartner = (openOverlaps ?? []).find((slot) => slot.is_duo && slot.duo_partner)?.duo_partner ?? null;
    const duoDayPartner = data.booking_type === "duo"
      ? data.duo_partner?.trim() || data.calendar_duo_partner?.trim() || inferredDuoPartner
      : data.booking_type === "single" && data.calendar_day_type === "duo"
        ? data.calendar_duo_partner?.trim() || inferredDuoPartner
        : null;

    if ((data.booking_type === "duo" || (data.booking_type === "single" && data.calendar_day_type === "duo")) && !duoDayPartner) {
      throw new Error("Bitte die Duo-Partnerin für diesen Tag angeben.");
    }

    for (const s of openOverlaps ?? []) {
      const sStart = new Date(s.starts_at);
      const sEnd = new Date(s.ends_at);
      const leftKeep = sStart < startsAt;
      const rightKeep = sEnd > endsAt;
      if (leftKeep && rightKeep) {
        // Split: shrink existing to left part, insert new right part.
        const { error: updErr } = await supabaseAdmin
          .from("availability_slots")
          .update({ ends_at: startsAt.toISOString() })
          .eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
        const { error: insErr } = await supabaseAdmin
          .from("availability_slots")
          .insert({
            starts_at: endsAt.toISOString(),
            ends_at: s.ends_at,
            location: s.location,
            status: "open",
            buffer_minutes: s.buffer_minutes ?? 30,
            is_duo: s.is_duo ?? false,
            is_content_shoot: s.is_content_shoot ?? false,
            duo_partner: s.is_duo ? s.duo_partner ?? null : null,
            is_hidden: s.is_hidden ?? false,
          });
        if (insErr) throw new Error(insErr.message);
        const { carryManualBooked } = await import("./slot-manual-booked.functions");
        await carryManualBooked(s.id, endsAt.toISOString(), s.ends_at);
      } else if (leftKeep) {
        const { error: updErr } = await supabaseAdmin
          .from("availability_slots")
          .update({ ends_at: startsAt.toISOString() })
          .eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
      } else if (rightKeep) {
        const { error: updErr } = await supabaseAdmin
          .from("availability_slots")
          .update({ starts_at: endsAt.toISOString() })
          .eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
      } else {
        const { error: delErr } = await supabaseAdmin
          .from("availability_slots")
          .delete()
          .eq("id", s.id);
        if (delErr) throw new Error(delErr.message);
      }
    }

    // 1. Create the slot as already-booked so the calendar hides it.
    const { data: slot, error: slotErr } = await supabaseAdmin
      .from("availability_slots")
    .insert({
  starts_at: data.starts_at,
  ends_at: data.ends_at,
  location: data.location,
  status: "booked",
  is_hidden: true,
  is_duo: data.booking_type === "duo",
  is_content_shoot: data.booking_type === "content" || data.booking_type === "custom_content",
  duo_partner:
    data.booking_type === "duo"
      ? duoDayPartner
      : data.booking_type === "single" && data.calendar_day_type === "duo"
        ? duoDayPartner
        : null,
})
      .select("id")
      .single();
    if (slotErr || !slot) {
      throw new Error(slotErr?.message ?? "Termin konnte nicht angelegt werden.");
    }

    if (combinedInternalNote || context.userId) {
      await supabaseAdmin
        .from("availability_slot_admin_meta")
        .insert({
          slot_id: slot.id,
          internal_note: combinedInternalNote,
          created_by: context.userId,
        });
    }

    // 2. Create the confirmed booking that fills the whole window.
    const { data: createdBooking, error: bookingErr } = await supabaseAdmin
      .from("bookings")
      .insert({
        slot_id: slot.id,
        guest_name: data.guest_name,
        guest_email: guestEmail,
        duration:
  data.booking_type === "duo"
    ? "Duo Session"
    : data.booking_type === "custom_content"
      ? "Custom Content"
      : data.booking_type === "content"
        ? "Content Dreh"
        : `${durationMinutes} Minuten`,
        duration_minutes: durationMinutes,
        requested_start: data.starts_at,
        message,
        status: "confirmed",
        admin_note: combinedInternalNote,
        anzahlung: depositExemptionReason ? 0 : data.deposit_amount,
        anzahlung_method: depositExemptionReason ? data.onsite_method : data.deposit_method,
        anzahlung_paid: !depositExemptionReason && data.deposit_amount > 0,
        anzahlung_paid_at: !depositExemptionReason && data.deposit_amount > 0 && data.deposit_paid_at ? `${data.deposit_paid_at}T12:00:00.000Z` : null,
        deposit_exemption_reason: depositExemptionReason,
        bar: data.total_amount - (depositExemptionReason ? 0 : data.deposit_amount),
        cash_received_at: data.onsite_paid_at ? `${data.onsite_paid_at}T12:00:00.000Z` : null,
        fully_paid: Boolean(data.onsite_paid_at) || (!depositExemptionReason && data.total_amount === data.deposit_amount),
      })
      .select("id")
      .single();
    if (bookingErr || !createdBooking) {
      // Roll back the slot to avoid orphan blocked windows.
      await supabaseAdmin.from("availability_slots").delete().eq("id", slot.id);
      throw new Error(bookingErr?.message ?? "Termin konnte nicht gespeichert werden.");
    }

    // Termin ist fix: Countdown-Link per Mail (ohne echte E-Mail bietet der Admin WhatsApp an).
    const { sendCountdownMail } = await import("./countdown-mail.server");
    await sendCountdownMail(supabaseAdmin, createdBooking.id);

    return { ok: true, slot_id: slot.id, booking_ids: [createdBooking.id] };
  });

export const getBookingDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select(
        "id, slot_id, guest_name, guest_email, guest_phone, duration, duration_minutes, requested_start, message, status, admin_note, confirmation_note, anzahlung, anzahlung_paid, anzahlung_paid_at, anzahlung_method, deposit_exemption_reason, bar, studio_override, studio_address_override, created_at, updated_at, availability_slots(starts_at, ends_at, location, location_address, is_duo, is_content_shoot, duo_partner)"
      )
      .eq("id", data.id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");

    let customerSpecialRules = "";
    // CRM-Eintrag finden: zuerst über die E-Mail, sonst über den Namen
    // (z. B. bei manuell eingetragenen Terminen ohne echte E-Mail).
    type CrmNote = { email: string; pseudonym: string | null; vorlieben: string | null; tabus: string | null; gesundheit?: string | null; safeword?: string | null; admin_note: string | null };
    let crmNote: CrmNote | null = null;
    const escapeLike = (value: string) => value.replace(/[%_\\]/g, "\\$&");
    const loadNote = async (column: "email" | "pseudonym", value: string) => {
      const full = await context.supabase
        .from("customer_notes")
        .select("email, pseudonym, vorlieben, tabus, gesundheit, safeword, admin_note")
        .ilike(column, escapeLike(value))
        .limit(1);
      if (!full.error) return (full.data?.[0] ?? null) as CrmNote | null;
      const legacy = await context.supabase
        .from("customer_notes")
        .select("email, pseudonym, vorlieben, tabus, admin_note")
        .ilike(column, escapeLike(value))
        .limit(1);
      if (legacy.error) throw new Error(legacy.error.message);
      return (legacy.data?.[0] ?? null) as CrmNote | null;
    };
    if (booking.guest_email) crmNote = await loadNote("email", String(booking.guest_email).trim());
    const guestName = String(booking.guest_name ?? "").trim();
    if (!crmNote && guestName.length >= 2) {
      crmNote = await loadNote("pseudonym", guestName);
      if (!crmNote) {
        // Früheres Pseudonym des Kunden (nach Umbenennen auf den echten Namen gemerkt).
        const { data: aliasRows } = await context.supabase
          .from("customer_notes")
          .select("email")
          .ilike("admin_note", `%[[CRM_PSEUDONYME]]%${escapeLike(guestName)}%`)
          .limit(10);
        for (const row of aliasRows ?? []) {
          const candidate = await loadNote("email", String(row.email ?? ""));
          const aliases = customerAliasList(splitCustomerProfileExtras(splitCustomerAdminNote(candidate?.admin_note).adminNote).pseudonyme);
          if (candidate && aliases.some((alias) => alias.toLocaleLowerCase("de-DE") === guestName.toLocaleLowerCase("de-DE"))) {
            crmNote = candidate;
            break;
          }
        }
      }
      if (!crmNote) {
        const { data: sameName } = await context.supabase
          .from("bookings")
          .select("guest_email")
          .ilike("guest_name", escapeLike(guestName))
          .not("guest_email", "is", null)
          .limit(20);
        const otherEmail = (sameName ?? [])
          .map((row: { guest_email: string | null }) => (row.guest_email ?? "").trim())
          .find((email: string) => email && !/@intern\.local$/i.test(email) && email.toLowerCase() !== String(booking.guest_email ?? "").toLowerCase());
        if (otherEmail) crmNote = await loadNote("email", otherEmail);
      }
    }
    const crmSplit = splitCustomerAdminNote(crmNote?.admin_note);
    customerSpecialRules = crmSplit.specialRules;
    const customerProfile = crmNote
      ? {
          email: crmNote.email,
          name: crmNote.pseudonym,
          vorlieben: crmNote.vorlieben,
          tabus: crmNote.tabus,
          gesundheit: crmNote.gesundheit ?? splitCustomerProfileExtras(crmSplit.adminNote).gesundheit,
          safeword: crmNote.safeword ?? splitCustomerProfileExtras(crmSplit.adminNote).safeword,
          wuensche: splitCustomerProfileExtras(crmSplit.adminNote).wuensche,
          adminNote: splitCustomerProfileExtras(crmSplit.adminNote).note || null,
          matchedBy: booking.guest_email && crmNote.email?.toLowerCase() === String(booking.guest_email).toLowerCase() ? "email" : "name",
        }
      : null;

    // Load email log entries related to this booking. We match by suffix on
    // message_id (idempotency keys end with the booking id) and recipient.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Query separately using parameterized filters to avoid PostgREST filter
    // injection via guest-controlled email. Merge results in code.
    const emailCols = "id, message_id, template_name, recipient_email, status, error_message, created_at";
    const [byMsgId, byRecipient] = await Promise.all([
      supabaseAdmin
        .from("email_send_log")
        .select(emailCols)
        .like("message_id", `%${booking.id}`)
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("email_send_log")
        .select(emailCols)
        .eq("recipient_email", booking.guest_email)
        .order("created_at", { ascending: false })
        .limit(300),
    ]);
    const emails = [...(byMsgId.data ?? []), ...(byRecipient.data ?? [])]
      .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""))
      .slice(0, 300);

    // Dedup by message_id, keep latest status
    const seen = new Set<string>();
    const lastReminder = { at: 0 };
    const dedupedEmails = (emails ?? []).filter((e) => {
      // Frühere Terminerinnerungen wurden bis zu 12-mal protokolliert, aber nur einmal verschickt.
      if (e.template_name === "booking-reminder") {
        const at = new Date(e.created_at).getTime();
        if (lastReminder.at && lastReminder.at - at < 4 * 60 * 60_000) return false;
        lastReminder.at = at;
      }
      const key = e.message_id ?? e.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Extract optional Content-Dreh photo path from the message and mint a
    // short-lived signed URL so the admin UI can preview the private file.
    let photoUrl: string | null = null;
    let photoPath: string | null = null;
    const match = booking.message?.match(/Foto:\s*contentdreh-uploads\/([^\s\n]+)/);
    if (match?.[1]) {
      photoPath = match[1];
      const { data: signed } = await supabaseAdmin.storage
        .from("contentdreh-uploads")
        .createSignedUrl(photoPath, 60 * 30);
      photoUrl = signed?.signedUrl ?? null;
    }

    // Anfahrt für die Textvorlage „Termin fixiert“, nur bei festem Termin.
    const { arrivalForBooking } = await import("./arrival.server");
    const detailSlot = booking.availability_slots as any;
    const arrival = await arrivalForBooking(supabaseAdmin as any, { ...booking, slot: Array.isArray(detailSlot) ? detailSlot[0] ?? null : detailSlot });

    return { booking, arrival, emails: dedupedEmails, photoUrl, photoPath, customerSpecialRules, customerProfile };
  });


export const previewEmail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ logId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: log, error } = await supabaseAdmin
      .from("email_send_log")
      .select("id, message_id, template_name, recipient_email, status, error_message, created_at, metadata")
      .eq("id", data.logId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!log) throw new Error("Email-Eintrag nicht gefunden.");

    let meta = (log.metadata as Record<string, any> | null) ?? {};
    // Queue processor writes a follow-up row (status=sent) without metadata.
    // Fall back to the earliest row for the same message_id which carries
    // the original template_data + subject.
    if ((!meta.template_data || !meta.subject) && log.message_id) {
      const { data: sibling } = await supabaseAdmin
        .from("email_send_log")
        .select("metadata")
        .eq("message_id", log.message_id)
        .not("metadata", "is", null)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (sibling?.metadata) meta = sibling.metadata as Record<string, any>;
    }
    const templateData = (meta.template_data as Record<string, any> | undefined) ?? {};

    let subject: string = typeof meta.subject === "string" ? meta.subject : "";
    let html = "";
    let renderError: string | null = null;

    try {
      const React = await import("react");
      const { render } = await import("@react-email/components");
      const { TEMPLATES } = await import("@/lib/email-templates/registry");
      const tpl = TEMPLATES[log.template_name as keyof typeof TEMPLATES];
      if (tpl) {
        const el = React.createElement(tpl.component as any, templateData);
        // Neue Mails: genau das gespeicherte Original zeigen, nicht die heutige Vorlage.
        html = typeof meta.html === "string" && meta.html ? meta.html : await render(el);
        if (!subject) {
          subject = typeof tpl.subject === "function"
            ? (tpl.subject as (d: any) => string)(templateData)
            : (tpl.subject as string);
        }
      } else {
        renderError = "Vorlage nicht gefunden.";
      }
    } catch (e) {
      renderError = e instanceof Error ? e.message : String(e);
    }

    return {
      id: log.id,
      template_name: log.template_name,
      recipient_email: log.recipient_email,
      status: log.status,
      error_message: log.error_message,
      created_at: log.created_at,
      subject,
      html,
      renderError,
    };
  });

export const retryEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ logId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: log, error } = await supabaseAdmin.from("email_send_log")
      .select("id, message_id, template_name, recipient_email, metadata")
      .eq("id", data.logId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!log) throw new Error("E-Mail-Eintrag nicht gefunden.");
    const meta = (log.metadata as Record<string, any> | null) ?? {};
    const templateData = (meta.template_data as Record<string, any> | undefined) ?? {};
    const React = await import("react");
    const { render } = await import("@react-email/components");
    const { TEMPLATES } = await import("@/lib/email-templates/registry");
    const template = TEMPLATES[log.template_name as keyof typeof TEMPLATES];
    if (!template) throw new Error("E-Mail-Vorlage nicht gefunden.");
    const element = React.createElement(template.component as any, templateData);
    const html = await render(element);
    const text = await render(element, { plainText: true });
    const subject = typeof template.subject === "function" ? (template.subject as (d: any) => string)(templateData) : template.subject;
    const { deliverEmailNow } = await import("@/lib/email/deliver.server");
    const delivery = await deliverEmailNow({ to: log.recipient_email, subject, html, text, idempotencyKey: `${log.message_id ?? log.id}-retry-${Date.now()}` });
    if (!delivery.configured) throw new Error("Kein E-Mail-Anbieter ist konfiguriert.");
    if (!delivery.success) throw new Error(`Versand fehlgeschlagen: ${delivery.reason}`);
    await supabaseAdmin.from("email_send_log").insert({
      message_id: log.message_id, template_name: log.template_name, recipient_email: log.recipient_email,
      status: "sent", metadata: { ...meta, html, subject, provider: delivery.provider, provider_message_id: delivery.providerMessageId, retried_from: log.id },
    });
    return { ok: true };
  });
