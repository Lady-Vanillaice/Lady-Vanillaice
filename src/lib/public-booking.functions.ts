import { createServerFn } from "@tanstack/react-start";
import { publicLocation } from "./slot-location";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getTimelineBounds } from "@/lib/calendar-timeline";

const STEP_MINUTES = 15;

function getBerlinOffsetMinutes(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
  return (asUtc - date.getTime()) / 60_000;
}

function berlinMidnightToUtc(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const wallMidnight = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const offsetMinutes = getBerlinOffsetMinutes(new Date(wallMidnight));
  return new Date(wallMidnight - offsetMinutes * 60_000);
}

function getBerlinCalendarDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function getBerlinCalendarDayBounds(value: string | Date) {
  const dateKey = getBerlinCalendarDayKey(value);
  const dayStart = berlinMidnightToUtc(dateKey);
  const nextWallDate = new Date(Date.UTC(
    Number(dateKey.slice(0, 4)),
    Number(dateKey.slice(5, 7)) - 1,
    Number(dateKey.slice(8, 10)) + 1,
  ));
  const nextKey = nextWallDate.toISOString().slice(0, 10);
  return { dayStart, dayEnd: berlinMidnightToUtc(nextKey) };
}

type BusyRange = { starts_at: string; ends_at: string };

async function repairKnownManualOvernightBooking() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const oldStart = "2026-07-30T18:00:00.000Z";
  const oldEnd = "2026-07-30T20:00:00.000Z";
  const correctedStart = "2026-07-30T21:00:00.000Z";
  const correctedEnd = "2026-07-30T23:00:00.000Z";

  const { data: matches, error: matchError } = await db
    .from("bookings")
    .select("id, slot_id")
    .eq("status", "confirmed")
    .eq("duration_minutes", 120)
    .like("guest_email", "manuell+%@intern.local")
    .like("message", "%Manuell durch Admin eingetragen.%")
    .gte("requested_start", oldStart)
    .lt("requested_start", "2026-07-30T18:01:00.000Z")
    .limit(1);

  if (matchError) throw matchError;
  const booking = matches?.[0];
  if (!booking?.slot_id) return false;

  const { data: slot, error: slotError } = await db
    .from("availability_slots")
    .select("id, location, buffer_minutes, is_duo, is_content_shoot, duo_partner")
    .eq("id", booking.slot_id)
    .single();
  if (slotError || !slot) throw slotError ?? new Error("Kalenderslot fehlt");

  const { data: neighbouring, error: neighbouringError } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "open")
    .eq("location", slot.location)
    .lte("starts_at", oldEnd)
    .gte("ends_at", oldStart)
    .order("starts_at", { ascending: true });
  if (neighbouringError) throw neighbouringError;

  const sameInstant = (a: string, b: string) =>
    new Date(a).getTime() === new Date(b).getTime();
  const left = neighbouring?.find((entry: any) => sameInstant(entry.ends_at, oldStart));
  const right = neighbouring?.find((entry: any) => sameInstant(entry.starts_at, oldEnd));
  const covering = neighbouring?.find(
    (entry: any) =>
      new Date(entry.starts_at).getTime() <= new Date(oldStart).getTime() &&
      new Date(entry.ends_at).getTime() >= new Date(oldEnd).getTime(),
  );

  if (left && right && left.id !== right.id) {
    const { error } = await db
      .from("availability_slots")
      .update({ ends_at: right.ends_at })
      .eq("id", left.id);
    if (error) throw error;
    const { error: deleteError } = await db
      .from("availability_slots")
      .delete()
      .eq("id", right.id);
    if (deleteError) throw deleteError;
  } else if (left) {
    const { error } = await db
      .from("availability_slots")
      .update({ ends_at: oldEnd })
      .eq("id", left.id);
    if (error) throw error;
  } else if (right) {
    const { error } = await db
      .from("availability_slots")
      .update({ starts_at: oldStart })
      .eq("id", right.id);
    if (error) throw error;
  } else if (!covering) {
    const { error } = await db.from("availability_slots").insert({
      starts_at: oldStart,
      ends_at: oldEnd,
      location: slot.location,
      status: "open",
      buffer_minutes: slot.buffer_minutes ?? 45,
      is_duo: slot.is_duo ?? false,
      is_content_shoot: slot.is_content_shoot ?? false,
      duo_partner: slot.duo_partner ?? null,
      is_hidden: false,
    });
    if (error) throw error;
  }

  const { error: moveSlotError } = await db
    .from("availability_slots")
    .update({ starts_at: correctedStart, ends_at: correctedEnd })
    .eq("id", slot.id);
  if (moveSlotError) throw moveSlotError;

  const { error: moveBookingError } = await db
    .from("bookings")
    .update({ requested_start: correctedStart, duration_minutes: 120 })
    .eq("id", booking.id);
  if (moveBookingError) throw moveBookingError;

  return true;
}

function isActiveBlockingBooking(booking: { status?: string | null; updated_at?: string | null; slot_id?: string | null }) {
  // „Anzahlung fehlt noch“ (wartet auf Anzahlung, noch ohne Kalender-Slot) blockiert nichts.
  if (booking.status === "waiting_deposit" && "slot_id" in booking && !booking.slot_id) return false;
  if (booking.status !== "waiting_deposit") return true;
  if (!booking.updated_at) return true;
  return new Date(booking.updated_at).getTime() + 24 * 60 * 60_000 > Date.now();
}

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

async function listBusyRanges(slotId: string): Promise<BusyRange[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("bookings")
    .select("requested_start, duration_minutes, status, updated_at")
    .eq("slot_id", slotId)
    .in("status", ["pending", "waiting_deposit", "confirmed"])
    .not("requested_start", "is", null)
    .not("duration_minutes", "is", null);

  if (error) throw new Error("Verfügbarkeiten konnten nicht geprüft werden.");

  return (data ?? []).flatMap((booking) => {
    if (!isActiveBlockingBooking(booking)) return [];
    if (!booking.requested_start || !booking.duration_minutes) return [];
    const startsAt = new Date(booking.requested_start).getTime();
    return [{
      starts_at: booking.requested_start,
      ends_at: new Date(startsAt + booking.duration_minutes * 60_000).toISOString(),
    }];
  });
}

const bookingInput = z.object({
  slot_id: z.string().uuid().optional(),
  guest_name: z.string().trim().min(1).max(120),
  guest_email: z.string().trim().email().max(255),
  guest_phone: z.string().trim().min(6).max(40).optional().nullable(),
  duration: z.string().trim().max(80).optional().nullable(),
  duration_minutes: z.number().int().min(15).max(1440).optional(),
  duration_label: z.string().trim().max(80).optional(),
  requested_start: z.string().datetime().optional(),
  message: z.string().trim().min(5).max(2000),
  age_confirmed: z.literal(true),
  marketing_consent: z.boolean().optional().default(false),
  preferred_language: z.enum(["de", "en"]).optional().default("de"),
});

const startTimesInput = z.object({
  slot_id: z.string().uuid(),
  duration_minutes: z.number().int().min(15).max(1440),
});

const proposeInput = z.object({
  slot_id: z.string().uuid(),
  duration_minutes: z.number().int().min(15).max(1440),
  earliest_start_iso: z.string().datetime(),
  latest_end_iso: z.string().datetime(),
});

/**
 * Returns every 15-minute start time inside the day window where:
 *   start + duration fits before window end (minus end-buffer),
 *   AND no overlap (including buffer) with existing pending/confirmed bookings.
 */
// Belegte (versteckte) Termin-Slots blockieren nur die Zeit ihrer aktiven Buchung.
// Wurde ein Termin nachträglich gekürzt oder verschoben, kann der Slot noch die
// alte, längere Zeit umfassen – dann zählt die tatsächliche Buchungszeit.
// Slots ohne aktive Buchung blockieren weiterhin ihren ganzen Zeitraum.
async function closedSlotBusyRanges(
  db: any,
  closedSlots: Array<{ id: string; starts_at: string; ends_at: string }>,
): Promise<Map<string, Array<{ s: number; e: number }>>> {
  const result = new Map<string, Array<{ s: number; e: number }>>();
  if (closedSlots.length === 0) return result;
  const { data: linked } = await db
    .from("bookings")
    .select("slot_id, requested_start, duration_minutes, status, updated_at")
    .in("slot_id", closedSlots.map((slot) => slot.id))
    .in("status", ["pending", "waiting_deposit", "confirmed"])
    .not("requested_start", "is", null)
    .not("duration_minutes", "is", null);
  for (const booking of (linked ?? []) as Array<{ slot_id: string | null; requested_start: string | null; duration_minutes: number | null; status: string | null; updated_at: string | null }>) {
    if (!booking.slot_id || !booking.requested_start || !booking.duration_minutes) continue;
    if (!isActiveBlockingBooking(booking)) continue;
    const start = new Date(booking.requested_start).getTime();
    const list = result.get(booking.slot_id) ?? [];
    list.push({ s: start, e: start + booking.duration_minutes * 60_000 });
    result.set(booking.slot_id, list);
  }
  for (const slot of closedSlots) {
    if (!result.has(slot.id)) {
      result.set(slot.id, [{ s: new Date(slot.starts_at).getTime(), e: new Date(slot.ends_at).getTime() }]);
    }
  }
  return result;
}

export const listAvailableStartTimes = createServerFn({ method: "POST" })
  .inputValidator((d) => startTimesInput.parse(d))
  .handler(async ({ data }) => {
    const supabase = publicClient();

    const { data: slot, error: slotErr } = await supabase
      .from("availability_slots")
      .select("id, starts_at, ends_at, buffer_minutes, status, is_duo, is_content_shoot, is_hidden")
      .eq("id", data.slot_id)
      .maybeSingle();

    if (slotErr || !slot || slot.status !== "open" || slot.is_hidden) return [];

    const winStart = new Date(slot.starts_at).getTime();
    const winEnd = new Date(slot.ends_at).getTime();
    const buffer = (slot.buffer_minutes ?? 30) * 60_000;
    const dur = data.duration_minutes * 60_000;

    const busy = await listBusyRanges(data.slot_id);

    const busyRanges: Array<{ s: number; e: number }> = busy.map((b) => ({
      s: new Date(b.starts_at).getTime() - buffer,
      e: new Date(b.ends_at).getTime() + buffer,
    }));

    const times: string[] = [];
    const stepMs = STEP_MINUTES * 60_000;
    const nowMs = Date.now();

    for (let t = winStart; t + dur <= winEnd; t += stepMs) {
      if (t < nowMs) continue;
      const reqEnd = t + dur;
      const conflict = busyRanges.some((b) => t < b.e && reqEnd > b.s);
      if (!conflict) times.push(new Date(t).toISOString());
    }
    return times;
  });

/**
 * Returns the day-window + anonymized busy ranges for the timeline view.
 * No customer PII — only start/end times of blocked periods so the UI
 * can render a "belegt / frei" bar for the day.
 */
export const getSlotAvailability = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ slot_id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const { data: slot } = await supabase
      .from("availability_slots")
      .select("id, starts_at, ends_at, buffer_minutes, status, is_hidden")
      .eq("id", data.slot_id)
      .maybeSingle();

    if (!slot) return null;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { dayStart, dayEnd } = getBerlinCalendarDayBounds(slot.starts_at);

    const { data: daySlots } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, buffer_minutes, status, is_hidden, is_duo, duo_partner")
      .in("status", ["open", "held", "booked"])
      .lt("starts_at", dayEnd.toISOString())
      .gt("ends_at", dayStart.toISOString())
      .order("starts_at", { ascending: true });

    // The timeline assigns every slot to its Berlin start date. A window that
    // ends after midnight remains on the day it was entered and is not repeated
    // on the following day.
    const calendarDayKey = getBerlinCalendarDayKey(slot.starts_at);
    const overlappingSlots = daySlots ?? [];
    const slotsForDay = overlappingSlots.filter(
      (entry) => getBerlinCalendarDayKey(entry.starts_at) === calendarDayKey,
    );
    const dayTimelineSlots = slotsForDay.length ? slotsForDay : [slot];
    // Every visible slot belongs to the released day window, even after that
    // slot becomes held/booked. Using only currently open slots would turn the
    // former slot boundaries into artificial grey gaps beside real bookings.
    const visibleDaySlots = dayTimelineSlots.filter((s) => !s.is_hidden);
    const timelineSlots = visibleDaySlots.length ? visibleDaySlots : dayTimelineSlots;
    // The timeline assigns each appointment to the Berlin day it starts on.
    // A booking that runs past midnight stays on its start day; it must not
    // paint the first minutes of the following day's timeline red.
    const timelineSlotIds = [...new Set(dayTimelineSlots.map((entry) => entry.id))];
    const { data: bookings } = await supabaseAdmin
      .from("bookings")
      .select("slot_id, requested_start, duration_minutes, status, updated_at, message, admin_note")
      // Assign overnight appointments to the calendar window they were booked
      // in, even when their actual start timestamp falls after midnight.
      .in("slot_id", timelineSlotIds)
      .in("status", ["waiting_deposit", "confirmed"])
      .not("requested_start", "is", null)
      .not("duration_minutes", "is", null);

    const activeBookings = (bookings ?? []).filter(
      (b) => isActiveBlockingBooking(b) && Boolean(b.requested_start) && Boolean(b.duration_minutes),
    );
    // Build the slot lookup before loading metadata for hidden manual slots.
    // The day-wide query also returns external appointments whose source slot
    // is hidden and therefore not part of slotsForDay.
    const slotById = new Map(slotsForDay.map((s) => [s.id, s]));
    const activeBookingSlotIds = [...new Set(
      activeBookings.flatMap((activeBooking) =>
        activeBooking.slot_id ? [activeBooking.slot_id] : [],
      ),
    )];

    if (activeBookingSlotIds.length) {
      const { data: activeBookingSlots, error: activeBookingSlotsError } = await supabaseAdmin
        .from("availability_slots")
        .select("id, is_duo, is_content_shoot, duo_partner, buffer_minutes")
        .in("id", activeBookingSlotIds);
      if (activeBookingSlotsError) throw activeBookingSlotsError;
      for (const activeSlot of activeBookingSlots ?? []) {
        slotById.set(activeSlot.id, activeSlot);
      }
    }

    const bufferBySlotId = new Map(
      slotsForDay.map((s) => [s.id, s.buffer_minutes ?? 30]),
    );
    for (const [slotId, activeSlot] of slotById) {
      if (!bufferBySlotId.has(slotId) && activeSlot.buffer_minutes != null) {
        bufferBySlotId.set(slotId, activeSlot.buffer_minutes);
      }
    }

    const { parsePlan: parseTimelinePlan, planPhaseTimes: timelinePhaseTimes, isFreePhase: isTimelineFreePhase } = await import("./session-plan");
    const { parseSessionType: parseTimelineSessionType } = await import("./session-type");
    const busyFromBookings = activeBookings.flatMap((b) => {
      if (!b.requested_start || !b.duration_minutes) return [];
      const s = new Date(b.requested_start).getTime();
      // Bei einem Ablauf zeigt die Zeitleiste nur die blockierenden Teile;
      // unbeaufsichtigte Liegezeit, „Kollegin übernimmt“ und Pausen bleiben frei.
      const timelinePlan = parseTimelinePlan((b as { admin_note?: string | null }).admin_note);
      const segments: Array<{ start: string; end: string; phaseDuo?: boolean }> = timelinePlan
        ? timelinePhaseTimes(b.requested_start, timelinePlan)
            .filter((p) => !isTimelineFreePhase(p))
            .map((p) => ({ start: new Date(p.s).toISOString(), end: new Date(p.e).toISOString(), phaseDuo: p.kind === "duo" }))
        : [{ start: b.requested_start, end: new Date(s + b.duration_minutes * 60_000).toISOString() }];
      // Single/Duo wie im Terminplan: zuerst die Session-Art der Buchung (Admin-Notiz),
      // dann die Auswahl des Gastes, zuletzt das Tages-Zeitfenster.
      const noteSessionType = parseTimelineSessionType((b as { admin_note?: string | null }).admin_note);
      return segments.map((segment) => ({
        start: segment.start,
        end: segment.end,
        kind:
          b.status === "confirmed"
            ? (() => {
                const bookingSlot = b.slot_id ? slotById.get(b.slot_id) : null;
                const isExplicitSingle = /^— Session-Art —\s*Single Session(?:\s|$)/i.test(b.message ?? "");
                const isSingleOnly = segment.phaseDuo
                  ? false
                  : noteSessionType
                  ? !noteSessionType.isDuo
                  : isExplicitSingle ||
                    Boolean(bookingSlot && !bookingSlot.is_duo && !bookingSlot.is_content_shoot);
                return isSingleOnly ? "single_only" as const : "booked" as const;
              })()
            : "reserved" as const,
        buffer_minutes: b.slot_id ? (bufferBySlotId.get(b.slot_id) ?? 30) : 30,
      }));
    });

    // Bereits abgelaufene, ungebuchte Zeitfenster (z. B. ein versehentlich
    // angelegtes 0:00–2:00-Fenster am frühen Morgen) dürfen die Zeitleiste
    // nicht mehr auf 0:00 Uhr aufziehen.
    const nowForBounds = Date.now();
    const relevantTimelineSlots = timelineSlots.filter(
      (s) => s.status !== "open" || new Date(s.ends_at).getTime() > nowForBounds,
    );
    const sortedOpen = [...(relevantTimelineSlots.length ? relevantTimelineSlots : timelineSlots)]
      .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    // Ein Zeitfenster, das an diesem Tag beginnt, darf über Mitternacht gehen
    // (höchstens 12 Stunden in den Folgetag).
    const overnightEnd = Math.min(
      dayEnd.getTime() + 12 * 60 * 60_000,
      Math.max(dayEnd.getTime(), ...sortedOpen.map((s) => new Date(s.ends_at).getTime())),
    );
    // The visible availability defines what can still be requested, but it must
    // not cap the timeline. Manually entered/confirmed bookings can sit outside
    // that window (including across midnight), so include every blocking range
    // when deriving the displayed bounds.
    // Only an explicit booking status may colour the public timeline:
    // confirmed = red, waiting_deposit ("Reservieren") = grey. Every other
    // minute inside the released day window remains gold.
    // Dazu kommen Zeitfenster, die im Admin per „Belegt“-Knopf markiert sind.
    const { loadManualBookedSlotIds } = await import("./slot-manual-booked.functions");
    const manualBookedIds = await loadManualBookedSlotIds();
    const blockingRanges = [
      ...busyFromBookings,
      ...slotsForDay
        .filter((s) => s.status === "open" && !s.is_hidden && manualBookedIds.has(s.id))
        .map((s) => ({ start: s.starts_at, end: s.ends_at, kind: "booked" as const, buffer_minutes: 0 })),
    ];
    // Termine, die an einem anderen Tag liegen (z. B. verschobene Buchungen,
    // die noch an einem Zeitfenster dieses Tages hängen), bestimmen die
    // Grenzen der Zeitleiste nicht – sonst beginnt sie fälschlich um 0:00 Uhr.
    const boundRanges = blockingRanges.filter((range) => {
      const rs = new Date(range.start).getTime();
      const re = new Date(range.end).getTime();
      return rs < overnightEnd && re > dayStart.getTime() && rs >= dayStart.getTime();
    });
    const starts = [
      ...sortedOpen.map((s) => new Date(s.starts_at).getTime()),
      ...boundRanges.map((range) => new Date(range.start).getTime()),
    ];
    const ends = [
      ...sortedOpen.map((s) => new Date(s.ends_at).getTime()),
      ...boundRanges.map((range) => new Date(range.end).getTime()),
    ];
    // Neighbouring slots and overnight bookings must not expand this day's
    // occupancy bar into yesterday or tomorrow.
    const { start: timelineStart, end: timelineEnd } = getTimelineBounds(
      dayStart.getTime(), dayEnd.getTime(), starts, ends, overnightEnd,
    );
    return {
      starts_at: new Date(timelineStart).toISOString(),
      ends_at: new Date(timelineEnd).toISOString(),
      buffer_minutes: slot.buffer_minutes ?? 30,
      status: slot.status,
      busy: blockingRanges,
    };
  });

/**
 * Customer enters earliest start + latest end (HH:mm) + duration.
 * The server proposes a concrete start time that fits the day window and
 * is automatically packed against existing bookings (right after the
 * previous one, or right before the next one) to minimize fragmentation.
 *
 * Returns a single proposed { start, end } ISO pair, or an error message.
 */
export const proposeBookingTime = createServerFn({ method: "POST" })
  .inputValidator((d) => proposeInput.parse(d))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("propose", 10, 60); }
    const supabase = publicClient();

    const { data: slot } = await supabase
      .from("availability_slots")
      .select("id, starts_at, ends_at, buffer_minutes, status, is_duo, is_content_shoot, is_hidden")
      .eq("id", data.slot_id)
      .maybeSingle();

    if (!slot || slot.status !== "open" || slot.is_hidden) {
      return { ok: false as const, reason: "Dieser Termin ist nicht mehr verfügbar." };
    }

    const buffer = (slot.buffer_minutes ?? 30) * 60_000;
    const dur = data.duration_minutes * 60_000;
    const stepMs = STEP_MINUTES * 60_000;

    const { dayStart, dayEnd } = getBerlinCalendarDayBounds(slot.starts_at);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: daySlots } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, buffer_minutes, status, is_duo, is_content_shoot, is_hidden")
      .in("status", ["open", "held", "booked"])
      .lt("starts_at", dayEnd.toISOString())
      .gt("ends_at", dayStart.toISOString())
      .order("starts_at", { ascending: true });

    const { loadManualBookedSlotIds } = await import("./slot-manual-booked.functions");
    const manualBookedIds = await loadManualBookedSlotIds();
    const openDaySlots = (daySlots ?? [slot]).filter(
      (s) => s.status === "open" && !s.is_hidden && !manualBookedIds.has(s.id),
    );
    if (openDaySlots.length === 0) {
      return { ok: false as const, reason: "Dieser Termin ist nicht mehr verfügbar." };
    }

    // Customer's window arrives as ISO datetimes already anchored to the slot day
    // in the customer's local timezone — so no server-side HH:mm parsing needed.
    const custEarliest = new Date(data.earliest_start_iso).getTime();
    const custLatest = new Date(data.latest_end_iso).getTime();

    if (!Number.isFinite(custEarliest) || !Number.isFinite(custLatest)) {
      return { ok: false as const, reason: "Bitte gib ein gültiges Zeitfenster an." };
    }

    if (custLatest - custEarliest < data.duration_minutes * 60_000) {
      return { ok: false as const, reason: "Dein Zeitfenster ist kürzer als die gewünschte Dauer." };
    }

    const nowMs = Date.now();
    const slotIds = (daySlots ?? [slot]).map((s) => s.id);
    const { data: dayBookings } = await supabaseAdmin
      .from("bookings")
      .select("requested_start, duration_minutes, status, updated_at")
      .in("slot_id", slotIds)
      .in("status", ["pending", "waiting_deposit", "confirmed"])
      .not("requested_start", "is", null)
      .not("duration_minutes", "is", null);

    const busy = (dayBookings ?? []).flatMap((b) => {
      if (!isActiveBlockingBooking(b)) return [];
      if (!b.requested_start || !b.duration_minutes) return [];
      const startsAt = new Date(b.requested_start).getTime();
      return [{
        starts_at: b.requested_start,
        ends_at: new Date(startsAt + b.duration_minutes * 60_000).toISOString(),
      }];
    });
    const busyRanges: Array<{ s: number; e: number }> = busy
      .map((b) => ({ s: new Date(b.starts_at).getTime(), e: new Date(b.ends_at).getTime() }))
      .sort((a, b) => a.s - b.s);
    const bookedDaySlots = (daySlots ?? []).filter((s) => s.status === "booked");
    const bookedRanges = await closedSlotBusyRanges(supabaseAdmin, bookedDaySlots);
    for (const closed of bookedDaySlots) {
      busyRanges.push(...(bookedRanges.get(closed.id) ?? []));
    }
    busyRanges.sort((a, b) => a.s - b.s);
    if (busyRanges.length) {
      const { loadFreeLiegezeitHoles } = await import("./session-plan.server");
      const { subtractHoles } = await import("./session-plan");
      const holes = await loadFreeLiegezeitHoles(busyRanges[0].s, busyRanges[busyRanges.length - 1].e);
      if (holes.length) busyRanges.splice(0, busyRanges.length, ...subtractHoles(busyRanges, holes, 0).sort((a, b) => a.s - b.s));
    }

    const fits = (t: number, searchStart: number, searchEnd: number) => {
      if (t < searchStart) return false;
      if (t + dur > searchEnd) return false;
      return !busyRanges.some((b) => t < b.e + buffer && t + dur > b.s - buffer);
    };

    // Strategy: prefer packing.
    // 1. Try right after each existing booking (b.e + buffer, rounded up to 15-min).
    // 2. Try right before each existing booking (b.s - buffer - dur, rounded down to 15-min).
    // 3. Fallback: earliest valid 15-min boundary inside the search window.
    const roundUp = (t: number) => {
      const r = t % stepMs;
      return r === 0 ? t : t + (stepMs - r);
    };
    const roundDown = (t: number) => t - (t % stepMs);

    const valid: number[] = [];
    for (const openSlot of openDaySlots) {
      const searchStart = roundUp(Math.max(custEarliest, new Date(openSlot.starts_at).getTime(), nowMs));
      const searchEnd = Math.min(custLatest, new Date(openSlot.ends_at).getTime());
      if (searchEnd - searchStart < dur) continue;

      const candidates: number[] = [];
      for (const b of busyRanges) {
        candidates.push(roundUp(b.e + buffer));
        candidates.push(roundDown(b.s - buffer - dur));
      }
      for (let t = searchStart; t + dur <= searchEnd; t += stepMs) {
        candidates.push(t);
        if (candidates.length > 400) break;
      }
      valid.push(...candidates.filter((t) => fits(t, searchStart, searchEnd)));
    }

    valid.sort((a, b) => a - b);
    if (valid.length === 0) {
      return { ok: false as const, reason: "In deinem Zeitfenster ist leider keine passende Lücke frei. Wähle bitte ein weiteres Fenster oder eine kürzere Dauer." };
    }

    // Prefer the one closest (in either direction) to an existing booking edge — this packs the day tightly.
    let best = valid[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const t of valid) {
      let dist = Number.POSITIVE_INFINITY;
      for (const b of busyRanges) {
        const dEnd = Math.abs(t - (b.e + buffer));
        const dStart = Math.abs(t + dur - (b.s - buffer));
        dist = Math.min(dist, dEnd, dStart);
      }
      if (busyRanges.length === 0) dist = t - custEarliest; // no bookings → just earliest
      if (dist < bestDist) { bestDist = dist; best = t; }
    }

    return {
      ok: true as const,
      start: new Date(best).toISOString(),
      end: new Date(best + dur).toISOString(),
    };
  });
export const submitBooking = createServerFn({ method: "POST" })
  .inputValidator((d) => bookingInput.parse(d))
  .handler(async ({ data }) => {
    { const { enforceRateLimit } = await import("./rate-limit.server"); await enforceRateLimit("booking", 6, 60); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.slot_id) {
      // Im Admin als „Belegt“ markiert → nicht buchbar.
      const { loadManualBookedSlotIds } = await import("./slot-manual-booked.functions");
      if ((await loadManualBookedSlotIds()).has(data.slot_id.split("-free-")[0])) {
        throw new Error("Dieser Termin ist nicht mehr verfügbar. Bitte wähle einen anderen Tag.");
      }
      // Mindestbuchung des Zeitfensters einhalten.
      const { loadSlotMinDurations, minMinutesForSlotId, formatMinHours } = await import("./slot-min-duration.functions");
      const minMinutes = minMinutesForSlotId(await loadSlotMinDurations(), data.slot_id);
      if (minMinutes != null && data.duration_minutes != null && data.duration_minutes < minMinutes) {
        throw new Error(`An diesem Tag gibt es eine Mindestbuchung von ${formatMinHours(minMinutes)}. Bitte wähle eine längere Dauer.`);
      }
    }

    let insertData: {
      slot_id?: string | null;
      guest_name: string;
      guest_email: string;
      guest_phone?: string | null;
      duration?: string | null;
      duration_minutes?: number | null;
      requested_start?: string | null;
      message: string;
      admin_note?: string | null;
    } = {
      guest_name: data.guest_name,
      guest_email: data.guest_email,
      guest_phone: data.guest_phone ?? null,
      duration: data.duration ?? data.duration_label ?? null,
      duration_minutes: data.duration_minutes ?? null,
      requested_start: data.requested_start ?? null,
      message: data.message,
    };

    if (data.slot_id && data.requested_start && data.duration_minutes) {
      // Slot-based booking: re-validate availability (race protection).
      const supabase = publicClient();
      const { data: slot } = await supabase
        .from("availability_slots")
        .select("id, starts_at, ends_at, buffer_minutes, status, location, is_duo, is_content_shoot, is_hidden")
        .eq("id", data.slot_id)
        .maybeSingle();

      if (!slot || slot.status !== "open" || slot.is_hidden) {
        throw new Error("Dieser Termin ist nicht mehr verfügbar. Bitte wähle einen anderen Tag.");
      }

      const reqStart = new Date(data.requested_start).getTime();
      const reqEnd = reqStart + data.duration_minutes * 60_000;
      let targetSlot = slot;
      let winStart = new Date(targetSlot.starts_at).getTime();
      let winEnd = new Date(targetSlot.ends_at).getTime();

      if (reqStart < winStart || reqEnd > winEnd) {
        const dayStart = new Date(slot.starts_at);
        dayStart.setUTCHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
        const { data: dayOpenSlots } = await supabaseAdmin
          .from("availability_slots")
          .select("id, starts_at, ends_at, buffer_minutes, status, location, is_duo, is_content_shoot, is_hidden")
          .eq("status", "open")
          .eq("is_hidden", false)
          .lt("starts_at", dayEnd.toISOString())
          .gt("ends_at", dayStart.toISOString())
          .order("starts_at", { ascending: true });
        const containingSlot = (dayOpenSlots ?? []).find((s) => {
          const sStart = new Date(s.starts_at).getTime();
          const sEnd = new Date(s.ends_at).getTime();
          return reqStart >= sStart && reqEnd <= sEnd;
        });
        if (containingSlot) {
          targetSlot = containingSlot;
          winStart = new Date(targetSlot.starts_at).getTime();
          winEnd = new Date(targetSlot.ends_at).getTime();
        }
      }

      if (reqStart < winStart || reqEnd > winEnd) {
        throw new Error("Die gewünschte Dauer passt nicht in das Tagesfenster. Bitte wähle eine andere Startzeit oder Dauer.");
      }

      if (targetSlot.id !== slot.id) {
        const { loadManualBookedSlotIds } = await import("./slot-manual-booked.functions");
        if ((await loadManualBookedSlotIds()).has(targetSlot.id)) {
          throw new Error("Diese Zeit ist leider schon belegt. Bitte wähle eine andere Startzeit.");
        }
      }

      const buffer = (targetSlot.buffer_minutes ?? 30) * 60_000;
      const busyRaw = await listBusyRanges(targetSlot.id);
      const { loadFreeLiegezeitHoles } = await import("./session-plan.server");
      const { subtractHoles } = await import("./session-plan");
      const submitHoles = await loadFreeLiegezeitHoles(reqStart, reqEnd);
      const busyMs = busyRaw.map((b) => ({ s: new Date(b.starts_at).getTime(), e: new Date(b.ends_at).getTime() }));
      const busy = (submitHoles.length ? subtractHoles(busyMs, submitHoles, 0) : busyMs).map((r) => ({
        starts_at: new Date(r.s).toISOString(),
        ends_at: new Date(r.e).toISOString(),
      }));
      const conflict = busy.some((b) => {
        const bs = new Date(b.starts_at).getTime() - buffer;
        const be = new Date(b.ends_at).getTime() + buffer;
        return reqStart < be && reqEnd > bs;
      });
      if (conflict) {
        throw new Error("Diese Zeit ist gerade vergeben worden. Bitte wähle eine andere Startzeit.");
      }

      insertData = {
        ...insertData,
        slot_id: targetSlot.id,
        duration: data.duration_label ?? null,
        duration_minutes: data.duration_minutes,
        requested_start: new Date(reqStart).toISOString(),
      };

      // Die Auswahl Single/Duo des Kunden gleich an der Buchung merken, damit
      // Terminplan, Kassenbuch und Mails nicht die Art des ganzen Tages nehmen.
      const { sessionTypeFromMessage, setSessionTypeInNote } = await import("./session-type");
      const chosenType = sessionTypeFromMessage(data.message);
      if (chosenType) insertData.admin_note = setSessionTypeInNote(null, chosenType);
    }

    const { data: row, error } = await supabaseAdmin
      .from("bookings")
      .insert(insertData)
      .select("id")
      .single();

    if (error || !row) {
      console.error("Failed to insert booking", error);
      throw new Error(
        "Diese Anfrage konnte nicht gespeichert werden. Bitte versuche es später erneut.",
      );
    }

    // Fire-and-track emails (best effort).
    try {
      const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
      const wishDate = data.requested_start
        ? new Date(data.requested_start).toLocaleString("de-DE", {
            dateStyle: "full",
            timeStyle: "short",
            timeZone: "Europe/Berlin",
          })
        : "noch offen";
      const guestData = {
        guestName: data.guest_name,
        wishDate,
        duration: data.duration_label ?? data.duration ?? "noch offen",
        message: data.message,
      };
      // Persönlicher Chat zur Anfrage, der Link steht in der Bestätigung.
      const { startBookingChat } = await import("@/lib/request-chat.server");
      const chatUrl = await startBookingChat(supabaseAdmin as any, {
        lang: data.preferred_language,
        bookingId: row.id,
        name: data.guest_name,
        email: data.guest_email,
        summary: ["Session", guestData.wishDate, guestData.duration].filter(Boolean).join(" · "),
      });
      await Promise.all([
        enqueueTransactionalEmail({
          templateName: "booking-confirmation",
          recipientEmail: data.guest_email,
          templateData: { ...guestData, chatUrl },
          idempotencyKey: `booking-confirm-${row.id}`,
        }),
        enqueueTransactionalEmail({
          templateName: "booking-notification",
          recipientEmail: "info@herzblutmadl.com",
          templateData: { type: "Session", ...guestData, guestEmail: data.guest_email, bookingId: row.id },
          idempotencyKey: `booking-notify-${row.id}`,
        }),
      ]);
    } catch (err) {
      console.error("Failed to enqueue booking emails", err);
    }

    if (data.marketing_consent) {
      try {
        const { requestNewsletterOptIn } = await import("@/lib/newsletter.functions");
        await requestNewsletterOptIn(data.guest_name, data.guest_email, "booking_form");
      } catch (err) {
        console.error("Failed to send newsletter opt-in", err);
      }
    }

    try {
      const { sendNewBookingPush } = await import("@/lib/push-notifications.server");
      const { parsePrepBlock } = await import("@/lib/preparation");
      await sendNewBookingPush({
        bookingId: row.id,
        guestName: data.guest_name,
        requestedStart: insertData.requested_start ?? null,
        preparation: parsePrepBlock(data.message)?.paket ?? null,
      });
    } catch (err) {
      console.error("Failed to send booking push notification", err);
    }

    return { id: row.id };
  });

/**
 * Public read of upcoming day-windows for the calendar view.
 * Booked/held time ranges block only their own hours.
 * Open slots are flagged 'is_fully_booked' when no 60-minute window is free
 * any more (considering pending/confirmed bookings + buffer).
 */
// Schnelle Variante für scripts/fix-daywide-free-windows.mjs: alle Termine
// eines Berliner Tages. Ein einziger Datums-Formatierer und ein Zwischenspeicher
// pro Abruf statt für jedes Zeitfenster jeden Termin neu umzurechnen.
const berlinDayFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const busyByDayCache = new WeakMap<Map<string, BusyRange[]>, Map<string, BusyRange[]>>();
function busyForBerlinDay(bookingsBySlot: Map<string, BusyRange[]>, startsAt: string): BusyRange[] {
  let byDay = busyByDayCache.get(bookingsBySlot);
  if (!byDay) {
    byDay = new Map();
    for (const range of [...bookingsBySlot.values()].flat()) {
      const key = berlinDayFormatter.format(new Date(range.starts_at));
      const list = byDay.get(key) ?? [];
      list.push(range);
      byDay.set(key, list);
    }
    busyByDayCache.set(bookingsBySlot, byDay);
  }
  return byDay.get(berlinDayFormatter.format(new Date(startsAt))) ?? [];
}

let lastBackgroundSlotSync = 0;
function startBackgroundSlotSync() {
  if (Date.now() - lastBackgroundSlotSync < 60_000) return;
  lastBackgroundSlotSync = Date.now();
  void (async () => {
    try {
      const { supabaseAdmin: syncDb } = await import("@/integrations/supabase/client.server");
      const { activatePaidDeferredBookings } = await import("./deferred-booking.server");
      await activatePaidDeferredBookings(syncDb);
      const { syncBookedSlotsToBookings, releaseAllCancelledHiddenSlots } = await import("./slot-sync.server");
      await syncBookedSlotsToBookings(syncDb);
      await releaseAllCancelledHiddenSlots(syncDb);
    } catch (syncError) {
      console.error("Slot sync failed", syncError);
    }
  })();
}

export const listUpcomingSlots = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = publicClient();
  const now = new Date().toISOString();
  const nowMs = Date.now();
  const t0 = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Gekürzte/verschobene/stornierte Termine nachziehen. Das läuft im
  // Hintergrund (höchstens alle 60 s) und bremst das Laden des Kalenders nicht.
  // Stornos geben ihre Zeit ohnehin sofort beim Absagen frei; das hier ist nur
  // die Reserve. Ergebnis ist spätestens beim nächsten Laden sichtbar.
  startBackgroundSlotSync();

  // Urlaub und offene Zeitfenster gleichzeitig laden.
  const [vacationResult, slotsResult, occupiedResult] = await Promise.all([
    supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at")
      .eq("location", "__URLAUB__")
      .eq("status", "booked")
      .gt("ends_at", now)
      .order("starts_at", { ascending: true }),
    supabase
      .from("availability_slots")
      .select("id, starts_at, ends_at, location, buffer_minutes, status, is_duo, is_content_shoot, duo_partner")
      .eq("status", "open")
      .eq("is_hidden", false)
      .gt("ends_at", now)
      .order("starts_at", { ascending: true })
      .limit(200),
    // Für „ausgebucht“: alle kommenden Zeitfenster (auch gebuchte/versteckte),
    // damit Tage ohne öffentliches freies Zeitfenster rot angezeigt werden.
    supabaseAdmin
      .from("availability_slots")
      .select("starts_at, ends_at, location, status, is_duo, is_content_shoot, duo_partner, is_hidden")
      .neq("location", "__URLAUB__")
      // Ab heute 0 Uhr, damit die Tageszeit von heute vollständig bleibt.
      .gt("ends_at", getBerlinCalendarDayBounds(now).dayStart.toISOString())
      .order("starts_at", { ascending: true })
      .limit(500),
  ]);
  const { data: vacationRows, error: vacationError } = vacationResult;

  if (vacationError) {
    console.error("Vacation calendar read failed", vacationError.message);
  }

  const vacationEntries = (vacationRows ?? []).flatMap((vacation) => {
    const entries = [];
    const startKey = vacation.starts_at.slice(0, 10);
    const endExclusiveKey = vacation.ends_at.slice(0, 10);
    let cursor = new Date(`${startKey}T00:00:00.000Z`);
    const endExclusive = new Date(`${endExclusiveKey}T00:00:00.000Z`);
    while (cursor < endExclusive) {
      const dayKey = cursor.toISOString().slice(0, 10);
      entries.push({
        id: `vacation-${vacation.id}-${dayKey}`,
        starts_at: `${dayKey}T12:00:00.000Z`,
        ends_at: `${dayKey}T13:00:00.000Z`,
        location: "Urlaub",
        buffer_minutes: null,
        status: "booked",
        is_duo: false,
        is_content_shoot: false,
        duo_partner: null,
        is_fully_booked: true,
        has_booking: false,
        is_reserved: false,
        reserved_until: null as string | null,
        is_vacation: true,
      });
      cursor = new Date(cursor.getTime() + 24 * 60 * 60_000);
    }
    return entries;
  });


  const { data, error } = slotsResult;

  // Ausgebuchte Tage: Der Tag hat Zeitfenster, aber kein öffentlich sichtbares
  // offenes Zeitfenster mehr (alles gebucht oder nachträglich unsichtbar
  // gemacht). Wunsch der Person: dann immer rot/ausgebucht. Diese Tage kommen als „ausgebucht“ in den Kalender,
  // damit Kunden sich auf die Warteliste setzen können.
  // Ganze eingetragene Zeit pro Tag: frühester Beginn bis spätestes Ende, auch
  // gebuchte und unsichtbare Zeiten. Steht öffentlich an ausgebuchten Tagen.
  const dayRanges = new Map<string, { starts_at: string; ends_at: string }>();
  for (const row of occupiedResult.data ?? []) {
    const key = getBerlinCalendarDayKey(row.starts_at);
    const range = dayRanges.get(key);
    dayRanges.set(key, {
      starts_at: range && new Date(range.starts_at) <= new Date(row.starts_at) ? range.starts_at : row.starts_at,
      ends_at: range && new Date(range.ends_at) >= new Date(row.ends_at) ? range.ends_at : row.ends_at,
    });
  }
  const buildSoldOutEntries = (publicDayKeys: Set<string>) => {
    const vacationDayKeys = new Set(vacationEntries.map((v) => v.starts_at.slice(0, 10)));
    const byDayRows = new Map<string, any[]>();
    for (const row of occupiedResult.data ?? []) {
      if (new Date(row.ends_at).getTime() <= nowMs) continue;
      const key = getBerlinCalendarDayKey(row.starts_at);
      if (publicDayKeys.has(key) || vacationDayKeys.has(key)) continue;
      const list = byDayRows.get(key) ?? [];
      list.push(row);
      byDayRows.set(key, list);
    }
    const entries: any[] = [];
    for (const [dayKey, rows] of byDayRows) {
      // Nur Duo-Namen zeigen, die öffentlich sichtbar sind.
      const duoRow = rows.find((r) => r.is_duo && !r.is_hidden) ?? rows.find((r) => r.is_duo);
      const starts = rows.map((r) => new Date(r.starts_at).getTime());
      const ends = rows.map((r) => new Date(r.ends_at).getTime());
      const startsAt = new Date(Math.min(...starts)).toISOString();
      const endsAt = new Date(Math.max(...ends)).toISOString();
      const locations = Array.from(new Set(rows.map((r) => r.location).filter(Boolean)));
      const base = {
        id: `soldout-${dayKey}`,
        starts_at: startsAt,
        ends_at: endsAt,
        location: publicLocation(locations[0] ?? ""),
        buffer_minutes: null,
        status: "booked",
        is_duo: Boolean(duoRow),
        is_content_shoot: rows.some((r) => r.is_content_shoot),
        duo_partner: duoRow?.duo_partner ?? null,
      };
      entries.push({
        ...base,
        windows: (locations.length ? locations : [""]).map((loc, index) => ({
          ...base,
          id: `soldout-${dayKey}-${index}`,
          location: publicLocation(String(loc)),
          is_fully_booked: true,
        })),
        is_fully_booked: true,
        has_booking: true,
        is_reserved: false,
        reserved_until: null as string | null,
        longest_free_minutes: 0,
        is_sold_out_day: true,
        day_range: dayRanges.get(dayKey) ?? null,
      });
    }
    return entries;
  };

  if (error) {
    console.error("Public slot read failed, using server fallback", error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: fallback, error: fallbackError } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, location, buffer_minutes, status, is_duo, is_content_shoot, duo_partner")
      .eq("status", "open")
      .eq("is_hidden", false)
      .gt("ends_at", now)
      .order("starts_at", { ascending: true })
      .limit(200);

    if (fallbackError) throw new Error("Termine konnten nicht geladen werden.");
    return (fallback ?? []).map((raw) => ({ ...raw, location: publicLocation(raw.location) })).map((s) => ({ ...s, windows: [s], is_fully_booked: false, has_booking: false, is_reserved: false, reserved_until: null as string | null }));
  }

  // Verborgene Standorte nie öffentlich ausliefern (nur Markierung ohne Adresse).
  const slots = (data ?? []).map((s) => ({ ...s, location: publicLocation(s.location) }));
  if (slots.length === 0) {
    return [...vacationEntries, ...buildSoldOutEntries(new Set())].sort(
      (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
  }

  const openSlots = slots;
  // Öffentliche Kalendertage richten sich ausschließlich nach dem Berliner
  // Startdatum des Zeitfensters. Ein Ende nach Mitternacht erzeugt keinen
  // zusätzlichen Eintrag am Folgetag.
  const dayKeys = Array.from(new Set(slots.map((s) => getBerlinCalendarDayKey(s.starts_at)))).sort();
  const { dayStart: rangeStart } = getBerlinCalendarDayBounds(slots[0].starts_at);
  const lastDaySlot = [...slots].reverse().find(
    (slot) => getBerlinCalendarDayKey(slot.starts_at) === dayKeys[dayKeys.length - 1],
  ) ?? slots[slots.length - 1];
  const { dayEnd: rangeEnd } = getBerlinCalendarDayBounds(lastDaySlot.starts_at);

  const slotIds = openSlots.map((s) => s.id);
  const [{ loadManualBookedSlotIds }, { loadFreeLiegezeitHoles }, { subtractHoles }] = await Promise.all([
    import("./slot-manual-booked.functions"),
    import("./session-plan.server"),
    import("./session-plan"),
  ]);
  // Hinweis: scripts/fix-daywide-free-windows.mjs ersetzt beim Build die
  // slot_id-Zeile dieser Abfrage durch einen Zeitraum-Filter. Einrückung und
  // Zeilen deshalb so lassen.
  const bookingsQuery = slotIds.length > 0
    ? supabaseAdmin
      .from("bookings")
      .select("slot_id, requested_start, duration_minutes, status, updated_at")
      .in("slot_id", slotIds)
      .in("status", ["pending", "waiting_deposit", "confirmed"])
      .not("requested_start", "is", null)
      .not("duration_minutes", "is", null)
    : Promise.resolve({ data: [] as any[] });
  // Alle weiteren Abfragen gleichzeitig statt nacheinander.
  const [manualBookedIds, liegezeitHoles, closedSlotsResult, bookingsResult] = await Promise.all([
    loadManualBookedSlotIds(),
    loadFreeLiegezeitHoles(rangeStart.getTime(), rangeEnd.getTime()),
    supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, status")
      .in("status", ["held", "booked"])
      .lt("starts_at", rangeEnd.toISOString())
      .gt("ends_at", rangeStart.toISOString())
      .order("starts_at", { ascending: true }),
    bookingsQuery,
  ]);
  const closedSlots = closedSlotsResult.data;

  const closedRangesBySlot = await closedSlotBusyRanges(supabaseAdmin, closedSlots ?? []);
  console.log("[kalender] listUpcomingSlots queries done in", Date.now() - t0, "ms", process.env.VERCEL_REGION ?? "");

  const bookingsBySlot = new Map<string, BusyRange[]>();
  if (slotIds.length > 0) {
    const { data: bookings } = bookingsResult;

    (bookings ?? []).forEach((b) => {
      if (!isActiveBlockingBooking(b)) return;
      if (!b.slot_id || !b.requested_start || !b.duration_minutes) return;
      const startsAt = new Date(b.requested_start).getTime();
      const range: BusyRange = {
        starts_at: b.requested_start,
        ends_at: new Date(startsAt + b.duration_minutes * 60_000).toISOString(),
      };
      const list = bookingsBySlot.get(b.slot_id) ?? [];
      list.push(range);
      bookingsBySlot.set(b.slot_id, list);
    });
  }

  const MIN_DURATION_MS = 60 * 60_000;
  const STEP_MS = 15 * 60_000;

  // Längste noch freie Zeit (Minuten) pro Zeitfenster, z. B. damit ein
  // SPECIAL mit Mindestdauer ausgeblendet wird, wenn es nicht mehr reinpasst.
  const longestFreeBySlot = new Map<string, number>();
  const enrichedSlots = slots.map((slot) => {
      const winStart = new Date(slot.starts_at).getTime();
      const winEnd = new Date(slot.ends_at).getTime();
    const buffer = (slot.buffer_minutes ?? 30) * 60_000;
    const busy = bookingsBySlot.get(slot.id) ?? [];
      // Alle real belegten Slots am selben Tag (booked ODER held) sperren
      // ihre Stunden innerhalb dieses offenen Fensters. Der Tag darf erst
      // dann als voll gelten, wenn wirklich kein 60-Minuten-Fenster mehr
      // frei ist.
      const sameDayClosed = (closedSlots ?? []).filter((s) => {
        if (s.id === slot.id) return false;
        return getBerlinCalendarDayKey(s.starts_at) === getBerlinCalendarDayKey(slot.starts_at);
      });
      const hasBooking = busy.length > 0 || sameDayClosed.length > 0;
    const busyRanges = busy.map((b) => ({
      s: new Date(b.starts_at).getTime() - buffer,
      e: new Date(b.ends_at).getTime() + buffer,
    }));
      for (const closed of sameDayClosed) {
        for (const range of closedRangesBySlot.get(closed.id) ?? []) {
          busyRanges.push({ s: range.s - buffer, e: range.e + buffer });
        }
      }

    // Unbeaufsichtigte Liegezeit eines Gastes bleibt für andere Sessions frei.
    if (liegezeitHoles.length) busyRanges.splice(0, busyRanges.length, ...subtractHoles(busyRanges, liegezeitHoles, buffer));
    // Im Admin per „Belegt“-Knopf markierte Zeitfenster gelten öffentlich als komplett belegt.
    if (manualBookedIds.has(slot.id)) busyRanges.push({ s: winStart, e: winEnd });

    {
      const sortedBusy = [...busyRanges].sort((x, y) => x.s - y.s);
      let freeCursor = Math.ceil(Math.max(winStart, nowMs) / STEP_MS) * STEP_MS;
      let longest = 0;
      for (const range of sortedBusy) {
        if (range.e <= freeCursor) continue;
        if (range.s > freeCursor) longest = Math.max(longest, Math.min(range.s, winEnd) - freeCursor);
        freeCursor = Math.max(freeCursor, range.e);
        if (freeCursor >= winEnd) break;
      }
      if (freeCursor < winEnd) longest = Math.max(longest, winEnd - freeCursor);
      longestFreeBySlot.set(slot.id, Math.max(0, Math.floor(longest / 60_000)));
    }

    let hasFree = false;
    for (let t = winStart; t + MIN_DURATION_MS <= winEnd; t += STEP_MS) {
      if (t < nowMs) continue;
      const reqEnd = t + MIN_DURATION_MS;
      const conflict = busyRanges.some((b) => t < b.e && reqEnd > b.s);
      if (!conflict) {
        hasFree = true;
        break;
      }
    }

    return { ...slot, is_fully_booked: !hasFree, has_booking: hasBooking, is_reserved: false, reserved_until: null as string | null };
  });

  const byDay = new Map<string, (typeof enrichedSlots)[number]>();
  for (const slot of enrichedSlots) {
    const key = getBerlinCalendarDayKey(slot.starts_at);
    const current = byDay.get(key);
    if (!current) {
      byDay.set(key, slot);
      continue;
    }
    const currentIsBookable = current.status === "open" && !current.is_fully_booked;
    const slotIsBookable = slot.status === "open" && !slot.is_fully_booked;
    if (slotIsBookable && !currentIsBookable) {
      byDay.set(key, slot);
      continue;
    }
    if (slotIsBookable === currentIsBookable && slot.status === "open" && current.status !== "open") {
      byDay.set(key, slot);
    }
  }

  const regularDays = [...byDay.entries()].map(([dayKey, slot]) => {
    const daySlots = enrichedSlots.filter((s) => getBerlinCalendarDayKey(s.starts_at) === dayKey);
    const starts = daySlots.map((s) => new Date(s.starts_at).getTime());
    const ends = daySlots.map((s) => new Date(s.ends_at).getTime());
    const duoSlot = daySlots.find((s) => s.is_duo);
    return {
      ...slot,
      starts_at: new Date(Math.min(...starts)).toISOString(),
      ends_at: new Date(Math.max(...ends)).toISOString(),
      windows: daySlots.map((s) => ({
        id: s.id,
        starts_at: s.starts_at,
        ends_at: s.ends_at,
        location: s.location,
        buffer_minutes: s.buffer_minutes,
        status: s.status,
        is_duo: s.is_duo,
        is_content_shoot: s.is_content_shoot,
        duo_partner: s.duo_partner,
        is_fully_booked: s.is_fully_booked,
      })),
      is_duo: daySlots.some((s) => s.is_duo),
      is_content_shoot: daySlots.some((s) => s.is_content_shoot),
      duo_partner: duoSlot?.duo_partner ?? slot.duo_partner,
      has_booking: daySlots.some((s) => s.has_booking),
      is_fully_booked: !daySlots.some((s) => s.status === "open" && !s.is_fully_booked),
      is_reserved: false,
      longest_free_minutes: Math.max(0, ...daySlots.map((s) => longestFreeBySlot.get(s.id) ?? 0)),
      day_range: dayRanges.get(dayKey) ?? null,
    };
  });

  const soldOutEntries = buildSoldOutEntries(new Set(regularDays.map((d) => getBerlinCalendarDayKey(d.starts_at))));
  return [...regularDays, ...vacationEntries, ...soldOutEntries].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );
});
