import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PREP_MIN_DAYS,
  PREP_PRICES_SLUG,
  berlinDateKey,
  daysBetween,
  loadPrepClients,
  parsePrepPrices,
  prepMessagesLabel,
  prepPackage,
  prepPrice,
  type PrepPaket,
} from "./preparation";

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Laufende Vorbereitungen: bestätigte Buchungen + bezahlte spätere Anfragen (nur Admin). */
export const listPreparationClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadPrepRequests, paidRequestsAsClients } = await import("./preparation-requests.server");
    const [fromBookings, requests] = await Promise.all([loadPrepClients(db), loadPrepRequests(db)]);
    return [...fromBookings, ...paidRequestsAsClients(requests)].sort((a, b) => a.sessionKey.localeCompare(b.sessionKey));
  });

/* ---------- Spätere Anfrage über die Seite /vorbereitung ---------- */

const requestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(40).regex(/^[+0-9][0-9 ()/.-]{5,}$/, "WhatsApp-Nummer ungültig"),
  email: z.union([z.string().trim().email().max(200), z.literal("")]).optional().nullable(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paket: z.enum(["Basis", "Plus", "Intensiv"]),
  message: z.string().trim().max(500).optional().nullable(),
  // Honeypot gegen Spam-Bots: muss leer bleiben.
  website: z.string().max(0).optional().nullable(),
  lang: z.enum(["de", "en"]).optional(),
});

export const submitPreparationRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("preparation", 5, 60); }
    if (data.website) return { ok: true, preis: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const today = berlinDateKey(new Date());
    const days = daysBetween(today, data.sessionDate);
    if (days < PREP_MIN_DAYS) throw new Error(`Die Vorbereitung ist ab ${PREP_MIN_DAYS} Tagen vor der Session buchbar.`);
    if (days > 366) throw new Error("Bitte ein Datum innerhalb des nächsten Jahres eingeben.");
    const { data: priceRow } = await db.from("site_content").select("body").eq("slug", PREP_PRICES_SLUG).maybeSingle();
    const paket = data.paket as PrepPaket;
    const preis = prepPrice(parsePrepPrices(priceRow?.body)[paket], days);

    const { loadPrepRequests, savePrepRequests } = await import("./preparation-requests.server");
    const entries = await loadPrepRequests(db);
    if (entries.filter((e) => e.status === "open").length >= 300) throw new Error("Gerade sind zu viele Anfragen offen. Bitte schreib mir direkt.");
    const entry = {
      id: crypto.randomUUID(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: data.email?.trim() || null,
      sessionDate: data.sessionDate,
      paket,
      preis,
      message: data.message?.trim() || null,
      status: "open" as const,
      created_at: new Date().toISOString(),
      paidAt: null,
    };
    await savePrepRequests(db, [...entries, entry]);

    const [y, m, d] = data.sessionDate.split("-");
    const paketLabel = `${paket} (${prepMessagesLabel(prepPackage(paket).perWeek)})`;
    try {
      const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
      await enqueueTransactionalEmail({
        templateName: "preparation-request",
        recipientEmail: "info@herzblutmadl.com",
        templateData: { name: entry.name, phone: entry.phone, email: entry.email, sessionLabel: `${d}.${m}.${y}`, paket: paketLabel, preis, days, message: entry.message },
        idempotencyKey: `preparation-request:${entry.id}`,
        metadata: { automation: "preparation-request" },
      });
    } catch (mailError) {
      console.error("Vorbereitung-Anfrage: E-Mail fehlgeschlagen", mailError);
    }
    try {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({
        title: "Neue Vorbereitungs-Anfrage",
        body: `${entry.name} · ${paket} · ${preis} € · Session am ${d}.${m}.${y}`,
        url: "/admin/vorbereitung",
        tag: `preparation-request:${entry.id}`,
      });
    } catch (pushError) {
      console.error("Vorbereitung-Anfrage: Push fehlgeschlagen", pushError);
    }
    { const { startRequestChat } = await import("./request-chat.server"); await startRequestChat(db, { lang: data.lang, name: entry.name, email: entry.email, topic: "Vorbereitung", details: `${paketLabel} · Session am ${d}.${m}.${y}`, adminPath: "/admin/vorbereitung" }); }
    return { ok: true, preis };
  });

export const listPreparationRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadPrepRequests } = await import("./preparation-requests.server");
    const entries = await loadPrepRequests(db);
    return [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

/** Zahlung eingegangen → Vorbereitung startet am Zahlungstag. Kassenbuch-Eintrag macht der Admin-Dialog vorher. */
export const setPreparationRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["open", "paid", "declined", "delete"]),
      paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
      preis: z.number().min(0).max(100000).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { loadPrepRequests, savePrepRequests } = await import("./preparation-requests.server");
    const entries = await loadPrepRequests(db);
    const next = data.status === "delete"
      ? entries.filter((e) => e.id !== data.id)
      : entries.map((e) => e.id !== data.id ? e : {
          ...e,
          status: data.status as "open" | "paid" | "declined",
          paidAt: data.status === "paid" ? data.paidAt ?? berlinDateKey(new Date()) : null,
          preis: data.preis ?? e.preis,
        });
    await savePrepRequests(db, next);
    return { ok: true };
  });
