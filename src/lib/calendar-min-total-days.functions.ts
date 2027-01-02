import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Tage, die nur stattfinden, wenn genug gebucht ist (Knopf „Erst ab 3 Std.“ im
 * Admin-Kalender). Kürzere Anfragen bleiben möglich, im öffentlichen Kalender
 * steht ein Hinweis. Sobald die bestätigten Termine des Tages zusammen
 * 3 Stunden ergeben, findet der Tag statt und der Hinweis verschwindet.
 * Gespeichert als Liste von Tagen (yyyy-MM-dd) in site_content.
 */
const SLUG = "calendar-min-total-days";
export const MIN_TOTAL_MINUTES = 180;
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** reached: Die bestätigten Termine reichen schon, der Tag findet statt. */
export type MinTotalDay = { date: string; reached: boolean };

/** Berliner Kalendertag; Termine nach Mitternacht (bis 5 Uhr) zählen zum Vortag. */
export function minTotalDayKey(iso: string) {
  const berlin = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
  const date = berlin.slice(0, 10);
  if (Number(berlin.slice(11, 13)) >= 5) return date;
  return new Date(new Date(`${date}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
}

export function buildMinTotalDays(
  days: string[],
  bookings: Array<{ requested_start: string | null; duration_minutes: number | null }>,
): MinTotalDay[] {
  const totals = new Map<string, number>();
  for (const b of bookings) {
    if (!b.requested_start || !b.duration_minutes) continue;
    const key = minTotalDayKey(b.requested_start);
    totals.set(key, (totals.get(key) ?? 0) + b.duration_minutes);
  }
  return days.map((date) => ({ date, reached: (totals.get(date) ?? 0) >= MIN_TOTAL_MINUTES }));
}

async function loadDays(): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("site_content")
    .select("body")
    .eq("slug", SLUG)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.body) return [];
  const parsed = z.array(daySchema).safeParse(JSON.parse(data.body));
  return parsed.success ? [...new Set(parsed.data)].sort() : [];
}

/** Öffentlich: markierte Tage und ob der Tag schon feststeht (keine Kundendaten). */
export const listMinTotalDays = createServerFn({ method: "GET" }).handler(async (): Promise<MinTotalDay[]> => {
  try {
    const days = await loadDays();
    if (!days.length) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("bookings")
      .select("requested_start, duration_minutes")
      .eq("status", "confirmed")
      .not("slot_id", "is", null)
      .gte("requested_start", new Date(new Date(`${days[0]}T00:00:00Z`).getTime() - 86_400_000).toISOString())
      .lt("requested_start", new Date(new Date(`${days[days.length - 1]}T00:00:00Z`).getTime() + 2 * 86_400_000).toISOString());
    if (error) throw new Error(error.message);
    return buildMinTotalDays(days, data ?? []);
  } catch (error) {
    console.error("listMinTotalDays failed", error);
    return [];
  }
});

export const setMinTotalDay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ date: daySchema, on: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: role, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) throw new Error(roleError.message);
    if (!role) throw new Error("Forbidden");
    const days = new Set(await loadDays());
    if (data.on) days.add(data.date);
    else days.delete(data.date);
    // Alte Tage (älter als 7 Tage) automatisch aufräumen
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("site_content").upsert({
      slug: SLUG,
      body: JSON.stringify([...days].filter((d) => d >= cutoff).sort()),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
