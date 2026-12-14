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

// Storno: Ein verstecktes Termin-Zeitfenster (z. B. aus „Termin eintragen“), an
// dem kein aktiver Termin mehr hängt, wird wieder als verfügbar freigegeben.
// Gibt es ein direkt angrenzendes offenes Zeitfenster, wird dieses verlängert;
// sonst wird das Zeitfenster selbst sichtbar und offen.
export async function releaseCancelledHiddenSlot(db: Db, slotId: string) {
  const { data: slot, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at, status, is_hidden, location")
    .eq("id", slotId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!slot || !slot.is_hidden || slot.location === "__URLAUB__") return false;
  if (new Date(slot.ends_at).getTime() <= Date.now()) return false;

  const { data: bookings, error: bookingsErr } = await db
    .from("bookings")
    .select("id, status, updated_at")
    .eq("slot_id", slotId);
  if (bookingsErr) throw new Error(bookingsErr.message);
  const rows = (bookings ?? []) as Array<{ status: string | null; updated_at: string | null }>;
  // Nur Zeitfenster, an denen wirklich ein (stornierter) Termin hing. Von Hand
  // unsichtbar angelegte Zeitfenster ohne Termin bleiben unsichtbar.
  if (rows.length === 0) return false;
  if (!rows.some((b) => b.status === "cancelled" || b.status === "declined")) return false;
  if (rows.some((b) => ["pending", "waiting_deposit", "confirmed"].includes(b.status ?? "") && isActiveBlockingBooking(b))) return false;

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
  const list = (neighbours ?? []) as Array<{ id: string; starts_at: string; ends_at: string }>;
  const ms = (value: string) => new Date(value).getTime();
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

// Repariert frühere Stornos: kommende versteckte Termin-Zeitfenster ohne
// aktiven Termin werden wieder freigegeben.
// Läuft bei jedem Laden des öffentlichen Kalenders. Damit das schnell bleibt,
// werden Zeitfenster, Termine und offene Zeitfenster mit je EINER Abfrage
// geladen; nur Zeitfenster, die wirklich noch freigegeben werden müssen,
// werden danach einzeln bearbeitet.
export async function releaseAllCancelledHiddenSlots(db: Db) {
  const nowIso = new Date().toISOString();
  const { data: slots, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at, status, location")
    .eq("is_hidden", true)
    .gt("ends_at", nowIso)
    .limit(300);
  if (error) throw new Error(error.message);
  const hidden = ((slots ?? []) as Array<{ id: string; starts_at: string; ends_at: string; status: string | null; location: string | null }>)
    .filter((slot) => slot.location !== "__URLAUB__");
  if (hidden.length === 0) return 0;

  const { data: bookings, error: bookingsErr } = await db
    .from("bookings")
    .select("slot_id, status, updated_at")
    .in("slot_id", hidden.map((slot) => slot.id));
  if (bookingsErr) throw new Error(bookingsErr.message);
  const bySlot = new Map<string, Array<{ status: string | null; updated_at: string | null }>>();
  for (const b of (bookings ?? []) as Array<{ slot_id: string | null; status: string | null; updated_at: string | null }>) {
    if (!b.slot_id) continue;
    const list = bySlot.get(b.slot_id) ?? [];
    list.push(b);
    bySlot.set(b.slot_id, list);
  }
  const candidates = hidden.filter((slot) => {
    const rows = bySlot.get(slot.id) ?? [];
    if (rows.length === 0) return false;
    if (!rows.some((b) => b.status === "cancelled" || b.status === "declined")) return false;
    if (rows.some((b) => ["pending", "waiting_deposit", "confirmed"].includes(b.status ?? "") && isActiveBlockingBooking(b))) return false;
    return true;
  });
  if (candidates.length === 0) return 0;

  // Schon freigegebene (offen + von offenem sichtbarem Zeitfenster abgedeckt) überspringen.
  const { data: openRows, error: openErr } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at")
    .eq("status", "open")
    .eq("is_hidden", false)
    .gt("ends_at", nowIso)
    .limit(1000);
  if (openErr) throw new Error(openErr.message);
  const ms = (value: string) => new Date(value).getTime();
  const open = (openRows ?? []) as Array<{ id: string; starts_at: string; ends_at: string }>;
  const todo = candidates.filter((slot) => {
    if (slot.status !== "open") return true;
    const s = ms(slot.starts_at);
    const e = ms(slot.ends_at);
    return !open.some((row) => ms(row.starts_at) <= s && ms(row.ends_at) >= e);
  });

  let released = 0;
  for (const slot of todo) {
    try {
      if (await releaseCancelledHiddenSlot(db, slot.id)) released += 1;
    } catch (err) {
      console.error("Release cancelled hidden slot failed", slot.id, err);
    }
  }
  return released;
}
