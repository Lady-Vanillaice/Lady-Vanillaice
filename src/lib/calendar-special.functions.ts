import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SPECIALS_SLUG = "calendar-specials";

export type CalendarSpecial = {
  date: string;
  title: string;
  description: string;
  outfit?: string | null;
  /** Bedingung: Mindestdauer der Session in Stunden (optional) */
  minHours?: number | null;
  /** Wie viele Buchungen es für dieses Special gibt (optional, leer = unbegrenzt) */
  maxCount?: number | null;
};

/** Special mit berechnetem Buchungsstand (nur beim Lesen, wird nicht gespeichert). */
export type CalendarSpecialWithStatus = CalendarSpecial & {
  /** Gebuchte, nicht stornierte Termine an diesem Tag, die das Special erfüllen */
  bookedCount: number;
  /** true, wenn maxCount erreicht ist */
  soldOut: boolean;
};

/** Kleinste Form eines öffentlichen Kalendertags aus listUpcomingSlots. */
type SpecialDaySlot = {
  is_vacation?: boolean | null;
  is_fully_booked?: boolean | null;
  longest_free_minutes?: number | null;
} | null | undefined;

/**
 * Warum ein Special im öffentlichen Kalender versteckt wird:
 * - "soldOut": eingetragene Anzahl ist ausgebucht
 * - "noTime": an dem Tag gibt es (nicht mehr) genug freie Zeit
 * null = Special wird angezeigt.
 */
export function specialHiddenReason(
  special: Pick<CalendarSpecialWithStatus, "minHours" | "soldOut">,
  daySlot: SpecialDaySlot,
): "soldOut" | "noTime" | null {
  if (special.soldOut) return "soldOut";
  if (!daySlot || daySlot.is_vacation || daySlot.is_fully_booked) return "noTime";
  const minHours = special.minHours;
  if (
    minHours != null &&
    Number.isFinite(minHours) &&
    minHours > 0 &&
    typeof daySlot.longest_free_minutes === "number" &&
    daySlot.longest_free_minutes < minHours * 60
  ) {
    return "noTime";
  }
  return null;
}

/** Liest „3“ ein. Gibt null bei leerem Feld zurück, NaN bei ungültiger Eingabe. */
export function parseSpecialMaxCount(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  const value = Number(trimmed);
  return value >= 1 ? value : Number.NaN;
}

/** Text der Bedingung, z. B. „Mindestens 2 Stunden Session“. Leer, wenn keine Bedingung gesetzt ist. */
export function formatSpecialCondition(minHours: number | null | undefined, lang: "de" | "en") {
  if (minHours == null || !Number.isFinite(minHours) || minHours <= 0) return "";
  const amount = minHours.toLocaleString(lang === "de" ? "de-DE" : "en-US", { maximumFractionDigits: 2 });
  if (lang === "de") return `Mindestens ${amount} ${minHours === 1 ? "Stunde" : "Stunden"} Session`;
  return `Minimum ${amount} ${minHours === 1 ? "hour" : "hours"} session`;
}

/** Liest „2“, „1,5“ oder „1.5“ ein. Gibt null bei leerem Feld zurück, NaN bei ungültiger Eingabe. */
export function parseSpecialMinHours(input: string): number | null {
  const trimmed = input.trim().replace(",", ".");
  if (!trimmed) return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

const specialSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(1200),
  outfit: z.string().trim().max(200).optional().nullable(),
  minHours: z.number().min(0.5).max(24).optional().nullable(),
  maxCount: z.number().int().min(1).max(99).optional().nullable(),
});

function normalizeSpecials(value: unknown): CalendarSpecial[] {
  const parsed = z.array(specialSchema).safeParse(value);
  if (!parsed.success) return [];
  return [...parsed.data].sort((a, b) => a.date.localeCompare(b.date));
}

async function loadSpecials(): Promise<CalendarSpecial[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("site_content")
    .select("body")
    .eq("slug", SPECIALS_SLUG)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.body) return [];
  try {
    return normalizeSpecials(JSON.parse(data.body));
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

async function persistSpecials(specials: CalendarSpecial[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("site_content").upsert({
    slug: SPECIALS_SLUG,
    body: JSON.stringify(specials),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

function berlinDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

/**
 * Zählt pro Special die gebuchten, nicht stornierten Termine an diesem Tag.
 * Eine einzige Sammelabfrage für alle Specials (keine Einzelabfragen pro Tag).
 * Hat ein Special eine Mindestdauer, zählen nur Termine ab dieser Dauer.
 */
async function withBookingStatus(specials: CalendarSpecial[]): Promise<CalendarSpecialWithStatus[]> {
  const limited = specials.filter((s) => s.maxCount != null);
  const counts = new Map<string, number>();
  if (limited.length > 0) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const dates = limited.map((s) => s.date).sort();
      const from = new Date(`${dates[0]}T00:00:00.000Z`);
      from.setUTCDate(from.getUTCDate() - 1);
      const to = new Date(`${dates[dates.length - 1]}T00:00:00.000Z`);
      to.setUTCDate(to.getUTCDate() + 2);
      const { data, error } = await supabaseAdmin
        .from("bookings")
        .select("requested_start, duration_minutes, status, updated_at")
        .in("status", ["pending", "confirmed", "rescheduling", "waiting_deposit"])
        .gte("requested_start", from.toISOString())
        .lt("requested_start", to.toISOString());
      if (error) throw new Error(error.message);
      const byDate = new Map(limited.map((s) => [s.date, s]));
      const nowMs = Date.now();
      for (const b of data ?? []) {
        if (!b.requested_start) continue;
        // „Wartet auf Anzahlung“ zählt nur, solange die Reservierung noch gilt (24 h).
        if (b.status === "waiting_deposit" && b.updated_at && new Date(b.updated_at).getTime() + 24 * 60 * 60_000 <= nowMs) continue;
        const key = berlinDayKey(b.requested_start);
        const special = byDate.get(key);
        if (!special) continue;
        if (special.minHours != null && special.minHours > 0) {
          if (!b.duration_minutes || b.duration_minutes < special.minHours * 60) continue;
        }
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    } catch (countError) {
      console.error("Special-Buchungen zählen fehlgeschlagen", countError);
    }
  }
  return specials.map((s) => {
    const bookedCount = counts.get(s.date) ?? 0;
    return { ...s, bookedCount, soldOut: s.maxCount != null && bookedCount >= s.maxCount };
  });
}

export const listCalendarSpecials = createServerFn({ method: "GET" }).handler(async () => {
  return withBookingStatus(await loadSpecials());
});

export const saveCalendarSpecial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => specialSchema.parse(input))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const current = await loadSpecials();
    const next = current.filter((entry) => entry.date !== data.date);
    next.push(data);
    next.sort((a, b) => a.date.localeCompare(b.date));
    await persistSpecials(next);
    return { ok: true };
  });

export const deleteCalendarSpecial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const current = await loadSpecials();
    await persistSpecials(current.filter((entry) => entry.date !== data.date));
    return { ok: true };
  });
