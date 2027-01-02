/**
 * Vorlieben, Tabus und Safeword auf der Termin-Seite des Kunden.
 *
 * Was bei Vorlieben, Tabus und Safeword steht, darf der Kunde normalerweise sehen (Wunsch 02.01.2027).
 * WICHTIG: Zum Teil stehen dort private Bemerkungen von ihr. Klingt ein Text danach (looksPrivate), ist er verborgen,
 * außer der Kunde hat ihn selbst im Buchungsformular geschrieben oder sie hat genau diesen Wortlaut freigegeben.
 * Notiz, Gesundheit, Sonderregelungen usw. verlassen den Server hier nie.
 *
 * Freigaben: site_content „profil-freigaben“, nur Prüfsummen (mit der geheimen Kunden-ID, nicht umkehrbar).
 * Änderungswünsche: privater Speicher "private-appointments", profile-pending/<Buchung>.json
 * Letzte Entscheidung:                                      profile-state/<Buchung>.json
 * Buchungstext von ihr geändert:                            profile-edited/<Buchung>.json
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, readStoredJson } from "./appointment-page.server";
import { combineCustomerAdminNote, combineCustomerProfileExtras, splitCustomerAdminNote, splitCustomerProfileExtras } from "./customer-special-rules";
import { cleanShared, formText, isOwnForm, looksPrivate, replaceFormSection, SHARE_FIELDS, SHARE_LABEL, textParts, type ShareField, type ShareValues } from "./customer-profile-share";
import type { MissingInfo } from "./countdown-share";
import { addDetectedWishes } from "./special-wishes";

const RELEASE_SLUG = "profil-freigaben";
const json = { contentType: "application/json", cacheControl: "0", upsert: true };
const like = (value: string) => value.trim().replace(/[%_\\]/g, "\\$&");

type Note = { id: string; email: string; pseudonym: string | null; vorlieben: string | null; tabus: string | null; admin_note: string | null; safeword?: string | null };
type Pending = { at: string; fields: Partial<ShareValues> };
/** accepted = null: sie hat nur freigegeben, es gab keinen Wunsch des Kunden. */
type State = { at: string; accepted: boolean | null; noteId: string | null };
type Booking = { id: string; guest_name?: string | null; guest_email?: string | null; message?: string | null };

async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const hashesFor = (noteId: string, field: ShareField, text: string) =>
  Promise.all(textParts(text).map((part) => hash(`${noteId}|${field}|${part}`)));

async function releases(db: SupabaseClient) {
  const { data, error } = await db.from("site_content").select("body").eq("slug", RELEASE_SLUG).maybeSingle();
  if (error) throw new Error("Die Freigaben konnten nicht geladen werden.");
  return new Set(String(data?.body ?? "").split("\n").filter(Boolean));
}

async function release(db: SupabaseClient, noteId: string, values: Partial<ShareValues>) {
  const known = await releases(db);
  for (const field of SHARE_FIELDS) for (const h of await hashesFor(noteId, field, values[field] ?? "")) known.add(h);
  const { error } = await db.from("site_content").upsert({ slug: RELEASE_SLUG, body: [...known].join("\n"), updated_at: new Date().toISOString() });
  if (error) throw new Error("Die Freigabe konnte nicht gespeichert werden.");
}

async function store(db: SupabaseClient) {
  return (await appointmentStore(db, true))!;
}
async function write(db: SupabaseClient, path: string, value: unknown) {
  const { error } = await (await store(db)).upload(path, JSON.stringify(value), json);
  if (error) throw new Error("Das konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
async function remove(db: SupabaseClient, paths: string[]) {
  const { error } = await (await store(db)).remove(paths);
  if (error) throw new Error("Das konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
const pendingPath = (id: string) => `profile-pending/${id}.json`;
const statePath = (id: string) => `profile-state/${id}.json`;
const editedPath = (id: string) => `profile-edited/${id}.json`;

/** Sie hat Vorlieben/Tabus in der Buchung selbst bearbeitet: Der Text gilt nicht mehr automatisch als Text des Kunden. */
export const markFormEdited = (db: SupabaseClient, bookingId: string) => write(db, editedPath(bookingId), { at: new Date().toISOString() });

/**
 * Nur über die E-Mail/Kennung oder die von ihr bestätigte Zuordnung. Der Name reicht nicht,
 * sonst sieht ein „Thomas“ die Angaben eines anderen. Nur in ihrem Admin wird zusätzlich der volle Name versucht.
 */
async function findNote(db: SupabaseClient, booking: Booking, state: State | null, byName = false): Promise<Note | null> {
  const load = async (column: string, value: string, exact = false) => {
    const base = db.from("customer_notes").select("*");
    const { data, error } = await (exact ? base.eq(column, value) : base.ilike(column, like(value))).limit(2);
    if (error) throw new Error("Die Angaben konnten nicht geladen werden.");
    return (data ?? []) as unknown as Note[];
  };
  const email = booking.guest_email?.trim();
  const own = email ? (await load("email", email))[0] : undefined;
  if (own) return own;
  if (state?.noteId) return (await load("id", state.noteId, true))[0] ?? null;
  const name = booking.guest_name?.trim() ?? "";
  if (!byName || name.split(/\s+/).length < 2) return null;
  const same = await load("pseudonym", name);
  return same.length === 1 ? same[0] : null;
}

function noteValues(note: Note | null): ShareValues {
  const extras = splitCustomerProfileExtras(splitCustomerAdminNote(note?.admin_note).adminNote);
  return {
    vorlieben: note?.vorlieben?.trim() ?? "",
    tabus: note?.tabus?.trim() ?? "",
    safeword: (note?.safeword || extras.safeword || "").trim(),
  };
}

/** Alle Angaben und dazu, was davon der Kunde sehen darf. */
async function loadShare(db: SupabaseClient, booking: Booking, byName = false) {
  const bucket = await store(db);
  const [pending, state] = await Promise.all([
    readStoredJson<Pending>(bucket, pendingPath(booking.id)),
    readStoredJson<State>(bucket, statePath(booking.id)),
  ]);
  const note = await findNote(db, booking, state, byName);
  const current = noteValues(note);
  const visible: ShareValues = { vorlieben: "", tabus: "", safeword: "" };
  const hidden: ShareField[] = [];
  if (note) {
    const released = await releases(db);
    const { data: forms, error } = await db.from("bookings").select("id, message, admin_note").ilike("guest_email", like(note.email)).limit(100);
    if (error) throw new Error("Die Angaben konnten nicht geladen werden.");
    const own = (forms ?? []).filter(isOwnForm);
    const edited = new Map<string, boolean>();
    const untouched = async (id: string) => {
      if (!edited.has(id)) edited.set(id, Boolean(await readStoredJson(bucket, editedPath(id))));
      return !edited.get(id);
    };
    for (const field of SHARE_FIELDS) {
      const parts = textParts(current[field]);
      const hashes = await hashesFor(note.id, field, current[field]);
      const ok = await Promise.all(parts.map(async (part, i) => {
        if (!looksPrivate(part) || released.has(hashes[i])) return true;
        for (const form of own) if (formText(form.message, field)?.replace(/\r\n?/g, "\n").trim() === part && await untouched(form.id)) return true;
        return false;
      }));
      if (ok.every(Boolean)) visible[field] = parts.join("\n\n");
      else hidden.push(field);
    }
  }
  return { note, current, visible, hidden, pending, state };
}

/** Für die Termin-Seite des Kunden. Enthält nur freigegebene Texte und seine eigenen Eingaben. */
export async function customerShareView(db: SupabaseClient, booking: Booking) {
  const { visible, pending, state } = await loadShare(db, booking);
  return {
    values: { ...visible, ...(pending?.fields ?? {}) },
    pending: Boolean(pending),
    decision: pending || state?.accepted == null ? null : state.accepted ? ("accepted" as const) : ("declined" as const),
  };
}

/** Kunde schickt seine Angaben. Im CRM ändert sich erst etwas, wenn sie bestätigt. */
export async function requestShareChange(db: SupabaseClient, booking: Booking, input: ShareValues): Promise<"sent" | "same"> {
  const { visible, pending } = await loadShare(db, booking);
  const fields: Partial<ShareValues> = {};
  for (const field of SHARE_FIELDS) {
    const value = cleanShared(input[field]);
    if (value !== cleanShared(visible[field])) fields[field] = value;
  }
  if (!Object.keys(fields).length) {
    if (pending) await remove(db, [pendingPath(booking.id)]);
    return "same";
  }
  if (pending && JSON.stringify(pending.fields) === JSON.stringify(fields)) return "same";
  await write(db, pendingPath(booking.id), { at: new Date().toISOString(), fields } satisfies Pending);
  return "sent";
}

/** Für die Buchung im Admin. */
export async function adminShareView(db: SupabaseClient, booking: Booking) {
  const { note, current, visible, hidden, pending } = await loadShare(db, booking, true);
  return { current, visible, hidden, pending, customer: note?.pseudonym ?? null, isNew: !note };
}

/**
 * Was noch fehlt, für den Hinweis in den Nachrichten mit dem Countdown-Link. Verborgene Texte zählen als eingetragen,
 * ebenso was er gerade zur Bestätigung geschickt hat. Wirft nie: Im Zweifel geht die Nachricht ohne Hinweis raus.
 */
export async function missingShareInfo(db: SupabaseClient, booking: Booking): Promise<MissingInfo> {
  try {
    const bucket = await store(db);
    const [pending, state] = await Promise.all([
      readStoredJson<Pending>(bucket, pendingPath(booking.id)),
      readStoredJson<State>(bucket, statePath(booking.id)),
    ]);
    const current = noteValues(await findNote(db, booking, state, true));
    return SHARE_FIELDS.filter((f) => !(current[f] || pending?.fields[f] || formText(booking.message, f)));
  } catch (error) {
    console.error("Fehlende Angaben nicht lesbar", error);
    return [];
  }
}

export async function missingShareInfoFor(db: SupabaseClient, bookingId: string): Promise<MissingInfo> {
  const { data } = await db.from("bookings").select("id, guest_name, guest_email, message").eq("id", bookingId).maybeSingle();
  return data ? missingShareInfo(db, data as unknown as Booking) : [];
}

export type ShareTodo = { id: string; guestName: string; at: string };

export async function listSharePending(db: SupabaseClient): Promise<ShareTodo[]> {
  const bucket = await appointmentStore(db, false);
  if (!bucket) return [];
  const { data, error } = await bucket.list("profile-pending", { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  if (error) throw new Error("Die Änderungswünsche konnten nicht geladen werden.");
  const ids = (data ?? []).filter((f) => f.name.endsWith(".json")).map((f) => f.name.replace(/\.json$/, ""));
  if (!ids.length) return [];
  const { data: rows, error: rowError } = await db.from("bookings").select("id, guest_name").in("id", ids).in("status", ["confirmed", "waiting_deposit"]);
  if (rowError) throw new Error(rowError.message);
  const at = new Map((data ?? []).map((f) => [f.name.replace(/\.json$/, ""), String(f.updated_at ?? f.created_at ?? "")]));
  return (rows ?? []).map((r: any) => ({ id: r.id, guestName: String(r.guest_name ?? ""), at: at.get(r.id) ?? "" }));
}

/**
 * Sie bestätigt (oder gibt frei): Text im CRM speichern und für den Kunden sichtbar machen.
 * War der alte Text noch nicht für ihn freigegeben, wandert er in ihre private Notiz, damit nichts verloren geht.
 */
export async function saveShare(db: SupabaseClient, booking: Booking, input: Partial<ShareValues>, decides: boolean) {
  const share = await loadShare(db, booking, true);
  const fields = SHARE_FIELDS.filter((f) => input[f] !== undefined);
  const next: Partial<ShareValues> = {};
  for (const f of fields) next[f] = cleanShared(input[f]);

  const split = splitCustomerAdminNote(share.note?.admin_note);
  const extras = splitCustomerProfileExtras(split.adminNote);
  const kept = fields
    .filter((f) => share.hidden.includes(f) && share.current[f] && cleanShared(share.current[f]) !== next[f])
    .map((f) => `Bisher bei ${SHARE_LABEL[f]} (nur für dich):\n${share.current[f]}`);
  const after = { ...share.current, ...next };
  const wishes = next.vorlieben !== undefined
    ? addDetectedWishes(extras.wuensche, after.vorlieben, share.current.vorlieben, after.tabus)
    : extras.wuensche;
  const hasColumn = Boolean(share.note && "safeword" in share.note);
  const payload: Record<string, string | null> = {
    vorlieben: after.vorlieben || null,
    tabus: after.tabus || null,
    admin_note: combineCustomerAdminNote(
      combineCustomerProfileExtras([extras.note, ...kept].filter(Boolean).join("\n\n"), extras.gesundheit, hasColumn ? extras.safeword : after.safeword, extras.pseudonyme, extras.utensilien, wishes),
      split.specialRules,
    ),
    ...(hasColumn ? { safeword: after.safeword || null } : {}),
  };

  let noteId = share.note?.id ?? null;
  if (noteId) {
    const { error } = await db.from("customer_notes").update(payload as any).eq("id", noteId);
    if (error) throw new Error(error.message);
  } else {
    const email = booking.guest_email?.trim().toLowerCase();
    if (!email) throw new Error("Bei diesem Termin fehlt die E-Mail oder Kennung des Kunden.");
    const { data, error } = await db.from("customer_notes").insert({ email, pseudonym: booking.guest_name?.trim() || null, ...payload } as any).select("id").single();
    if (error) throw new Error(error.message);
    noteId = (data as any).id as string;
  }
  await release(db, noteId!, next);

  // Auch im Buchungstext, sonst holt ein späterer Abgleich die alten Angaben zurück.
  // Das gilt für alle kommenden Termine dieses Kunden.
  const { data: others } = booking.guest_email?.trim()
    ? await db.from("bookings").select("id, message").ilike("guest_email", like(booking.guest_email)).gt("requested_start", new Date().toISOString()).neq("id", booking.id)
    : { data: [] };
  for (const row of [{ id: booking.id, message: booking.message ?? null }, ...((others ?? []) as { id: string; message: string | null }[])]) {
    let message = row.message ?? "";
    for (const f of fields) message = replaceFormSection(message, f, next[f]!);
    if (!message || message === row.message || message.length > 2000) continue;
    const { error } = await db.from("bookings").update({ message }).eq("id", row.id);
    if (error) console.error("Buchungstext konnte nicht angepasst werden", error);
  }
  if (decides) await remove(db, [pendingPath(booking.id)]);
  await write(db, statePath(booking.id), { at: new Date().toISOString(), accepted: decides ? true : share.state?.accepted ?? null, noteId } satisfies State);
}

export async function declineShare(db: SupabaseClient, booking: Booking) {
  const state = await readStoredJson<State>(await store(db), statePath(booking.id));
  await write(db, statePath(booking.id), { at: new Date().toISOString(), accepted: false, noteId: state?.noteId ?? null } satisfies State);
  await remove(db, [pendingPath(booking.id)]);
}
