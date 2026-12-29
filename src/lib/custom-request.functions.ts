import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { chosenPartner, customOwnAmount, customPaymentMessage } from "./custom-payment-text";
import { quoteFromMessage } from "./custom-prices";
import { PAY_LINK_PATH, PAYPAL_ADDRESS } from "./payment-link";

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function loadCustom(db: any, id: string) {
  const { data, error } = await db
    .from("bookings")
    .select("id, guest_email, message, admin_note, status, anzahlung, anzahlung_method, anzahlung_paid, anzahlung_paid_at, completed_at")
    .eq("id", id).eq("duration", "Custom Content").maybeSingle();
  if (error) throw new Error("Die Custom-Anfrage konnte nicht geladen werden.");
  if (!data) throw new Error("Custom-Anfrage nicht gefunden.");
  return data;
}

const byId = z.object({ id: z.string().uuid() });

/** Admin: Preis, Chat und Zahlungsstand einer Custom-Anfrage. */
export const getCustomRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => byId.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const booking = await loadCustom(db, data.id);
    const { appointmentStore, readStoredJson } = await import("./appointment-page.server");
    const { chatBucket, readChat } = await import("./chat.server");
    const { customerLanguage } = await import("./customer-language.server");
    const { readPartnerPayments } = await import("./custom-request.server");

    const store = await appointmentStore(db, false);
    const page = store ? await readStoredJson<{ chatId: string | null }>(store, `booking/${booking.id}.json`) : null;
    const chats = page?.chatId ? await chatBucket(db) : null;
    const chat = chats && page?.chatId ? await readChat(chats, page.chatId) : null;

    const quote = quoteFromMessage(booking.message);
    const partner = quote?.isDuo ? chosenPartner(booking.message) : null;
    const partnerPayment = partner ? (await readPartnerPayments(db))[partner] ?? null : null;
    const lang = (await customerLanguage(db, booking.guest_email)) ?? "de";
    const { paymentLinkFor } = await import("./payment-link.server");
    const payUrl = await paymentLinkFor(booking.id, customOwnAmount(booking.message));
    return {
      quote,
      partner,
      partnerPayment,
      text: customPaymentMessage({ message: booking.message, lang, partnerPayment, payUrl }),
      chatId: chat?.id ?? null,
      unread: (chat?.messages ?? []).filter((m) => m.from === "visitor" && (!chat?.adminSeenAt || m.at > chat.adminSeenAt)).length,
      paymentSent: (chat?.messages ?? []).some((m) => m.from === "admin" && (m.text.includes(PAYPAL_ADDRESS) || m.text.includes(PAY_LINK_PATH))),
      paid: booking.anzahlung_paid
        ? { amount: Number(booking.anzahlung ?? 0), method: booking.anzahlung_method as string | null, date: (booking.anzahlung_paid_at as string | null)?.slice(0, 10) ?? null }
        : null,
      closed: Boolean(booking.completed_at) || ["declined", "cancelled"].includes(booking.status),
    };
  });

/** Admin: PayPal oder Bankdaten einer Kollegin hinterlegen (leer = löschen). */
export const saveCustomPartnerPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partner: z.string().trim().min(1).max(120), payment: z.string().trim().max(300) }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { savePartnerPayment } = await import("./custom-request.server");
    await savePartnerPayment(db, data.partner, data.payment);
    return { ok: true };
  });

/**
 * Admin: Vorauszahlung ist da. Der Betrag steht danach im Kassenbuch, bei Duo nur der eigene Anteil.
 * Die Notiz-Zeile „Custom-Content-Zahlung“ kennzeichnet die Buchung dort als Custom.
 */
export const markCustomPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    byId.extend({
      amount: z.number().positive("Bitte einen gültigen Betrag eintragen.").max(1_000_000),
      method: z.string().trim().min(1).max(100),
      paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte das Datum eintragen."),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const booking = await loadCustom(db, data.id);
    if (booking.anzahlung_paid) throw new Error("Diese Zahlung ist schon eingetragen.");
    const quote = quoteFromMessage(booking.message);
    const amount = data.amount.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
    const note = [
      booking.admin_note?.trim() || null,
      quote?.images ? `Anzahl Bilder: ${quote.images}` : null,
      quote?.minutes ? `Videolänge: ${quote.minutes} Minuten` : null,
      `Custom-Content-Zahlung: ${amount} · ${data.method} · ${data.paid_at}`,
      quote?.isDuo ? "Duo: Nur mein Anteil, die Kollegin wird direkt bezahlt." : null,
    ].filter(Boolean).join("\n");
    const { error } = await db.from("bookings").update({
      status: "confirmed", anzahlung: data.amount, bar: 0, anzahlung_method: data.method,
      anzahlung_paid: true, anzahlung_paid_at: `${data.paid_at}T12:00:00.000Z`, admin_note: note,
    }).eq("id", data.id);
    if (error) throw new Error("Die Zahlung konnte nicht gespeichert werden.");
    return { ok: true };
  });

/** Admin: Content ist fertig und verschickt. */
export const markCustomDone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => byId.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    await loadCustom(db, data.id);
    const { error } = await db.from("bookings").update({ completed_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Das konnte nicht gespeichert werden.");
    return { ok: true };
  });
