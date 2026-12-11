import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Tage, die im Admin-Kalender per Knopf als „vorläufig“ markiert wurden.
 * Im öffentlichen Kalender steht an diesen Tagen ein Hinweis:
 * „Vorläufige Termine – noch nicht fix. Anfragen sind trotzdem erwünscht.“
 * Gespeichert als Liste von Tagen (yyyy-MM-dd) in site_content.
 */
const SLUG = "calendar-tentative-days";
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function loadTentativeDays(): Promise<string[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("site_content")
      .select("body")
      .eq("slug", SLUG)
      .maybeSingle();
    if (error || !data?.body) return [];
    const parsed = z.array(daySchema).safeParse(JSON.parse(data.body));
    return parsed.success ? [...new Set(parsed.data)].sort() : [];
  } catch {
    return [];
  }
}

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

/** Öffentlich: Liste der vorläufigen Tage. */
export const listTentativeDays = createServerFn({ method: "GET" }).handler(async () => {
  return loadTentativeDays();
});

export const setTentativeDay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ date: daySchema, tentative: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const days = new Set(await loadTentativeDays());
    if (data.tentative) days.add(data.date);
    else days.delete(data.date);
    // Alte Tage (älter als 7 Tage) automatisch aufräumen
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const next = [...days].filter((d) => d >= cutoff).sort();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("site_content").upsert({
      slug: SLUG,
      body: JSON.stringify(next),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
