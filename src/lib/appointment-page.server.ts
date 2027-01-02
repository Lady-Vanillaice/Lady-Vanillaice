import { parseSessionType } from "./session-type";
/**
 * Termin-Seite für Kunden (/termin/<Code>): Countdown, Ort, Aufgaben, Zusage, Chat.
 * Alles liegt im privaten Speicher "private-appointments" (keine neuen Datenbank-Spalten):
 *   booking/<Buchungs-ID>.json  = Zustand der Seite (Zusage, abgehakte Aufgaben, Chat)
 *   token/<Code>.json           = Zuordnung geheimer Code → Buchung
 * Termin, Ort und Beträge werden immer frisch aus der Buchung gelesen.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDaysToKey, berlinDayKey } from "./berlin-day";
import { realLocation } from "./slot-location";
import { activeCancel, bookingMoney, cancelDue, currentOutcome, type SelfCancel } from "./appointment-cancel.server";
import { creditUntil, fullPriceApplies } from "./cancellation-rules";

const BUCKET = "private-appointments";
const SITE = "https://www.lady-vanillaice.com";

export const APPOINTMENT_TOKEN_RE = /^[a-f0-9]{24}$/;

export type AppointmentPage = {
  bookingId: string;
  token: string;
  /** Wann der Kunde zugesagt hat und für welche Startzeit (nach Umplanen zählt sie nicht mehr). */
  confirmedAt: string | null;
  confirmedStart: string | null;
  /** Abgehakte Aufgaben: Aufgabe → Zeitpunkt */
  done: Record<string, string>;
  shower: "home" | "studio" | null;
  /** Eigene Zusatz-Aufgaben für diesen Kunden */
  extraTasks: { id: string; text: string }[];
  chatId: string | null;
  /** Kunde ohne E-Mail: Startzeit, für die der Countdown-Link per WhatsApp verschickt wurde. */
  linkSentStart?: string | null;
  /** Der Kunde hat auf der Seite selbst storniert (Regeln: appointment-cancel.server.ts). */
  selfCancel?: SelfCancel | null;
};

const isMissing = (error: any) =>
  Boolean(error) && (["404", "400"].includes(String(error.statusCode ?? error.status ?? "")) ||
    ["NoSuchBucket", "NoSuchKey"].includes(error.code ?? "") ||
    /not found/i.test(error.message ?? ""));

export async function appointmentStore(db: SupabaseClient, create: boolean) {
  let result = await db.storage.getBucket(BUCKET);
  if (isMissing(result.error)) {
    if (!create) return null;
    await db.storage.createBucket(BUCKET, { public: false });
    result = await db.storage.getBucket(BUCKET);
  }
  if (result.error || !result.data || result.data.public !== false) {
    throw new Error("Der geschützte Speicher für Termin-Seiten ist nicht verfügbar.");
  }
  return db.storage.from(BUCKET);
}

type Store = NonNullable<Awaited<ReturnType<typeof appointmentStore>>>;

export async function readStoredJson<T>(bucket: Store, path: string): Promise<T | null> {
  const { data, error } = await bucket.download(path);
  if (error || !data) {
    if (!error || isMissing(error) || !(error as any).message || (error as any).name === "StorageUnknownError") return null;
    throw new Error("Die Termin-Seite konnte nicht geladen werden.");
  }
  return JSON.parse(await data.text()) as T;
}

const json = { contentType: "application/json", cacheControl: "0" };

/** Lädt die Termin-Seite einer Buchung und legt sie beim ersten Mal an. */
export async function ensureAppointmentPage(db: SupabaseClient, bookingId: string): Promise<AppointmentPage> {
  const bucket = await appointmentStore(db, true);
  if (!bucket) throw new Error("Speicher nicht verfügbar.");
  const path = `booking/${bookingId}.json`;
  const existing = await readStoredJson<AppointmentPage>(bucket, path);
  if (existing) return existing;

  const token = crypto.randomUUID().replace(/-/g, "").slice(0, 12) + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const page: AppointmentPage = {
    bookingId, token, confirmedAt: null, confirmedStart: null, done: {}, shower: null, extraTasks: [], chatId: null,
  };
  const tokenSaved = await bucket.upload(`token/${token}.json`, JSON.stringify({ bookingId }), { ...json, upsert: true });
  if (tokenSaved.error) throw new Error("Die Termin-Seite konnte nicht angelegt werden.");
  // Ohne Überschreiben: Hat eine andere Anfrage die Seite gerade angelegt, gilt deren Code.
  const saved = await bucket.upload(path, JSON.stringify(page), { ...json, upsert: false });
  if (saved.error) {
    const other = await readStoredJson<AppointmentPage>(bucket, path);
    if (!other) throw new Error("Die Termin-Seite konnte nicht angelegt werden.");
    await bucket.remove([`token/${token}.json`]);
    return other;
  }
  return page;
}

export async function findAppointmentPage(db: SupabaseClient, token: string): Promise<AppointmentPage | null> {
  if (!APPOINTMENT_TOKEN_RE.test(token)) return null;
  const bucket = await appointmentStore(db, false);
  if (!bucket) return null;
  const ref = await readStoredJson<{ bookingId: string }>(bucket, `token/${token}.json`);
  if (!ref?.bookingId) return null;
  const page = await readStoredJson<AppointmentPage>(bucket, `booking/${ref.bookingId}.json`);
  return page && page.token === token ? page : null;
}

export async function saveAppointmentPage(db: SupabaseClient, page: AppointmentPage) {
  const bucket = await appointmentStore(db, true);
  const { error } = await bucket!.upload(`booking/${page.bookingId}.json`, JSON.stringify(page), { ...json, upsert: true });
  if (error) throw new Error("Das konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}

/** Beim Löschen einer Buchung: Seite und Chat dazu entfernen. */
export async function deleteAppointmentPage(db: SupabaseClient, bookingId: string) {
  const bucket = await appointmentStore(db, false);
  if (!bucket) return;
  const page = await readStoredJson<AppointmentPage>(bucket, `booking/${bookingId}.json`);
  if (!page) return;
  if (page.chatId) {
    const { chatBucket, deleteChat } = await import("./chat.server");
    const chats = await chatBucket(db);
    if (chats) await deleteChat(chats, page.chatId);
  }
  await bucket.remove([`token/${page.token}.json`, `booking/${bookingId}.json`, ...["pending", "state", "edited"].map((kind) => `profile-${kind}/${bookingId}.json`)]);
  await bucket.remove([`cancelled/${bookingId}.json`]);
}

export const appointmentUrl = (token: string) => `${SITE}/termin/${token}`;

const BOOKING_COLUMNS =
  "id, guest_name, guest_email, guest_phone, message, admin_note, status, requested_start, duration, duration_minutes, anzahlung, anzahlung_paid, anzahlung_method, deposit_exemption_reason, bar, cash_received_at, fully_paid, restzahlung_method, studio_override, studio_address_override, created_at, slot_id, availability_slots(starts_at, ends_at, location, location_address, is_duo)";

export async function loadAppointmentBooking(db: SupabaseClient, bookingId: string): Promise<any | null> {
  const { data, error } = await db.from("bookings").select(BOOKING_COLUMNS).eq("id", bookingId).maybeSingle();
  if (error) throw new Error("Der Termin konnte nicht geladen werden.");
  if (!data) return null;
  const slot = (data as any).availability_slots;
  return { ...(data as any), slot: Array.isArray(slot) ? slot[0] ?? null : slot ?? null };
}

export const bookingStart = (booking: any): string | null => booking?.requested_start ?? booking?.slot?.starts_at ?? null;

/** Link für E-Mails. Gibt es noch keinen festen/reservierten Termin (oder klappt etwas nicht), bleibt er weg. */
export async function appointmentUrlFor(db: SupabaseClient, bookingId: string): Promise<string | undefined> {
  try {
    const booking = await loadAppointmentBooking(db, bookingId);
    if (!booking || !bookingStart(booking) || !["confirmed", "waiting_deposit"].includes(booking.status)) return undefined;
    return appointmentUrl((await ensureAppointmentPage(db, bookingId)).token);
  } catch (error) {
    console.error("Termin-Link konnte nicht erstellt werden", error);
    return undefined;
  }
}

/** Wurde der Countdown-Link für die aktuelle Startzeit schon von Hand geschickt? */
export const linkSent = (page: AppointmentPage, start: string | null) =>
  Boolean(start && page.linkSentStart && new Date(page.linkSentStart).getTime() === new Date(start).getTime());

export type AppointmentTask = {
  id: string;
  kind: "deposit" | "confirm" | "envelope" | "shower" | "extra";
  text?: string;
  amount?: number | null;
  /** Offene Anzahlung: Link zu PayPal. payOpen = den Betrag trägt der Kunde dort selbst ein. */
  payUrl?: string;
  payOpen?: boolean;
  done: boolean;
};

/** Alles, was auf der Termin-Seite steht. */
export async function buildAppointmentView(db: SupabaseClient, page: AppointmentPage, booking: any, now = new Date()) {
  const start = bookingStart(booking);
  const minutes = Number(booking.duration_minutes ?? 0) || null;
  const end = start && minutes ? new Date(new Date(start).getTime() + minutes * 60_000).toISOString() : null;
  const isPast = Boolean(start) && now.getTime() > new Date(end ?? start!).getTime() + (end ? 0 : 3 * 3_600_000);

  const deposit = Number(booking.anzahlung ?? 0);
  const rest = Number(booking.bar ?? 0);
  const depositOpen = booking.status === "waiting_deposit" || (deposit > 0 && !booking.anzahlung_paid && !booking.deposit_exemption_reason);

  const phase: "fixed" | "reserved" | "past" | "cancelled" | "open" =
    ["declined", "cancelled"].includes(booking.status) ? "cancelled"
      : !start || !["confirmed", "waiting_deposit"].includes(booking.status) ? "open"
        : isPast ? "past"
          : depositOpen ? "reserved" : "fixed";

  // Ort und Adresse erst, wenn der Termin wirklich fest ist.
  let place: { name: string | null; address: string | null; private: boolean; arrival: { de: string[]; en: string[] } | null } | null = null;
  if (phase === "fixed") {
    let isPrivate = false;
    try {
      const { privateLocationBucket, readPrivateLocation } = await import("./private-booking-location.server");
      const bucket = await privateLocationBucket(db);
      isPrivate = bucket ? (await readPrivateLocation(bucket, booking.id))?.mode === "private" : false;
    } catch (error) {
      // Im Zweifel keine Adresse zeigen.
      console.error("Termin-Seite: Terminort nicht lesbar", error);
      isPrivate = true;
    }
    place = isPrivate
      ? { name: null, address: null, private: true, arrival: null }
      : {
          name: booking.studio_override?.trim() || realLocation(booking.slot?.location)?.trim() || null,
          address: booking.studio_address_override?.trim() || booking.slot?.location_address?.trim() || null,
          private: false,
          arrival: (await import("./arrival.server")).arrivalForPlace(booking),
        };
  }

  const confirmed = Boolean(page.confirmedAt && start && page.confirmedStart && new Date(page.confirmedStart).getTime() === new Date(start).getTime());
  const confirmFrom = start ? addDaysToKey(berlinDayKey(start), -1) : null;
  const canConfirm = phase === "fixed" && !confirmed && Boolean(confirmFrom && berlinDayKey(now) >= confirmFrom);

  const noDeposit = Boolean(booking.deposit_exemption_reason) || deposit === 0;
  const restMethod = String(booking.restzahlung_method ?? (noDeposit ? booking.anzahlung_method : "") ?? "").trim();
  const restInCash = !restMethod || /bar|cash/i.test(restMethod);
  const restPaid = Boolean(booking.cash_received_at || booking.fully_paid) || (deposit > 0 && rest === 0);

  const tasks: AppointmentTask[] = [];
  if (phase === "fixed" || phase === "reserved") {
    if (deposit > 0 && !booking.deposit_exemption_reason) {
      // Bei Duo kann die Anzahlung geteilt sein, der richtige Betrag steht nur in ihrer Nachricht. Dann ohne Betrag.
      const isDuo = parseSessionType(booking.admin_note)?.isDuo ?? Boolean(booking.slot?.is_duo);
      const payUrl = depositOpen ? await (await import("./payment-link.server")).paymentLinkFor(booking.id, isDuo ? null : deposit) : undefined;
      tasks.push({ id: "deposit", kind: "deposit", amount: deposit, payUrl, payOpen: isDuo, done: !depositOpen });
    }
    if (!restPaid && restInCash) {
      tasks.push({ id: "envelope", kind: "envelope", amount: rest > 0 ? rest : null, done: Boolean(page.done.envelope) });
    }
    tasks.push({ id: "shower", kind: "shower", done: Boolean(page.shower) });
    for (const extra of page.extraTasks) tasks.push({ id: extra.id, kind: "extra", text: extra.text, done: Boolean(page.done[extra.id]) });
    tasks.push({ id: "confirm", kind: "confirm", done: confirmed });
  }

  const money = bookingMoney(booking);
  const cancelled = activeCancel(page, booking);
  const due = cancelDue(cancelled, booking);
  const isDuoSession = parseSessionType(booking.admin_note)?.isDuo ?? Boolean(booking.slot?.is_duo);

  return {
    /** Was bezahlt ist und was noch offen ist. Ohne eingetragene Preise bleibt die Übersicht weg. */
    payment: (phase === "fixed" || phase === "reserved") && money.total > 0
      ? { ...money, restInCash, noDeposit: deposit === 0 || Boolean(booking.deposit_exemption_reason) }
      : null,
    /** Selbst stornieren: geht bis zum Beginn. creditUntil nur bei festem Termin, sonst verrät es die Uhrzeit. */
    cancel: start && (phase === "fixed" || phase === "reserved") && now.getTime() < new Date(start).getTime()
      ? {
          outcome: currentOutcome(page, booking, depositOpen, now),
          creditUntil: phase === "fixed" ? creditUntil(start) : null,
          creditUsed: page.selfCancel?.outcome === "credit",
          fullPrice: fullPriceApplies(booking.created_at),
          paid: money.paid,
          restPaid: money.restPaid,
          due: money.restPaid ? 0 : money.rest,
        }
      : null,
    cancelled: cancelled && {
      outcome: cancelled.outcome,
      at: cancelled.at,
      day: berlinDayKey(cancelled.start),
      total: money.total,
      paid: money.paid,
      restPaid: money.restPaid,
      due,
      // Bei Duo ist ihr Anteil nicht gespeichert, dann trägt der Kunde den Betrag selbst ein.
      payUrl: due > 0 ? await (await import("./payment-link.server")).paymentLinkFor(booking.id, isDuoSession ? null : due, "rest") : undefined,
      payOpen: isDuoSession,
    },
    guestName: String(booking.guest_name ?? ""),
    /** Custom Content ohne Termin: Preis und Zahlung laufen über den Chat. */
    custom: booking.duration === "Custom Content" ? (booking.anzahlung_paid ? "paid" as const : "open" as const) : null,
    phase,
    start: phase === "cancelled" || phase === "open" ? null : start,
    end: phase === "cancelled" || phase === "open" ? null : end,
    minutes,
    durationText: (booking.duration as string | null) ?? null,
    isDuo: parseSessionType(booking.admin_note)?.isDuo ?? Boolean(booking.slot?.is_duo),
    place,
    tasks,
    shower: page.shower,
    confirmed,
    confirmedAt: confirmed ? page.confirmedAt : null,
    confirmFrom,
    canConfirm,
  };
}
