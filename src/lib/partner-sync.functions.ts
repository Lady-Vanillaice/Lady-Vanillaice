import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function adminDb(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (error || !data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Stand des Abgleichs und Jolies persönlicher Kalender-Link. */
export const getPartnerSync = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadPartnerSyncState, partnerApiKey, partnerFeedToken } = await import("./partner-sync.server");
    const [state, token, apiKey] = await Promise.all([loadPartnerSyncState(db), partnerFeedToken(), partnerApiKey()]);
    return { lastOk: state.lastOk, lastError: state.lastError, apiKey, feedPath: `/api/public/calendar/${token}/partner.ics` };
  });

export const runPartnerSync = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { syncPartnerCalendar } = await import("./partner-sync.server");
    const { singles, state } = await syncPartnerCalendar(db);
    return { singles, lastOk: state.lastOk, lastError: state.lastError };
  });

/** Jolies eigene Termine an gemeinsamen Tagen, nur Uhrzeiten. */
export const listPartnerSingles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { loadPartnerSingles } = await import("./partner-singles.server");
    return loadPartnerSingles(db);
  });

/** Termin von Jolie bestätigen: Name, eigener Betrag und Anzahlung. */
export const confirmPartnerAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(120),
    gesamt: z.number().min(0).max(1_000_000),
    anzahlung: z.number().min(0).max(1_000_000),
    zahlungsart: z.string().trim().max(100).nullable(),
    erhalten_am: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }).refine((v) => v.anzahlung <= v.gesamt, "Die Anzahlung ist höher als der Betrag.").parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { confirmPartnerBooking } = await import("./partner-api.server");
    await confirmPartnerBooking(db, data);
    return { ok: true };
  });
