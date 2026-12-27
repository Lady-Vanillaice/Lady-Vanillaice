import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const customer = z.object({ bookingId: z.string().uuid().optional(), email: z.string().trim().max(320).optional() });

async function resolve(context: any, data: z.infer<typeof customer>) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  if (!data.bookingId) return { db, email: data.email ?? "" };
  const { data: booking, error } = await db.from("bookings").select("guest_email").eq("id", data.bookingId).maybeSingle();
  if (error || !booking) throw new Error("Buchung nicht gefunden.");
  return { db, email: String(booking.guest_email ?? "") };
}

export const getCustomerLanguage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => customer.parse(input))
  .handler(async ({ data, context }) => {
    const { db, email } = await resolve(context, data);
    const { customerLanguage } = await import("./customer-language.server");
    return { lang: (await customerLanguage(db, email)) ?? ("de" as const) };
  });

export const setCustomerLanguage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => customer.extend({ lang: z.enum(["de", "en"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { db, email } = await resolve(context, data);
    if (!email) throw new Error("Bei diesem Kunden fehlt die Kennung.");
    const { saveCustomerLanguage } = await import("./customer-language.server");
    await saveCustomerLanguage(db, email, data.lang);
    return { lang: data.lang };
  });
