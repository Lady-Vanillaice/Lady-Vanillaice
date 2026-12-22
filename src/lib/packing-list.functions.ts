import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { GENERAL_PACKING_ID } from "./packing-list";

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

/** Nur Admin: Packliste für alle kommenden Termine. */
export const listPackingList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadPackingList } = await import("./packing-list.server");
    return loadPackingList(supabaseAdmin as any);
  });

const texts = z.array(z.string().trim().min(1).max(300)).max(200);

/** Nur Admin: Haken und eigene Zusätze speichern (mehrere Termine und Tage auf einmal). */
export const savePackingEntries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      changes: z.array(
        z.object({
          id: z.union([z.string().uuid(), z.literal(GENERAL_PACKING_ID), z.string().regex(/^tag-\d{4}-\d{2}-\d{2}$/)]),
          state: z.object({ packed: texts, hidden: texts, extra: texts }),
        }),
      ).min(1).max(200),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { savePackingState } = await import("./packing-list.server");
    await Promise.all(data.changes.map(({ id, state }) => savePackingState(supabaseAdmin as any, id, state)));
    return { ok: true };
  });
