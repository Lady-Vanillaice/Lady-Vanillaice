import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { addDaysToKey, berlinDayKey } from "./berlin-day";
import { splitCustomerAdminNote, splitCustomerProfileExtras } from "./customer-special-rules";
import { dayPackingId, emptyPackingState, GENERAL_PACKING_ID, type PackingEntry, type PackingList, type PackingState } from "./packing-list";
import { privateLocationBucket } from "./private-booking-location.server";
import { detectWishes, wishList } from "./special-wishes";

// Eine kleine Datei pro Termin und pro Tag im privaten Speicher (keine neuen Datenbank-Spalten).
const FOLDER = "packing";
const texts = z.array(z.string().max(300)).max(200);
export const packingStateSchema = z.object({ packed: texts, hidden: texts, extra: texts });

async function loadStates(db: SupabaseClient, ids: string[]) {
  const states = new Map<string, PackingState>();
  const bucket = await privateLocationBucket(db);
  if (!bucket) return states;
  const saved = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(FOLDER, { limit: 1000, offset });
    if (error) throw new Error("Die Packliste konnte nicht geladen werden.");
    for (const file of data ?? []) saved.add(file.name);
    if ((data ?? []).length < 1000) break;
  }
  await Promise.all(
    ids.filter((id) => saved.has(`${id}.json`)).map(async (id) => {
      const { data, error } = await bucket.download(`${FOLDER}/${id}.json`);
      if (error || !data) throw new Error("Die Packliste konnte nicht geladen werden.");
      states.set(id, packingStateSchema.parse(JSON.parse(await data.text())));
    }),
  );
  return states;
}

export async function savePackingState(db: SupabaseClient, id: string, state: PackingState) {
  const bucket = await privateLocationBucket(db, true);
  if (!bucket) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await bucket.upload(`${FOLDER}/${id}.json`, JSON.stringify(state), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Packliste konnte nicht gespeichert werden.");
}

type NoteRow = { email: string | null; pseudonym: string | null; tabus: string | null; admin_note: string | null };
const norm = (value: string | null | undefined) => (value ?? "").toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

/** Erst über die E-Mail; über den Namen nur bei vollem Namen, damit nicht zwei „Michael“ verwechselt werden. */
function findNote(notes: NoteRow[], email: string | null, name: string | null) {
  const mail = norm(email);
  const full = norm(name);
  return (
    notes.find((note) => mail && norm(note.email) === mail) ??
    (full.includes(" ") ? notes.find((note) => norm(note.pseudonym) === full) : undefined)
  );
}

/** Kommende Termine ab heute mit allem, was dafür eingepackt werden soll. */
export async function loadPackingList(db: SupabaseClient): Promise<PackingList> {
  const today = berlinDayKey(new Date());
  const [bookings, notes, slots] = await Promise.all([
    db
      .from("bookings")
      .select("id, guest_name, guest_email, status, message, admin_note, requested_start, anzahlung, anzahlung_paid, deposit_exemption_reason, availability_slots(starts_at)")
      .in("status", ["confirmed", "waiting_deposit"])
      .or(`requested_start.gte.${addDaysToKey(today, -1)},requested_start.is.null`),
    db.from("customer_notes").select("email, pseudonym, tabus, admin_note"),
    db
      .from("availability_slots")
      .select("starts_at, location")
      .eq("is_hidden", false)
      .gte("starts_at", `${addDaysToKey(today, -1)}T00:00:00Z`),
  ]);
  if (bookings.error) throw new Error(bookings.error.message);
  if (notes.error) throw new Error(notes.error.message);
  if (slots.error) throw new Error(slots.error.message);

  const upcoming = (bookings.data ?? [])
    .map((booking) => {
      const slot = (Array.isArray(booking.availability_slots) ? booking.availability_slots[0] : booking.availability_slots) as { starts_at: string } | null | undefined;
      return { booking, start: (booking.requested_start ?? slot?.starts_at ?? "") as string };
    })
    .filter(({ start }) => start && berlinDayKey(start) >= today)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  // Arbeitstage: Tage mit Termin oder freigegebener Zeit, Urlaub zählt nicht.
  const workDays = [
    ...new Set([
      ...upcoming.map(({ start }) => berlinDayKey(start)),
      ...(slots.data ?? []).filter((slot) => !slot.location?.startsWith("__URLAUB__")).map((slot) => berlinDayKey(slot.starts_at)),
    ]),
  ].filter((day) => day >= today).sort();

  const states = await loadStates(db, [GENERAL_PACKING_ID, ...workDays.map(dayPackingId), ...upcoming.map(({ booking }) => booking.id)]);
  const entries = upcoming.map(({ booking, start }): PackingEntry => {
    const note = findNote((notes.data ?? []) as NoteRow[], booking.guest_email, booking.guest_name);
    const saved = wishList(splitCustomerProfileExtras(splitCustomerAdminNote(note?.admin_note).adminNote).wuensche);
    const fromBooking = detectWishes([booking.message, booking.admin_note].filter(Boolean).join("\n—\n"), saved, note?.tabus);
    return {
      id: booking.id,
      name: note?.pseudonym?.trim() || booking.guest_name || "Gast",
      start,
      depositOpen: booking.status === "waiting_deposit" ||
        (Number(booking.anzahlung ?? 0) > 0 && !booking.anzahlung_paid && !booking.deposit_exemption_reason),
      wishes: [...saved, ...fromBooking],
      state: states.get(booking.id) ?? emptyPackingState(),
    };
  });
  const days = workDays.map((day) => ({ day, state: states.get(dayPackingId(day)) ?? emptyPackingState() }));
  return { entries, days, general: states.get(GENERAL_PACKING_ID) ?? emptyPackingState() };
}
