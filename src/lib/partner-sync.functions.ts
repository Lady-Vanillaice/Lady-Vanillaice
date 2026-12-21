import { createServerFn } from "@tanstack/react-start";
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
    const { imported, state } = await syncPartnerCalendar(db);
    return { imported, lastOk: state.lastOk, lastError: state.lastError };
  });
