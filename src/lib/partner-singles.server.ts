// Single-Termine an gemeinsamen Duo-Tagen gegenseitig sehen (Wunsch der Chefin, 27.12.2026):
// Hat Jolie einen eigenen Termin, ist die Chefin zu dieser Zeit frei für einen Single-Termin
// und umgekehrt. Nur Uhrzeiten, nie Kundendaten, nichts davon öffentlich.
// Geprüft bei jedem Build: scripts/jolie-abgleich.test.ts
import { PARTNER_KEYWORD, berlinDay, berlinTimeToMs, type PartnerSingle } from "./partner-sync";
import type { PartnerAppointmentInput } from "./partner-api.schema";
import { loadPartnerSyncState, readPrivateJson, writePrivateJson } from "./partner-sync.server";
import { parseSessionType } from "./session-type";

const FILE = "partner-singles-jolie.json";
const HOUR = 3600_000;
type Range = { startMs: number; endMs: number };
type Posted = Record<string, Range & { dayKey: string }>;
const overlaps = (a: Range, b: Range) => a.startMs < b.endMs && b.startMs < a.endMs;

/** Gemeinsame Tage, gemeinsame Duo-Termine und die übrigen Termine der Chefin. */
export async function loadJointCalendar(db: any) {
  const { loadHiddenDuoNames } = await import("./hidden-duo-names.server");
  const since = new Date(Date.now() - 24 * HOUR).toISOString();
  const [slots, bookings, hidden] = await Promise.all([
    db.from("availability_slots").select("starts_at, is_duo, duo_partner").gt("ends_at", since).limit(1000),
    db.from("bookings")
      .select("id, requested_start, duration, duration_minutes, admin_note, status, availability_slots(starts_at, is_duo, duo_partner, is_content_shoot)")
      .in("status", ["confirmed", "waiting_deposit"]).gte("requested_start", since).limit(1000),
    loadHiddenDuoNames(),
  ]);
  for (const result of [slots, bookings]) if (result.error) throw new Error(result.error.message);

  const withPartner = (partner: string | null | undefined, startMs: number) =>
    (partner?.replace("OPTIONAL_DUO::", "").trim() || hidden[berlinDay(startMs)] || "").toLowerCase().includes(PARTNER_KEYWORD);
  const days = new Set<string>();
  for (const slot of slots.data ?? []) {
    const startMs = new Date(slot.starts_at).getTime();
    if (slot.is_duo && withPartner(slot.duo_partner, startMs)) days.add(berlinDay(startMs));
  }
  const duos: Range[] = [];
  const own: Array<Range & { dayKey: string; single: boolean }> = [];
  for (const row of bookings.data ?? []) {
    // „Nur Liegezeit“ belegt die Chefin nicht.
    if (row.duration?.startsWith("Nur Liegezeit")) continue;
    const slot = Array.isArray(row.availability_slots) ? row.availability_slots[0] : row.availability_slots;
    const type = parseSessionType(row.admin_note) ?? { isDuo: Boolean(slot?.is_duo), partner: slot?.duo_partner ?? null };
    const startMs = new Date(row.requested_start).getTime();
    const range = { startMs, endMs: startMs + (row.duration_minutes ?? 60) * 60_000 };
    if (type.isDuo && withPartner(type.partner, startMs)) {
      duos.push(range);
      days.add(berlinDay(startMs));
    } else {
      // Termine nach Mitternacht gehören zum Tag, an dem das Zeitfenster beginnt.
      const slotDay = slot?.starts_at ? berlinDay(new Date(slot.starts_at).getTime()) : berlinDay(startMs);
      own.push({ ...range, dayKey: days.has(slotDay) ? slotDay : berlinDay(startMs - 6 * HOUR), single: row.status === "confirmed" && !type.isDuo && !slot?.is_content_shoot });
    }
  }
  return { days, duos, own };
}
export type JointCalendar = Awaited<ReturnType<typeof loadJointCalendar>>;

/**
 * Jolies eigene Termine an gemeinsamen Tagen. „sicher“ heißt, ihre Seite hat sie als Single
 * gemeldet. Sonst steht die Zeit nur in ihrem öffentlichen Kalender als gebucht, ohne Art.
 */
export async function loadPartnerSingles(db: any, joint?: JointCalendar): Promise<PartnerSingle[]> {
  const [state, posted, calendar] = await Promise.all([
    loadPartnerSyncState(db), readPrivateJson<Posted>(db, FILE, {}), joint ?? loadJointCalendar(db),
  ]);
  const { days, duos, own } = calendar;
  const reported = Object.values(posted).map((item) => ({ ...item, sicher: true }));
  const seen = (state.booked ?? [])
    .filter((item) => !reported.some((other) => overlaps(item, other)))
    .map(({ dayKey, startMs, endMs }) => ({ dayKey, startMs, endMs, sicher: false }));
  return [...reported, ...seen]
    .filter((item) => item.endMs > Date.now() && days.has(item.dayKey) && !duos.some((duo) => overlaps(item, duo)))
    .sort((a, b) => a.startMs - b.startMs)
    .map((item) => ({ ...item, frei: !own.some((mine) => overlaps(item, mine)) }));
}

/** Eigene Single-Zeiten an gemeinsamen Tagen für Jolie: nur Tag, Uhrzeit und Dauer. */
export async function listOwnSinglesForPartner(db: any) {
  const { days, own } = await loadJointCalendar(db);
  return own
    .filter((item) => item.single && item.endMs > Date.now() && days.has(item.dayKey))
    .sort((a, b) => a.startMs - b.startMs)
    .map((item) => ({
      datum: berlinDay(item.startMs),
      uhrzeit: new Date(item.startMs).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }),
      dauer_minuten: Math.round((item.endMs - item.startMs) / 60_000),
    }));
}

/** Jolies Seite meldet einen eigenen Single-Termin. Gespeichert wird nur die Zeit. */
export async function rememberPartnerSingle(db: any, input: PartnerAppointmentInput) {
  const posted = await readPrivateJson<Posted>(db, FILE, {});
  for (const [id, item] of Object.entries(posted)) if (item.endMs < Date.now() - 24 * HOUR) delete posted[id];
  if (input.status === "abgesagt") delete posted[input.id];
  else {
    const [h = 0, m = 0] = input.uhrzeit.split(":").map(Number);
    const startMs = berlinTimeToMs(input.datum, h + m / 60);
    posted[input.id] = { dayKey: h < 6 ? berlinDay(startMs - 6 * HOUR) : input.datum, startMs, endMs: startMs + input.dauer_minuten * 60_000 };
  }
  await writePrivateJson(db, FILE, posted);
}

/** Aus dem Single wurde ein Duo oder er ist abgesagt: nicht mehr als Single zeigen. */
export async function forgetPartnerSingle(db: any, id: string) {
  const posted = await readPrivateJson<Posted>(db, FILE, {});
  if (!posted[id]) return;
  delete posted[id];
  await writePrivateJson(db, FILE, posted);
}
