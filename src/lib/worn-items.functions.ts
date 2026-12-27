import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { WORN_ITEM_OPTIONS, roundTo5, wornItemsOfferMessage } from "./worn-items";

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const itemKeys = WORN_ITEM_OPTIONS.map((o) => o.key) as [string, ...string[]];

const requestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.union([z.string().trim().email("E-Mail ungültig").max(200), z.literal("")]).optional().nullable(),
  whatsapp: z.union([z.string().trim().regex(/^[+0-9][0-9 ()/.-]{5,39}$/, "WhatsApp-Nummer ungültig"), z.literal("")]).optional().nullable(),
  items: z.array(z.enum(itemKeys)).max(10).default([]),
  color: z.string().trim().max(100).optional().nullable(),
  material: z.string().trim().max(100).optional().nullable(),
  wishes: z.string().trim().min(5, "Bitte schreib kurz deine Wünsche.").max(2000),
  adult: z.literal(true),
  // Honeypot gegen Spam-Bots: muss leer bleiben.
  website: z.string().max(0).optional().nullable(),
  lang: z.enum(["de", "en"]).optional(),
});

/** Öffentliches Anfrageformular auf /getragene-waesche. */
export const submitWornItemsRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("worn-items", 5, 60); }
    if (data.website) return { ok: true };
    const email = data.email?.trim() || null;
    const whatsapp = data.whatsapp?.trim() || null;
    if (!email && !whatsapp) throw new Error("Bitte gib deine E-Mail oder deine WhatsApp-Nummer an.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { loadWornItemsRequests, saveWornItemsRequests } = await import("./worn-items.server");
    const entries = await loadWornItemsRequests(db);
    if (entries.filter((e) => e.status === "open").length >= 300) throw new Error("Gerade sind zu viele Anfragen offen. Bitte schreib mir direkt.");
    const entry = {
      id: crypto.randomUUID(),
      name: data.name.trim(),
      email,
      whatsapp,
      items: data.items,
      color: data.color?.trim() || null,
      material: data.material?.trim() || null,
      wishes: data.wishes.trim(),
      status: "open" as const,
      created_at: new Date().toISOString(),
      offerPrice: null,
      offerText: null,
      offeredAt: null,
      offeredVia: null,
      paidAt: null,
      paidAmount: null,
    };
    await saveWornItemsRequests(db, [...entries, entry]);

    try {
      const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
      await enqueueTransactionalEmail({
        templateName: "worn-items-request",
        recipientEmail: "info@herzblutmadl.com",
        templateData: { name: entry.name, email: entry.email, whatsapp: entry.whatsapp, items: entry.items.join(", "), color: entry.color, material: entry.material, wishes: entry.wishes },
        idempotencyKey: `worn-items-request:${entry.id}`,
        metadata: { automation: "worn-items-request" },
      });
    } catch (mailError) {
      console.error("Wäsche-Anfrage: E-Mail fehlgeschlagen", mailError);
    }
    try {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({
        title: "Neue Anfrage: Getragene Wäsche",
        body: `${entry.name}${entry.items.length ? " · " + entry.items.join(", ") : ""}`,
        url: "/admin/waesche",
        tag: `worn-items-request:${entry.id}`,
      });
    } catch (pushError) {
      console.error("Wäsche-Anfrage: Push fehlgeschlagen", pushError);
    }
    { const { startRequestChat } = await import("./request-chat.server"); await startRequestChat(db, { lang: data.lang, name: entry.name, email, topic: "Getragene Wäsche", details: entry.items.join(", "), adminPath: "/admin/waesche" }); }
    return { ok: true };
  });

export const listWornItemsRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadWornItemsRequests } = await import("./worn-items.server");
    const entries = await loadWornItemsRequests(db);
    return [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

/** Preisvorschlag speichern (und auf Wunsch per E-Mail an den Kunden schicken). */
export const sendWornItemsOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      price: z.number().min(5).max(100000),
      text: z.string().trim().min(1, "Bitte schreib, was machbar ist.").max(3000),
      via: z.enum(["whatsapp", "email"]),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { loadWornItemsRequests, saveWornItemsRequests } = await import("./worn-items.server");
    const entries = await loadWornItemsRequests(db);
    const entry = entries.find((e) => e.id === data.id);
    if (!entry) throw new Error("Anfrage nicht gefunden.");
    const price = roundTo5(data.price);
    if (data.via === "email") {
      if (!entry.email) throw new Error("Für diese Anfrage gibt es keine E-Mail-Adresse.");
      const { customerLanguage } = await import("./customer-language.server");
      const lang = (await customerLanguage(db, entry.email)) ?? "de";
      const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
      const res = await enqueueTransactionalEmail({
        templateName: "worn-items-offer",
        recipientEmail: entry.email,
        templateData: { name: entry.name, price, text: data.text, message: wornItemsOfferMessage(entry.name, price, data.text, lang) },
        idempotencyKey: `worn-items-offer:${entry.id}:${Date.now()}`,
        metadata: { automation: "worn-items-offer" },
      });
      if (!res.success) throw new Error(res.reason === "email_suppressed" ? "Diese E-Mail-Adresse hat sich abgemeldet – bitte per WhatsApp antworten." : "Die E-Mail konnte nicht verschickt werden.");
    }
    await saveWornItemsRequests(db, entries.map((e) => e.id !== data.id ? e : {
      ...e,
      status: e.status === "paid" ? e.status : "offered" as const,
      offerPrice: price,
      offerText: data.text,
      offeredAt: new Date().toISOString(),
      offeredVia: data.via,
    }));
    return { ok: true, price };
  });

/** Status ändern: bezahlt (Kassenbuch-Eintrag macht der Admin-Dialog vorher), abgesagt, wieder offen oder löschen. */
export const setWornItemsStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["open", "offered", "paid", "declined", "delete"]),
      paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
      paidAmount: z.number().min(0).max(100000).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { loadWornItemsRequests, saveWornItemsRequests } = await import("./worn-items.server");
    const entries = await loadWornItemsRequests(db);
    const next = data.status === "delete"
      ? entries.filter((e) => e.id !== data.id)
      : entries.map((e) => e.id !== data.id ? e : {
          ...e,
          status: data.status as "open" | "offered" | "paid" | "declined",
          paidAt: data.status === "paid" ? data.paidAt ?? null : null,
          paidAmount: data.status === "paid" ? data.paidAmount ?? e.offerPrice : null,
        });
    await saveWornItemsRequests(db, next);
    return { ok: true };
  });
