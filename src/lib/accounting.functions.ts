import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function ensureAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

const exemptionReason = z.enum(["regular_customer", "trust", "exception", "colleague_guarantees", "spontaneous"]);

const accountingInput = z.object({
  id: z.string().uuid(),
  studio: z.string().trim().min(1).max(200),
  studio_address: z.string().trim().max(500).nullable().optional(),
  anzahlung: z.number().min(0).max(1_000_000),
  anzahlung_method: z.string().trim().max(100).nullable().optional(),
  anzahlung_paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  deposit_exemption_reason: exemptionReason.nullable().optional(),
  deposit_guarantor: z.string().trim().max(120).nullable().optional(),
  bar: z.number().min(0).max(1_000_000),
  restzahlung_method: z.string().trim().max(100).nullable().optional(),
  completed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  cash_received_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  fully_paid: z.boolean(),
  status: z.enum(["open", "completed", "cancelled", "rescheduling"]),
  note: z.string().trim().max(2000).nullable().optional(),
});

const atNoon = (date: string | null | undefined) => date ? `${date}T12:00:00.000Z` : null;

export const updateBookingAccounting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => accountingInput.parse(value))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const db = context.supabase as any;
    const { data: booking, error: bookingError } = await db.from("bookings").select("id, slot_id").eq("id", data.id).maybeSingle();
    if (bookingError) throw new Error(bookingError.message);
    if (!booking) throw new Error("Buchung nicht gefunden.");

    const { supabaseAdmin: fixDb } = await import("@/integrations/supabase/client.server");
    const { countdownIfNewlyFixed, isBookingFixed } = await import("./countdown-mail.server");
    const wasFixed = await isBookingFixed(fixDb, data.id);

    const today = new Date().toISOString().slice(0, 10);
    const hasExemption = Boolean(data.deposit_exemption_reason);
    const completedDate = data.fully_paid ? (data.completed_at || today) : data.completed_at;
    const cashDate = data.fully_paid && data.bar > 0 ? (data.cash_received_at || completedDate || today) : data.cash_received_at;
    const depositDate = !hasExemption && data.anzahlung > 0 ? data.anzahlung_paid_at : null;
    const bookingStatus = data.status === "cancelled" ? "cancelled" : data.status === "rescheduling" ? "open" : "confirmed";
    const guarantor = data.deposit_exemption_reason === "colleague_guarantees" ? data.deposit_guarantor?.trim() || null : null;
    const dbExemptionReason = data.deposit_exemption_reason === "spontaneous" ? "exception" : data.deposit_exemption_reason ?? null;
    const cleanNote = (data.note ?? "")
      .replace(/(?:^|\n)Vor Ort Zahlungsmethode:\s*[^\n]*/g, "")
      .replace(/(?:^|\n)\[RESTZAHLUNG:\s*[^\]]+\]\s*/gi, "")
      .replace(/(?:^|\n)Anzahlungsregel: Spontaner Termin/g, "")
      .trim();
    const noteLines = [
      cleanNote || null,
      data.bar > 0 && data.restzahlung_method ? `Vor Ort Zahlungsmethode: ${data.restzahlung_method.trim()}` : null,
      // Gleiche Markierung wie bei „Session abschließen“, damit das Kassenbuch die neue Zahlungsart sicher übernimmt.
      data.bar > 0 && data.restzahlung_method ? `[RESTZAHLUNG: ${data.restzahlung_method.trim()}]` : null,
      data.deposit_exemption_reason === "spontaneous" ? "Anzahlungsregel: Spontaner Termin" : null,
    ].filter(Boolean);
    const savedNote = noteLines.join("\n") || null;

    const { error } = await db.from("bookings").update({
      anzahlung: hasExemption ? 0 : data.anzahlung,
      anzahlung_method: hasExemption ? (data.bar > 0 ? data.restzahlung_method?.trim() || null : null) : data.anzahlung_method?.trim() || null,
      anzahlung_paid: hasExemption ? false : Boolean(depositDate && data.anzahlung > 0),
      anzahlung_paid_at: hasExemption ? null : atNoon(depositDate),
      deposit_exemption_reason: dbExemptionReason,
      deposit_guarantor: guarantor,
      bar: data.bar,
      completed_at: atNoon(completedDate),
      cash_received_at: atNoon(cashDate),
      fully_paid: data.fully_paid || data.status === "completed",
      status: bookingStatus,
      admin_note: savedNote,
    }).eq("id", data.id);
    if (error) throw new Error(error.message);

    const { data: studioSaved, error: studioError } = await db.rpc("admin_update_booking_studio", {
      p_booking_id: data.id,
      p_location: data.studio.trim(),
      p_location_address: data.studio_address?.trim() || null,
    });
    if (studioError) throw new Error(studioError.message);
    if (!studioSaved) throw new Error("Studio-Adresse konnte nicht gespeichert werden.");

    // „Anzahlung fehlt noch“: Mit der Bestätigung jetzt auch im Kalender blockieren.
    if (bookingStatus === "confirmed" && !booking.slot_id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { activateDeferredBooking } = await import("./deferred-booking.server");
      await activateDeferredBooking(supabaseAdmin, data.id, context.userId);
      const { linkBookingToDaySlot } = await import("./slot-sync.server");
      await linkBookingToDaySlot(supabaseAdmin, data.id);
    }

    // Abgesagt oder „Neuer Termin“: Die Zeit taucht sofort wieder im Kalender auf.
    if (bookingStatus !== "confirmed" && booking.slot_id) {
      try {
        const { releaseCancelledHiddenSlot } = await import("./slot-sync.server");
        await releaseCancelledHiddenSlot(fixDb, booking.slot_id);
      } catch (slotErr) {
        console.error("Zeit konnte nicht freigegeben werden", slotErr);
      }
    }

    return { ok: true, newlyFixed: await countdownIfNewlyFixed(fixDb, data.id, wasFixed) };
  });
