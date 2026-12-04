import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadPrepClients } from "./preparation";

/** Bestätigte Buchungen mit gebuchter Vorbereitung (nur Admin). */
export const listPreparationClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await (context as any).supabase
      .from("user_roles").select("role").eq("user_id", (context as any).userId).eq("role", "admin").maybeSingle();
    if (role.error || !role.data) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return loadPrepClients(supabaseAdmin);
  });
