import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROGRAMS, programPackage } from "./program-requests";

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const requestSchema = z.object({
  kind: z.enum(["keyholding", "langzeit"]),
  name: z.string().trim().min(2).max(100),
  email: z.union([z.string().trim().email("E-Mail ungültig").max(200), z.literal("")]).optional().nullable(),
  whatsapp: z.union([z.string().trim().regex(/^[+0-9][0-9 ()/.-]{5,39}$/, "WhatsApp-Nummer ungültig"), z.literal("")]).optional().nullable(),
  paket: z.string().trim().max(40).optional().nullable(),
  message: z.string().trim().min(5, "Bitte schreib kurz etwas über dich.").max(2000),
  adult: z.literal(true),
  // Honeypot gegen Spam-Bots: muss leer bleiben.
  website: z.string().max(200).optional().nullable(),
  lang: z.enum(["de", "en"]).optional(),
});

/** Öffentliches Anfrageformular auf /keyholding und /langzeiterziehung. */
export const submitProgramRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("program-request", 5, 60); }
    if (data.website) return { ok: true };
    const email = data.email?.trim() || null;
    const whatsapp = data.whatsapp?.trim() || null;
    if (!email && !whatsapp) throw new Error("Bitte gib deine E-Mail oder deine WhatsApp-Nummer an.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { loadProgramRequests, saveProgramRequests } = await import("./program-requests.server");
    const entries = await loadProgramRequests(db);
    if (entries.filter((e) => e.status === "open").length >= 300) throw new Error("Gerade sind zu viele Anfragen offen. Bitte schreib mir direkt.");
    const program = PROGRAMS[data.kind];
    const entry = {
      id: crypto.randomUUID(),
      kind: data.kind,
      name: data.name,
      email,
      whatsapp,
      paket: programPackage(data.kind, data.paket)?.name ?? null,
      message: data.message,
      status: "open" as const,
      created_at: new Date().toISOString(),
      answeredAt: null,
      paidAt: null,
      paidAmount: null,
    };
    await saveProgramRequests(db, [...entries, entry]);

    try {
      const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
      await enqueueTransactionalEmail({
        templateName: "program-request",
        recipientEmail: "info@herzblutmadl.com",
        templateData: { program: program.title, path: program.adminPath, name: entry.name, email, whatsapp, paket: entry.paket, message: entry.message },
        idempotencyKey: `program-request:${entry.id}`,
        metadata: { automation: "program-request" },
      });
    } catch (mailError) {
      console.error(`${program.title}-Anfrage: E-Mail fehlgeschlagen`, mailError);
    }
    try {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({
        title: `Neue Anfrage: ${program.title}`,
        body: [entry.name, entry.paket].filter(Boolean).join(" · "),
        url: program.adminPath,
        tag: `program-request:${entry.id}`,
      });
    } catch (pushError) {
      console.error(`${program.title}-Anfrage: Push fehlgeschlagen`, pushError);
    }
    { const { startRequestChat } = await import("./request-chat.server"); await startRequestChat(db, { lang: data.lang, name: entry.name, email, topic: program.title, details: entry.paket, adminPath: program.adminPath }); }
    return { ok: true };
  });

export const listProgramRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadProgramRequests } = await import("./program-requests.server");
    const entries = await loadProgramRequests(db);
    return [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

/** Status ändern: beantwortet, bezahlt (Kassenbuch-Eintrag macht das Formular vorher), abgesagt, wieder offen oder löschen. */
export const setProgramRequestStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["open", "answered", "paid", "declined", "delete"]),
      paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
      /** Tatsächlich bezahltes Paket (kann vom Wunsch abweichen) */
      paidPaket: z.string().trim().max(40).optional().nullable(),
      paidAmount: z.number().min(0).max(100000).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { loadProgramRequests, saveProgramRequests } = await import("./program-requests.server");
    const entries = await loadProgramRequests(db);
    if (!entries.some((e) => e.id === data.id)) throw new Error("Anfrage nicht gefunden.");
    const { status } = data;
    const next = status === "delete"
      ? entries.filter((e) => e.id !== data.id)
      : entries.map((e) => e.id !== data.id ? e : {
          ...e,
          status,
          answeredAt: status === "answered" ? new Date().toISOString() : status === "open" ? null : e.answeredAt,
          paket: status === "paid" ? data.paidPaket ?? null : e.paket,
          paidAt: status === "paid" ? data.paidAt ?? null : null,
          paidAmount: status === "paid" ? data.paidAmount ?? null : null,
        });
    await saveProgramRequests(db, next);
    return { ok: true };
  });
