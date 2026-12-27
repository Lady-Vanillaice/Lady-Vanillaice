import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CONTACT_WAYS } from "./customer-contact";
import type { ContactKeys } from "./customer-contact.server";

const customer = z.object({
  bookingId: z.string().uuid().optional(),
  email: z.string().trim().max(320).optional(),
  phone: z.string().trim().max(200).optional(),
});

async function resolve(context: any, data: z.infer<typeof customer>): Promise<{ db: any; keys: ContactKeys }> {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  if (!data.bookingId) return { db, keys: { email: data.email, phone: data.phone } };
  const { data: booking, error } = await db.from("bookings").select("guest_email, guest_phone, message").eq("id", data.bookingId).maybeSingle();
  if (error || !booking) throw new Error("Buchung nicht gefunden.");
  return { db, keys: { email: booking.guest_email, phone: booking.guest_phone, message: booking.message } };
}

export const getContactWay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => customer.parse(input))
  .handler(async ({ data, context }) => {
    const { db, keys } = await resolve(context, data);
    const { customerContact } = await import("./customer-contact.server");
    return customerContact(db, keys);
  });

export const setContactWay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => customer.extend({ way: z.enum(CONTACT_WAYS) }).parse(input))
  .handler(async ({ data, context }) => {
    const { db, keys } = await resolve(context, data);
    const { saveContactWay } = await import("./customer-contact.server");
    await saveContactWay(db, keys, data.way);
    return { way: data.way };
  });
