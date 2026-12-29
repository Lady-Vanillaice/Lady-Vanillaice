import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { customPartnerLine, setCustomPartnerInMessage } from "@/lib/custom-partner-choice";
import { chosenPartner, customOwnAmount, customPaymentMessage } from "@/lib/custom-payment-text";
import { euro, quoteFromMessage } from "@/lib/custom-prices";

const customInput = z.object({
  guest_name: z.string().trim().min(1).max(120),
  guest_email: z.string().trim().email().max(255),
  guest_phone: z.string().trim().min(6).max(40).optional().nullable(),
  photo_count: z.string().trim().max(80).nullable().optional(),
  video_duration: z.string().trim().max(80).nullable().optional(),
  outfit: z.string().trim().max(500).nullable().optional(),
  // Optional, damit noch offene ältere Formularseiten weiter senden können.
  session_type: z.enum(["single", "duo"]).optional(),
  colleague: z.string().trim().max(200).nullable().optional(),
  message: z.string().trim().min(5).max(2000),
  age_confirmed: z.literal(true),
  preferred_language: z.enum(["de", "en"]).optional(),
});

export const submitCustomRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => customInput.parse(d))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("custom", 5, 60); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const combinedMessage = [
      "[CUSTOM ANFRAGE]",
      data.session_type ? customPartnerLine({ isDuo: data.session_type === "duo", partner: data.colleague ?? null }) : null,
      data.photo_count ? `Anzahl Bilder: ${data.photo_count}` : null,
      data.video_duration ? `Dauer Video: ${data.video_duration}` : null,
      data.outfit ? `Outfitwunsch: ${data.outfit}` : null,
      !data.session_type && data.colleague ? `Mit Kollegin: ${data.colleague}` : null,
      "",
      "Wunschvorstellung:",
      data.message,
    ].filter(Boolean).join("\n");

    const { data: row, error } = await supabaseAdmin
      .from("bookings")
      .insert({
        slot_id: null,
        guest_name: data.guest_name,
        guest_email: data.guest_email,
        guest_phone: data.guest_phone ?? null,
        duration: "Custom Content",
        message: combinedMessage,
      })
      .select("id")
      .single();

    if (error || !row) {
      console.error("Failed to insert custom request", error);
      throw new Error("Anfrage konnte nicht gespeichert werden. Bitte versuche es später erneut.");
    }

    try {
      const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
      const guestData = {
        guestName: data.guest_name,
        wishDate: "Custom Content Anfrage",
        duration: [
          data.photo_count ? `${data.photo_count} Bilder` : null,
          data.video_duration ? `Video ${data.video_duration}` : null,
        ].filter(Boolean).join(" · ") || "Custom Content",
        message: combinedMessage,
      };
      // Persönlicher Chat zur Anfrage mit Preis und Zahlung, der Link steht in der Bestätigung.
      const quote = quoteFromMessage(combinedMessage);
      const partner = chosenPartner(combinedMessage);
      const { readPartnerPayments } = await import("@/lib/custom-request.server");
      const partnerPayment = partner
        ? (await readPartnerPayments(supabaseAdmin as any).catch((): Record<string, string> => ({})))[partner]
        : null;
      const { paymentLinkFor } = await import("@/lib/payment-link.server");
      const payUrl = await paymentLinkFor(row.id, customOwnAmount(combinedMessage));
      const { startBookingChat } = await import("@/lib/request-chat.server");
      const chatUrl = await startBookingChat(supabaseAdmin as any, {
        lang: data.preferred_language,
        bookingId: row.id,
        name: data.guest_name,
        email: data.guest_email,
        summary: ["Custom Content", guestData.duration].filter((part, i, all) => all.indexOf(part) === i).join(" · "),
        reply: (lang) => customPaymentMessage({ message: combinedMessage, lang, partnerPayment, payUrl }),
      });
      await Promise.all([
        enqueueTransactionalEmail({
          templateName: "booking-confirmation",
          recipientEmail: data.guest_email,
          templateData: { ...guestData, chatUrl, isCustom: true, totalAmount: quote ? euro(quote.total) : undefined },
          idempotencyKey: `custom-confirm-${row.id}`,
        }),
        enqueueTransactionalEmail({
          templateName: "booking-notification",
          recipientEmail: "info@herzblutmadl.com",
          templateData: { type: "Custom Content", ...guestData, guestEmail: data.guest_email, bookingId: row.id },
          idempotencyKey: `custom-notify-${row.id}`,
        }),
      ]);
    } catch (err) {
      console.error("Failed to enqueue custom request emails", err);
    }

    try {
      const { sendNewBookingPush } = await import("@/lib/push-notifications.server");
      await sendNewBookingPush({ bookingId: row.id, guestName: data.guest_name, kind: "Custom Content" });
    } catch (err) {
      console.error("Push fehlgeschlagen", err);
    }

    return { id: row.id };
  });

/** Admin: Single/Duo und Kollegin bei einer Custom-Anfrage nachtragen oder ändern. */
export const updateCustomPartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      session_type: z.enum(["single", "duo"]),
      partner: z.string().trim().max(120).nullable(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: role, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) throw new Error(roleError.message);
    if (!role) throw new Error("Forbidden");

    const { data: booking, error } = await context.supabase
      .from("bookings")
      .select("message")
      .eq("id", data.id)
      .eq("duration", "Custom Content")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!booking) throw new Error("Custom-Anfrage nicht gefunden.");

    const message = setCustomPartnerInMessage(booking.message, {
      isDuo: data.session_type === "duo",
      partner: data.session_type === "duo" ? data.partner : null,
    });
    const { error: saveError } = await context.supabase.from("bookings").update({ message }).eq("id", data.id);
    if (saveError) throw new Error(saveError.message);
    return { ok: true };
  });
