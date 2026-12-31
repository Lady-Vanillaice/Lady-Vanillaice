// Hält versteckte, gebuchte Termin-Slots (z. B. aus „Termin eintragen“) mit der
// tatsächlichen Buchungszeit synchron. Wird ein Termin gekürzt oder verschoben,
// gibt die frei gewordene Zeit wieder im öffentlichen Kalender frei.

type Db = any;

function isActiveBlockingBooking(booking: { status?: string | null; updated_at?: string | null }) {
  if (booking.status !== "waiting_deposit") return true;
  if (!booking.updated_at) return true;
  return new Date(booking.updated_at).getTime() + 24 * 60 * 60_000 > Date.now();
}

// Verlängert ein direkt angrenzendes offenes, sichtbares Zeitfenster um den frei
// gewordenen Zeitraum. Ohne angrenzendes Zeitfenster bleibt die Zeit gesperrt –
// so wird nie Zeit veröffentlicht, die vorher nicht im Kalender freigegeben war.
export async function releaseRangeToPublicCalendar(db: Db, startMs: number, endMs: number) {
  if (endMs <= startMs) return;
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(endMs).toISOString();
  const { data: neighbours, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "open")
    .eq("is_hidden", false)
    .lte("starts_at", endIso)
    .gte("ends_at", startIso);
  if (error) throw new Error(error.message);
  const rows = (neighbours ?? []) as Array<{ id: string; starts_at: string; ends_at: string }>;
  const ms = (value: string) => new Date(value).getTime();
  if (rows.some((row) => ms(row.starts_at) <= startMs && ms(row.ends_at) >= endMs)) return;
  const left = rows.find((row) => ms(row.ends_at) === startMs);
  const right = rows.find((row) => ms(row.starts_at) === endMs);
  if (left) {
    const { error: updErr } = await db.from("availability_slots").update({ ends_at: endIso }).eq("id", left.id);
    if (updErr) throw new Error(updErr.message);
  } else if (right) {
    const { error: updErr } = await db.from("availability_slots").update({ starts_at: startIso }).eq("id", right.id);
    if (updErr) throw new Error(updErr.message);
  }
}

// Gibt die Teile von [oldStart, oldEnd] frei, die nicht mehr in [newStart, newEnd] liegen.
export async function releaseFreedParts(db: Db, oldStart: number, oldEnd: number, newStart: number, newEnd: number) {
  if (newEnd <= oldStart || newStart >= oldEnd) {
    await releaseRangeToPublicCalendar(db, oldStart, oldEnd);
    return;
  }
  await releaseRangeToPublicCalendar(db, oldStart, Math.min(oldEnd, newStart));
  await releaseRangeToPublicCalendar(db, Math.max(oldStart, newEnd), oldEnd);
}

// Passt alle kommenden versteckten, gebuchten Slots an ihre aktiven Buchungen an.
export async function syncBookedSlotsToBookings(db: Db) {
  const { data: slots, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "booked")
    .eq("is_hidden", true)
    .gt("ends_at", new Date().toISOString())
    .limit(500);
  if (error) throw new Error(error.message);
  const slotRows = (slots ?? []) as Array<{ id: string; starts_at: string; ends_at: string }>;
  if (slotRows.length === 0) return 0;

  const { data: bookings, error: bookingsErr } = await db
    .from("bookings")
    .select("slot_id, requested_start, duration_minutes, status, updated_at")
    .in("slot_id", slotRows.map((slot) => slot.id))
    .in("status", ["pending", "waiting_deposit", "confirmed"])
    .not("requested_start", "is", null)
    .not("duration_minutes", "is", null);
  if (bookingsErr) throw new Error(bookingsErr.message);

  const ranges = new Map<string, { s: number; e: number }>();
  for (const booking of (bookings ?? []) as Array<{ slot_id: string | null; requested_start: string | null; duration_minutes: number | null; status: string | null; updated_at: string | null }>) {
    if (!booking.slot_id || !booking.requested_start || !booking.duration_minutes) continue;
    if (!isActiveBlockingBooking(booking)) continue;
    const s = new Date(booking.requested_start).getTime();
    const e = s + booking.duration_minutes * 60_000;
    const current = ranges.get(booking.slot_id);
    ranges.set(booking.slot_id, current ? { s: Math.min(current.s, s), e: Math.max(current.e, e) } : { s, e });
  }

  let changed = 0;
  for (const slot of slotRows) {
    const range = ranges.get(slot.id);
    if (!range) continue; // keine aktive Buchung: Slot unverändert lassen
    const oldStart = new Date(slot.starts_at).getTime();
    const oldEnd = new Date(slot.ends_at).getTime();
    if (oldStart === range.s && oldEnd === range.e) continue;
    const { data: updated, error: updErr } = await db
      .from("availability_slots")
      .update({ starts_at: new Date(range.s).toISOString(), ends_at: new Date(range.e).toISOString() })
      .eq("id", slot.id)
      .eq("starts_at", slot.starts_at)
      .eq("ends_at", slot.ends_at)
      .select("id");
    if (updErr) throw new Error(updErr.message);
    if (!updated?.length) continue; // parallel schon angepasst
    await releaseFreedParts(db, oldStart, oldEnd, range.s, range.e);
    changed += 1;
  }
  return changed;
}

type SlotBooking = { status: string | null; updated_at: string | null; anzahlung_paid?: boolean | null };

// Hängt an diesen Buchungen noch ein Termin, der die Zeit wirklich braucht?
// Abgesagt, abgelehnt, zurück auf „offen“ oder 24 Std. ohne Anzahlung = nein.
function holdsTime(rows: SlotBooking[]) {
  return rows.some(
    (b) =>
      ["pending", "waiting_deposit", "confirmed"].includes(b.status ?? "") &&
      (Boolean(b.anzahlung_paid) || isActiveBlockingBooking(b)),
  );
}

// Buchung kommt nicht zustande: Hängt an dem Zeitfenster kein aktiver Termin
// mehr, wird seine Zeit wieder freigegeben. Bei versteckten Termin-Zeitfenstern
// (z. B. aus „Termin eintragen“) wird ein direkt angrenzendes offenes
// Zeitfenster verlängert; sonst wird das Zeitfenster selbst sichtbar und offen.
// Von Hand unsichtbar gemachte (offene) Zeitfenster bleiben unsichtbar.
// bookingRemoved: Die Buchung wurde gerade gelöscht oder umgehängt.
export async function releaseCancelledHiddenSlot(db: Db, slotId: string, options: { bookingRemoved?: boolean } = {}) {
  const { data: slot, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at, status, is_hidden, location")
    .eq("id", slotId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!slot || slot.status === "open" || slot.location === "__URLAUB__") return false;

  const { data: bookings, error: bookingsErr } = await db
    .from("bookings")
    .select("id, status, updated_at, anzahlung_paid")
    .eq("slot_id", slotId);
  if (bookingsErr) throw new Error(bookingsErr.message);
  const rows = (bookings ?? []) as SlotBooking[];
  if (rows.length === 0 && !options.bookingRemoved) return false;
  if (holdsTime(rows)) return false;

  if (!slot.is_hidden || new Date(slot.ends_at).getTime() <= Date.now()) {
    const { error: openErr } = await db.from("availability_slots").update({ status: "open" }).eq("id", slotId);
    if (openErr) throw new Error(openErr.message);
    return true;
  }

  const startMs = new Date(slot.starts_at).getTime();
  const endMs = new Date(slot.ends_at).getTime();
  const { data: neighbours, error: nErr } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "open")
    .eq("is_hidden", false)
    .neq("id", slotId)
    .lte("starts_at", slot.ends_at)
    .gte("ends_at", slot.starts_at);
  if (nErr) throw new Error(nErr.message);
  const ms = (value: string) => new Date(value).getTime();
  const all = (neighbours ?? []) as Array<{ id: string; starts_at: string; ends_at: string }>;
  const { loadManualBookedSlotIds, addManualBookedSlotIds } = await import("./slot-manual-booked.functions");
  const manualBooked = await loadManualBookedSlotIds();
  // An von Hand als „Belegt“ markierte Zeitfenster nicht anhängen, sonst
  // bliebe die frei gewordene Zeit unbemerkt belegt.
  const list = all.filter(
    (row) => !manualBooked.has(row.id) || (ms(row.starts_at) <= startMs && ms(row.ends_at) >= endMs),
  );
  if (list.some((row) => ms(row.starts_at) <= startMs && ms(row.ends_at) >= endMs)) {
    // Bereits von einem offenen Zeitfenster abgedeckt.
    if (slot.status !== "open") {
      await db.from("availability_slots").update({ status: "open" }).eq("id", slotId);
    }
    return true;
  }
  const left = list.find((row) => ms(row.ends_at) === startMs);
  const right = list.find((row) => ms(row.starts_at) === endMs);
  if (left) {
    const { error: updErr } = await db.from("availability_slots").update({ ends_at: slot.ends_at }).eq("id", left.id);
    if (updErr) throw new Error(updErr.message);
  } else if (right) {
    const { error: updErr } = await db.from("availability_slots").update({ starts_at: slot.starts_at }).eq("id", right.id);
    if (updErr) throw new Error(updErr.message);
  } else {
    // Ist der ganze restliche Tag von Hand auf „Belegt“ gestellt, bleibt er es auch.
    if (await isDayManuallyBooked(db, slot.starts_at, manualBooked)) await addManualBookedSlotIds([slotId]);
    const { error: updErr } = await db
      .from("availability_slots")
      .update({ status: "open", is_hidden: false })
      .eq("id", slotId);
    if (updErr) throw new Error(updErr.message);
    return true;
  }
  if (slot.status !== "open") {
    await db.from("availability_slots").update({ status: "open" }).eq("id", slotId);
  }
  return true;
}

const berlinDay = (value: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));

async function isDayManuallyBooked(db: Db, startsAt: string, manualBooked: Set<string>) {
  const center = new Date(startsAt).getTime();
  const { data, error } = await db
    .from("availability_slots")
    .select("id, starts_at")
    .eq("status", "open")
    .eq("is_hidden", false)
    .gt("ends_at", new Date().toISOString())
    .gte("starts_at", new Date(center - 24 * 60 * 60_000).toISOString())
    .lte("starts_at", new Date(center + 24 * 60 * 60_000).toISOString());
  if (error) throw new Error(error.message);
  const sameDay = ((data ?? []) as Array<{ id: string; starts_at: string }>).filter(
    (row) => berlinDay(row.starts_at) === berlinDay(startsAt),
  );
  return sameDay.length > 0 && sameDay.every((row) => manualBooked.has(row.id));
}

// Repariert frühere Stornos: kommende versteckte Termin-Zeitfenster ohne
// aktiven Termin werden wieder freigegeben.
// Läuft alle 10 Minuten (Cron) und beim Laden des öffentlichen Kalenders. Damit das schnell bleibt,
// werden Zeitfenster, Termine und offene Zeitfenster mit je EINER Abfrage
// geladen; nur Zeitfenster, die wirklich noch freigegeben werden müssen,
// werden danach einzeln bearbeitet.
export async function releaseAllCancelledHiddenSlots(db: Db) {
  const nowIso = new Date().toISOString();
  const { data: slots, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at, status, location")
    .eq("is_hidden", true)
    .in("status", ["held", "booked"])
    .gt("ends_at", nowIso)
    .limit(300);
  if (error) throw new Error(error.message);
  const hidden = ((slots ?? []) as Array<{ id: string; starts_at: string; ends_at: string; status: string | null; location: string | null }>)
    .filter((slot) => slot.location !== "__URLAUB__");
  if (hidden.length === 0) return 0;

  const { data: bookings, error: bookingsErr } = await db
    .from("bookings")
    .select("slot_id, status, updated_at, anzahlung_paid")
    .in("slot_id", hidden.map((slot) => slot.id));
  if (bookingsErr) throw new Error(bookingsErr.message);
  const bySlot = new Map<string, SlotBooking[]>();
  for (const b of (bookings ?? []) as Array<SlotBooking & { slot_id: string | null }>) {
    if (!b.slot_id) continue;
    const list = bySlot.get(b.slot_id) ?? [];
    list.push(b);
    bySlot.set(b.slot_id, list);
  }
  const candidates = hidden.filter((slot) => {
    const rows = bySlot.get(slot.id) ?? [];
    return rows.length > 0 && !holdsTime(rows);
  });

  let released = 0;
  for (const slot of candidates) {
    try {
      if (await releaseCancelledHiddenSlot(db, slot.id)) released += 1;
    } catch (err) {
      console.error("Release cancelled hidden slot failed", slot.id, err);
    }
  }
  return released;
}

// Anfragen ohne ausgewähltes Zeitfenster (freies Formular /buchung) hängen an
// keinem Kalendertag, deshalb sieht der Kalender sie nicht. Beim Reservieren
// oder Bestätigen wird die Anfrage hier an das passende offene Zeitfenster des
// Tages gehängt. Belegt wird dann nur ihre eigene Uhrzeit, nicht das Zeitfenster.
export async function linkBookingToDaySlot(db: Db, bookingId: string) {
  const { data: booking, error } = await db
    .from("bookings")
    .select("id, slot_id, status, requested_start, duration_minutes")
    .eq("id", bookingId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!booking || booking.slot_id || !booking.requested_start || !booking.duration_minutes) return null;
  if (!["waiting_deposit", "confirmed"].includes(booking.status)) return null;
  const startMs = new Date(booking.requested_start).getTime();
  const endMs = startMs + booking.duration_minutes * 60_000;
  if (endMs <= Date.now()) return null;

  const dayMs = 24 * 60 * 60_000;
  const { data: slots, error: slotsErr } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "open")
    .eq("is_hidden", false)
    .eq("is_content_shoot", false)
    .lt("starts_at", new Date(endMs + dayMs).toISOString())
    .gt("ends_at", new Date(startMs - dayMs).toISOString());
  if (slotsErr) throw new Error(slotsErr.message);
  const slotId = pickDaySlot((slots ?? []) as DaySlot[], startMs, endMs);
  if (!slotId) return null;

  const { error: linkErr } = await db
    .from("bookings")
    .update({ slot_id: slotId })
    .eq("id", bookingId)
    .is("slot_id", null);
  if (linkErr) throw new Error(linkErr.message);
  return slotId;
}

type DaySlot = { id: string; starts_at: string; ends_at: string };

// Zuerst das Zeitfenster mit der größten Überschneidung, sonst das zeitlich
// nächste, das am selben Berliner Tag beginnt.
export function pickDaySlot(slots: DaySlot[], startMs: number, endMs: number): string | null {
  const day = berlinDay(new Date(startMs).toISOString());
  const ranked = slots
    .map((slot) => ({
      id: slot.id,
      sameDay: berlinDay(slot.starts_at) === day,
      // Positiv = Überschneidung, negativ = Abstand.
      overlap: Math.min(endMs, new Date(slot.ends_at).getTime()) - Math.max(startMs, new Date(slot.starts_at).getTime()),
    }))
    .filter((slot) => slot.sameDay || slot.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap);
  return ranked[0]?.id ?? null;
}
