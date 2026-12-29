// Abgleich mit dem Kalender von Jolie Berrie (jolie-berrie.de).
// Duo-Termine schickt Jolies Admin mit allen Kundendaten geschützt an
// /api/public/partner-termine (siehe partner-api.server.ts).
// Ihre Seite zeigt öffentlich nur gebuchte Zeiten, ohne Single oder Duo. Passt zu einer
// solchen Zeit hier kein Duo, gilt sie als Jolies eigener Termin (partner-singles.server.ts).
import {
  AUTO_NAME, CONFIRM_LINE, PARTNER_KEYWORD, PARTNER_NAME, berlinDay, parsePartnerCalendar,
  type PartnerAppointment,
} from "./partner-sync";
import { setSessionTypeInNote } from "./session-type";

const SOURCE_URL = "https://jolie-berrie.de/daten/inhalt.json";
const BUCKET = "private-calendar-notes";
const FILE = "partner-sync-jolie.json";
const OPTIONAL_DUO_PREFIX = "OPTIONAL_DUO::";

type SeenEntry = {
  startMs: number; bookingId: string | null; goneNotified?: boolean;
  /** Seit wann bekannt, ob ein Duo dazu gehört und ob ein eigener Termin schon gemeldet ist. */
  sinceMs?: number; duo?: boolean; singleNotified?: boolean;
};
export type PartnerSyncState = {
  lastOk: string | null;
  lastError: string | null;
  seen: Record<string, SeenEntry>;
  /** Gebuchte Zeiten aus Jolies Kalender an gemeinsamen Tagen, Single und Duo gemischt. */
  booked?: PartnerAppointment[];
};

const missing = (error: { statusCode?: string | number; code?: string; message?: string } | null) =>
  error && (String(error.statusCode) === "404" ||
    ["NoSuchBucket", "NoSuchKey"].includes(error.code ?? "") ||
    ["Bucket not found", "Object not found"].includes(error.message ?? ""));

/** Eigene Schlüssel für Jolie (Kalender-Link bzw. Kundendaten). Verraten den Haupt-Schlüssel nicht. */
export const partnerFeedToken = () => derivedKey("partner-feed:jolie");
export const partnerApiKey = () => derivedKey("partner-api:jolie");

async function derivedKey(label: string): Promise<string> {
  const secret = process.env.CALENDAR_FEED_TOKEN;
  if (!secret) throw new Error("CALENDAR_FEED_TOKEN nicht gesetzt");
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update(label).digest("hex").slice(0, 40);
}

export async function loadPartnerSyncState(db: any): Promise<PartnerSyncState> {
  const empty: PartnerSyncState = { lastOk: null, lastError: null, seen: {} };
  const parsed = await readPrivateJson<Partial<PartnerSyncState>>(db, FILE, {});
  return { ...empty, ...parsed, seen: parsed.seen ?? {} };
}

export async function readPrivateJson<T>(db: any, file: string, empty: T): Promise<T> {
  const { data, error } = await db.storage.from(BUCKET).download(file);
  if (missing(error)) return empty;
  // Nicht mit leerem Stand weitermachen: sonst kämen gelöschte Termine zurück.
  if (error || !data) throw new Error("Der Abgleich-Stand konnte nicht geladen werden.");
  return (JSON.parse(await data.text()) as T) ?? empty;
}

const savePartnerSyncState = (db: any, state: PartnerSyncState) => writePrivateJson(db, FILE, state);

export async function writePrivateJson(db: any, file: string, value: unknown) {
  const bucket = await db.storage.getBucket(BUCKET);
  if (missing(bucket.error)) await db.storage.createBucket(BUCKET, { public: false });
  else if (bucket.error || bucket.data?.public !== false) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await db.storage.from(BUCKET).upload(file, JSON.stringify(value), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Der Abgleich-Stand konnte nicht gespeichert werden.");
}

async function fetchPartnerCalendar(jointDays: Set<string>): Promise<PartnerAppointment[]> {
  const response = await fetch(`${SOURCE_URL}?v=${Date.now()}`, {
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Jolies Seite antwortet nicht (${response.status}).`);
  const parsed = parsePartnerCalendar(await response.json(), Date.now(), jointDays);
  if (!parsed) throw new Error("Jolies Kalender hat ein unbekanntes Format.");
  return parsed;
}

export const when = (ms: number) =>
  new Date(ms).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" });

export type AppointmentDetails = {
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
  message: string;
  admin_note: string;
  location?: string | null;
};

export type SlotRow = {
  id: string; starts_at: string; ends_at: string; status: string; location: string;
  is_duo: boolean | null; duo_partner: string | null; is_content_shoot: boolean | null;
  buffer_minutes: number | null; is_hidden: boolean | null;
};

/** Automatische Texte eines Termins ohne Kundendaten. Daran erkennt man, ob schon von Hand etwas geändert wurde. */
export const AUTO_MESSAGE = "Quelle: Kollegin\n\n—\nAutomatisch aus Jolies Kalender übernommen.";
/** Betrag und Anzahlung trägt jede selbst ein (Wunsch der Chefin, 23.12.2026). */
export const AMOUNT_HINT = "Betrag und Anzahlung bitte selbst eintragen.";
export const AUTO_NOTE = setSessionTypeInNote(
  `Automatisch von Jolies Kalender übernommen. Bitte Name, Vorlieben und Tabus prüfen.\n\n${AMOUNT_HINT}\n\n${CONFIRM_LINE}`,
  { isDuo: true, partner: PARTNER_NAME },
);

/** Ohne eigenes Zeitfenster: Ort vom selben Tag nehmen, sonst offen lassen. */
async function locationOfDay(db: any, startMs: number): Promise<string> {
  const { data } = await db
    .from("availability_slots").select("starts_at, location")
    .gt("starts_at", new Date(startMs - 24 * 3600_000).toISOString())
    .lt("starts_at", new Date(startMs + 24 * 3600_000).toISOString());
  const day = berlinDay(startMs);
  const row = ((data ?? []) as SlotRow[]).find((slot) => berlinDay(new Date(slot.starts_at).getTime()) === day);
  return row?.location ?? "Ort noch offen";
}

/** Trägt den Termin ein: gebuchtes Zeitfenster + bestätigte Buchung, freie Zeit wird gekürzt. */
export async function insertAppointment(
  db: any,
  item: Pick<PartnerAppointment, "startMs" | "endMs">,
  open: SlotRow[],
  details?: AppointmentDetails,
) {
  const startIso = new Date(item.startMs).toISOString();
  const endIso = new Date(item.endMs).toISOString();
  const minutes = Math.round((item.endMs - item.startMs) / 60_000);

  const location = open[0]?.location ?? details?.location ?? (await locationOfDay(db, item.startMs));

  const { data: slot, error: slotErr } = await db
    .from("availability_slots")
    .insert({
      starts_at: startIso, ends_at: endIso, location,
      status: "booked", is_hidden: true, is_duo: true, is_content_shoot: false, duo_partner: PARTNER_NAME,
    })
    .select("id")
    .single();
  if (slotErr || !slot) throw new Error(slotErr?.message ?? "Zeitfenster konnte nicht angelegt werden.");

  const { data: booking, error: bookingErr } = await db
    .from("bookings")
    .insert({
      slot_id: slot.id,
      guest_name: details?.guest_name ?? AUTO_NAME,
      guest_email: details?.guest_email ?? `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`,
      guest_phone: details?.guest_phone ?? null,
      duration: "Duo Session",
      duration_minutes: minutes,
      requested_start: startIso,
      message: details?.message ?? AUTO_MESSAGE,
      status: "confirmed",
      admin_note: details ? setSessionTypeInNote(details.admin_note, { isDuo: true, partner: PARTNER_NAME }) : AUTO_NOTE,
      anzahlung: 0,
      anzahlung_paid: false,
      bar: 0,
      fully_paid: false,
    })
    .select("id")
    .single();
  if (bookingErr || !booking) {
    await db.from("availability_slots").delete().eq("id", slot.id);
    throw new Error(bookingErr?.message ?? "Termin konnte nicht angelegt werden.");
  }

  // Freie Zeitfenster kürzen bzw. teilen (wie bei „Termin eintragen“).
  for (const row of open) {
    const left = new Date(row.starts_at).getTime() < item.startMs;
    const right = new Date(row.ends_at).getTime() > item.endMs;
    let result: { error: { message: string } | null };
    if (left && right) {
      result = await db.from("availability_slots").insert({
        starts_at: endIso, ends_at: row.ends_at, location: row.location, status: "open",
        buffer_minutes: row.buffer_minutes ?? 30, is_duo: row.is_duo ?? false,
        is_content_shoot: row.is_content_shoot ?? false, duo_partner: row.duo_partner, is_hidden: row.is_hidden ?? false,
      });
      if (!result.error) result = await db.from("availability_slots").update({ ends_at: startIso }).eq("id", row.id);
      const { carryManualBooked } = await import("./slot-manual-booked.functions");
      await carryManualBooked(row.id, endIso, row.ends_at);
    } else if (left) {
      result = await db.from("availability_slots").update({ ends_at: startIso }).eq("id", row.id);
    } else if (right) {
      result = await db.from("availability_slots").update({ starts_at: endIso }).eq("id", row.id);
    } else {
      result = await db.from("availability_slots").delete().eq("id", row.id);
    }
    // Der Termin selbst steht schon und sperrt die Zeit; nur melden.
    if (result.error) console.error("[partner-sync] Zeitfenster kürzen", row.id, result.error.message);
  }
  return booking.id as string;
}

/**
 * Prüft, ob die Zeit bei der Chefin frei ist. Frei heißt: nichts ist gebucht und
 * alles, was dort offen ist, gehört zu einem Duo-Fenster mit Jolie. Steht dort noch
 * gar nichts, wird der Termin ebenfalls ergänzt (Wunsch der Chefin, 23.12.2026).
 */
export async function checkAppointmentTime(
  db: any,
  item: Pick<PartnerAppointment, "startMs" | "endMs">,
  hidden: Record<string, string>,
) {
  const { data, error } = await db
    .from("availability_slots")
    .select("id, starts_at, ends_at, status, location, is_duo, duo_partner, is_content_shoot, buffer_minutes, is_hidden")
    .lt("starts_at", new Date(item.endMs).toISOString())
    .gt("ends_at", new Date(item.startMs).toISOString());
  if (error) throw new Error(error.message);
  const all = (data ?? []) as SlotRow[];
  const rows = all.filter((row) => !row.is_content_shoot);
  const busy = rows.filter((row) => row.status !== "open");
  const open = rows.filter((row) => row.status === "open" && !row.is_hidden);
  const withPartner = (row: SlotRow) =>
    Boolean(row.is_duo) &&
    (row.duo_partner?.replace(OPTIONAL_DUO_PREFIX, "").trim() || hidden[berlinDay(new Date(row.starts_at).getTime())] || "")
      .toLowerCase()
      .includes(PARTNER_KEYWORD);
  // Die ganze Zeit muss frei sein (Fenster können direkt aneinandergrenzen).
  let covered = item.startMs;
  for (const row of [...open].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    if (new Date(row.starts_at).getTime() <= covered) covered = Math.max(covered, new Date(row.ends_at).getTime());
  }
  return {
    open,
    /** Derselbe Duo-Termin steht schon im Terminplan. */
    same: busy.find((row) => new Date(row.starts_at).getTime() === item.startMs && withPartner(row)) ?? null,
    free: busy.length === 0 && open.every(withPartner) && (covered >= item.endMs || all.length === open.length),
  };
}

/** Jolies Seite schickt Duo-Termine oft erst kurz nach dem Eintrag im öffentlichen Kalender. */
const WAIT_FOR_DUO_MS = 15 * 60_000;

export async function syncPartnerCalendar(db: any): Promise<{ singles: number; state: PartnerSyncState }> {
  const { loadJointCalendar, loadPartnerSingles } = await import("./partner-singles.server");
  const joint = await loadJointCalendar(db);
  const state = await loadPartnerSyncState(db);
  try {
    state.booked = await fetchPartnerCalendar(joint.days);
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : "Unbekannter Fehler";
    await savePartnerSyncState(db, state);
    return { singles: 0, state };
  }
  state.lastOk = new Date().toISOString();
  state.lastError = null;
  for (const item of state.booked) {
    const entry = (state.seen[item.key] ??= { startMs: item.startMs, bookingId: null, sinceMs: Date.now() });
    delete entry.goneNotified;
    entry.duo = joint.duos.some((duo) => duo.startMs < item.endMs && item.startMs < duo.endMs);
  }
  await savePartnerSyncState(db, state);

  const { sendAdminPush } = await import("./push-notifications.server");
  const singles = await loadPartnerSingles(db, joint);
  for (const single of singles) {
    const known = Object.values(state.seen).filter((entry) => entry.startMs === single.startMs);
    if (known.some((entry) => entry.singleNotified)) continue;
    if (!single.sicher && !known.some((entry) => Date.now() - (entry.sinceMs ?? 0) >= WAIT_FOR_DUO_MS)) continue;
    const entry = known[0] ?? (state.seen[`single|${single.startMs}`] = { startMs: single.startMs, bookingId: null });
    entry.singleNotified = true;
    await savePartnerSyncState(db, state);
    const end = new Date(single.endMs).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
    await sendAdminPush({
      title: single.sicher ? "Jolie hat einen Single-Termin" : "Jolie hat einen eigenen Termin",
      body: `${when(single.startMs)} bis ${end}. ${single.frei ? "Du kannst dir in dieser Zeit selbst einen Single-Termin eintragen." : "Du hast in dieser Zeit selbst einen Termin."}${single.sicher ? "" : " Falls es doch ein Duo mit dir ist, frag bitte kurz bei Jolie nach."}`,
      url: "/admin/terminplan",
      tag: `partner-single-${single.startMs}`,
    });
  }

  // Duo-Termin bei Jolie verschwunden: nie automatisch löschen, nur Bescheid geben.
  const current = new Set(state.booked.map((item) => item.key));
  for (const [key, entry] of Object.entries(state.seen)) {
    if (entry.startMs < Date.now() - 24 * 3600_000) {
      delete state.seen[key];
    } else if (!current.has(key) && !entry.goneNotified && entry.startMs > Date.now() && (entry.duo || entry.bookingId)) {
      entry.goneNotified = true;
      await sendAdminPush({
        title: "Duo-Termin bei Jolie geändert",
        body: `${when(entry.startMs)} steht nicht mehr in Jolies Kalender. Bitte kurz bei ihr nachfragen.`,
        url: entry.bookingId ? `/admin/buchung/${entry.bookingId}` : "/admin/terminplan",
        tag: `partner-${key}`,
      });
    }
  }
  await savePartnerSyncState(db, state);
  return { singles: singles.length, state };
}
