// Abgleich mit dem Kalender von Jolie Berrie (jolie-berrie.de).
// Bestätigt Jolie an einem gemeinsamen Duo-Tag einen Termin, wird er hier
// automatisch als Duo-Termin eingetragen und die Chefin bekommt eine Push.
// Jolies Seite zeigt öffentlich nur Zeiten. Die Kundendaten schickt Jolies Admin
// geschützt an /api/public/partner-termine (siehe partner-api.server.ts).
import {
  PARTNER_KEYWORD, PARTNER_NAME, berlinDay, parsePartnerCalendar, suggestedDuoPrice,
  type PartnerAppointment,
} from "./partner-sync";
import { setSessionTypeInNote } from "./session-type";

const SOURCE_URL = "https://jolie-berrie.de/daten/inhalt.json";
const BUCKET = "private-calendar-notes";
const FILE = "partner-sync-jolie.json";
const OPTIONAL_DUO_PREFIX = "OPTIONAL_DUO::";

type SeenEntry = { startMs: number; bookingId: string | null; goneNotified?: boolean };
export type PartnerSyncState = {
  lastOk: string | null;
  lastError: string | null;
  seen: Record<string, SeenEntry>;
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
  const { data, error } = await db.storage.from(BUCKET).download(FILE);
  if (missing(error)) return empty;
  // Nicht mit leerem Stand weitermachen: sonst kämen gelöschte Termine zurück.
  if (error || !data) throw new Error("Der Abgleich-Stand konnte nicht geladen werden.");
  const parsed = JSON.parse(await data.text());
  return { ...empty, ...parsed, seen: parsed?.seen ?? {} };
}

async function savePartnerSyncState(db: any, state: PartnerSyncState) {
  const bucket = await db.storage.getBucket(BUCKET);
  if (missing(bucket.error)) await db.storage.createBucket(BUCKET, { public: false });
  else if (bucket.error || bucket.data?.public !== false) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await db.storage.from(BUCKET).upload(FILE, JSON.stringify(state), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Der Abgleich-Stand konnte nicht gespeichert werden.");
}

async function fetchPartnerCalendar(): Promise<PartnerAppointment[]> {
  const response = await fetch(`${SOURCE_URL}?v=${Date.now()}`, {
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Jolies Seite antwortet nicht (${response.status}).`);
  const parsed = parsePartnerCalendar(await response.json(), Date.now());
  if (!parsed) throw new Error("Jolies Kalender hat ein unbekanntes Format.");
  return parsed;
}

export const when = (ms: number) =>
  new Date(ms).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" });

export const AUTO_NAME = "Kunde von Jolie";

export type AppointmentDetails = {
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
  message: string;
  admin_note: string;
  price: number | null;
  location?: string | null;
};

export type SlotRow = {
  id: string; starts_at: string; ends_at: string; status: string; location: string;
  is_duo: boolean | null; duo_partner: string | null; is_content_shoot: boolean | null;
  buffer_minutes: number | null; is_hidden: boolean | null;
};

/** Automatische Texte eines Termins ohne Kundendaten. Daran erkennt man, ob schon von Hand etwas geändert wurde. */
export const AUTO_MESSAGE = "Quelle: Kollegin\n\n—\nAutomatisch aus Jolies Kalender übernommen.";
export const autoNote = (price: number) =>
  setSessionTypeInNote(
    `Automatisch von Jolies Kalender übernommen. Bitte Name, Vorlieben, Tabus und Preis prüfen (vorläufig ${price} €).\n\nVor Ort Zahlungsmethode: Bar`,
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
  const price = details?.price ?? suggestedDuoPrice(minutes);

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
      admin_note: details ? setSessionTypeInNote(details.admin_note, { isDuo: true, partner: PARTNER_NAME }) : autoNote(price),
      anzahlung: 0,
      anzahlung_method: "Bar",
      anzahlung_paid: false,
      deposit_exemption_reason: "colleague_guarantees",
      bar: price,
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

export async function syncPartnerCalendar(db: any): Promise<{ imported: number; state: PartnerSyncState }> {
  const state = await loadPartnerSyncState(db);
  let items: PartnerAppointment[];
  try {
    items = await fetchPartnerCalendar();
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : "Unbekannter Fehler";
    await savePartnerSyncState(db, state);
    return { imported: 0, state };
  }

  const { sendAdminPush } = await import("./push-notifications.server");
  const { loadHiddenDuoNames } = await import("./hidden-duo-names.server");
  const hidden = await loadHiddenDuoNames();
  let imported = 0;

  for (const item of items) {
    const known = state.seen[item.key];
    if (known) {
      delete known.goneNotified;
      continue;
    }
    const { open, same, free } = await checkAppointmentTime(db, item, hidden);
    let bookingId: string | null = null;
    // Steht der Termin schon im Terminplan, ist nichts zu tun.
    if (!same) {
      if (free) {
        bookingId = await insertAppointment(db, item, open);
        imported += 1;
        await sendAdminPush({
          title: "Neuer Duo-Termin von Jolie",
          body: `${when(item.startMs)} ist eingetragen. Bitte Name, Ort, Wünsche und Preis prüfen.`,
          url: `/admin/buchung/${bookingId}`,
          tag: `partner-${item.key}`,
        });
      } else {
        await sendAdminPush({
          title: "Jolie hat einen Duo-Termin",
          body: `${when(item.startMs)} passt nicht zu deinem Kalender (dort steht schon etwas anderes). Bitte prüfen.`,
          url: "/admin/terminplan",
          tag: `partner-${item.key}`,
        });
      }
    }
    state.seen[item.key] = { startMs: item.startMs, bookingId };
    await savePartnerSyncState(db, state);
  }

  // Bei Jolie verschwunden: nie automatisch löschen, nur Bescheid geben.
  const current = new Set(items.map((item) => item.key));
  for (const [key, entry] of Object.entries(state.seen)) {
    if (entry.startMs < Date.now() - 24 * 3600_000) {
      delete state.seen[key];
    } else if (!current.has(key) && !entry.goneNotified && entry.startMs > Date.now()) {
      entry.goneNotified = true;
      await sendAdminPush({
        title: "Duo-Termin bei Jolie geändert",
        body: `${when(entry.startMs)} steht nicht mehr in Jolies Kalender. Bitte kurz bei ihr nachfragen.`,
        url: entry.bookingId ? `/admin/buchung/${entry.bookingId}` : "/admin/terminplan",
        tag: `partner-${key}`,
      });
    }
  }

  state.lastOk = new Date().toISOString();
  state.lastError = null;
  await savePartnerSyncState(db, state);
  return { imported, state };
}
