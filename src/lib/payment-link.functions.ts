import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Admin: Zahlungslink einer Buchung zum Kopieren. */
export const getPaymentLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), amount: z.number().positive().max(1_000_000).nullable() }).parse(input))
  .handler(async ({ data, context }) => {
    const role = await (context.supabase as any)
      .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (role.error || !role.data) throw new Error("Forbidden");
    const { createPaymentLink } = await import("./payment-link.server");
    return { url: await createPaymentLink(data.id, data.amount) };
  });
