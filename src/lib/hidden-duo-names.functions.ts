import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadHiddenDuoNames } from "./hidden-duo-names.server";

// Versteckte Duo-Namen: Name der Kollegin ist nur im Admin sichtbar
// (nicht im öffentlichen Kalender) und kann beim Kalenderbild optional
// mit aufs Bild. Gespeichert im privaten Speicher, nicht in der Datenbank.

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

/** Nur Admin: alle versteckten Duo-Namen, Tag (yyyy-MM-dd) → Name. */
export const listHiddenDuoNames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.supabase, context.userId);
    return loadHiddenDuoNames();
  });
