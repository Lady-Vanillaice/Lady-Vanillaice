// Geschützter Austausch von Duo-Terminen MIT Kundendaten zwischen dem Admin von
// Jolie Berrie und diesem Admin. Nur mit persönlichem Schlüssel, Server zu Server.
import { PARTNER_KEYWORD, PARTNER_NAME, berlinDay, berlinTimeToMs } from "./partner-sync";
import { AMOUNT_HINT, AUTO_MESSAGE, AUTO_NAME, AUTO_NOTE, checkAppointmentTime, insertAppointment, when, type AppointmentDetails } from "./partner-sync.server";
import type { PartnerAppointmentInput } from "./partner-api.schema";
import { collectCustomerInfo } from "./partner-customer-info";
import { rememberCustomerProfile } from "./remember-customer-profile";
import { parseSessionType, setSessionTypeInNote } from "./session-type";

const ID_LABEL = "Jolie-Termin-ID:";
const ID_RE = /^Jolie-Termin-ID:\s*([A-Za-z0-9_-]+)\s*$/m;
const isInternalMail = (email?: string | null) => !email || /@intern\.local$/i.test(email);
const validMail = (email?: string | null) =>
  email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email.toLowerCase() : null;
// Datenbank-Regel: 6 bis 40 Zeichen.
const validPhone = (phone?: string | null) => (phone && phone.length >= 6 && phone.length <= 40 ? phone : null);

type BookingRow = {
  id: string; guest_name: string; guest_email: string; guest_phone: string | null; message: string | null;
  admin_note: string | null; requested_start: string | null; duration_minutes: number | null; status: string;
};
const BOOKING_COLUMNS = "id, guest_name, guest_email, guest_phone, message, admin_note, requested_start, duration_minutes, status";

function toDetails(input: PartnerAppointmentInput): AppointmentDetails {
  // Safeword und Tabus zuerst: Die Datenbank erlaubt 2000 Zeichen, gekürzt wird hinten.
  const sections = [
    input.safeword ? `Safeword:\n${input.safeword}` : null,
    input.tabus ? `Tabus & Grenzen:\n${input.tabus}` : null,
    input.gesundheit ? `Gesundheitliche Hinweise:\n${input.gesundheit}` : null,
    input.vorlieben ? `Vorlieben & Wünsche:\n${input.vorlieben}` : null,
    input.wuensche ? `Spezielle Wünsche:\n${input.wuensche}` : null,
  ];
  const message = [
    "Quelle: Kollegin",
    input.whatsapp ? `Kontakt: ${input.whatsapp}` : null,
    ...sections,
    input.nachricht ? `Nachricht:\n${input.nachricht}` : null,
    "—\nAutomatisch von Jolie übernommen.",
  ].filter(Boolean).join("\n\n").slice(0, 2000);
  const note = [
    ...sections,
    input.nachricht ? `Weitere Notiz:\n${input.nachricht}` : null,
    AMOUNT_HINT,
    `${ID_LABEL} ${input.id}`,
  ].filter(Boolean).join("\n\n");
  return {
    guest_name: input.name ?? AUTO_NAME,
    guest_email: validMail(input.email) ?? `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`,
    guest_phone: validPhone(input.whatsapp),
    message,
    admin_note: note,
    location: input.ort,
  };
}

const remember = (db: any, input: PartnerAppointmentInput, email: string, name: string) =>
  rememberCustomerProfile(db, {
    // Ohne Namen nicht unter „Kunde von Jolie“ suchen, sonst würden verschiedene Gäste vermischt.
    email, name: name === AUTO_NAME ? null : name, vorlieben: [input.vorlieben, input.wuensche].filter(Boolean).join("\n") || null, tabus: input.tabus, gesundheit: input.gesundheit,
    safeword: input.safeword, mode: "merge", dateLabel: input.datum.split("-").reverse().join("."),
  });

/** Ergänzt einen vorhandenen Termin. Von Hand Eingetragenes wird nie überschrieben. */
async function enrichBooking(db: any, booking: BookingRow, input: PartnerAppointmentInput) {
  const details = toDetails(input);
  const note = booking.admin_note ?? "";
  const mail = validMail(input.email);
  const autoBooking = booking.guest_name === AUTO_NAME;
  // Nur Texte ersetzen, die noch genau so dastehen, wie der Abgleich sie geschrieben hat.
  const untouchedNote = autoBooking && note === AUTO_NOTE;
  const fillMail = autoBooking && isInternalMail(booking.guest_email) && mail;
  const extra = [
    isInternalMail(booking.guest_email) && mail && !fillMail && !note.includes(mail) ? `E-Mail (von Jolie): ${mail}` : null,
    ID_RE.test(note) ? null : `${ID_LABEL} ${input.id}`,
  ].filter(Boolean);
  const update: Record<string, unknown> = {
    ...(autoBooking && input.name ? { guest_name: input.name } : {}),
    ...(fillMail ? { guest_email: mail } : {}),
    ...(!booking.guest_phone && details.guest_phone ? { guest_phone: details.guest_phone } : {}),
    ...(autoBooking && booking.message === AUTO_MESSAGE ? { message: details.message } : {}),
    ...(untouchedNote
      ? { admin_note: setSessionTypeInNote(details.admin_note, { isDuo: true, partner: PARTNER_NAME }) }
      : extra.length ? { admin_note: [note, ...extra].filter(Boolean).join("\n\n") } : {}),
  };
  if (Object.keys(update).length) {
    const { error } = await db.from("bookings").update(update).eq("id", booking.id);
    if (error) throw new Error(error.message);
  }
  await remember(db, input, String(update.guest_email ?? booking.guest_email), String(update.guest_name ?? booking.guest_name));
}

export async function receivePartnerAppointment(db: any, input: PartnerAppointmentInput) {
  const { sendAdminPush } = await import("./push-notifications.server");
  const [h = 0, m = 0] = input.uhrzeit.split(":").map(Number);
  const startMs = berlinTimeToMs(input.datum, h + m / 60);
  const endMs = startMs + input.dauer_minuten * 60_000;

  const { data: linkedRows, error } = await db
    .from("bookings").select(BOOKING_COLUMNS)
    .like("admin_note", `%${ID_LABEL} ${input.id.replace(/_/g, "\\_")}%`)
    .limit(20);
  if (error) throw new Error(error.message);
  const linked = ((linkedRows ?? []) as BookingRow[]).find((row) => row.admin_note?.match(ID_RE)?.[1] === input.id) ?? null;
  const url = linked ? `/admin/buchung/${linked.id}` : "/admin/terminplan";

  if (input.status === "abgesagt") {
    // Nie automatisch löschen, die Chefin entscheidet selbst.
    if (linked && linked.status === "confirmed") {
      await sendAdminPush({
        title: "Jolie hat einen Duo-Termin abgesagt",
        body: `${linked.guest_name} · ${when(startMs)}. Bitte prüfen und bei dir absagen.`,
        url, tag: `partner-api-${input.id}`,
      });
    }
    return { ergebnis: "absage_gemeldet" as const };
  }
  if (startMs <= Date.now()) return { ergebnis: "vergangen" as const };

  if (linked) {
    if (linked.status !== "confirmed") return { ergebnis: "bereits_abgesagt" as const };
    const sameTime = new Date(linked.requested_start ?? 0).getTime() === startMs && linked.duration_minutes === input.dauer_minuten;
    if (!sameTime) {
      await sendAdminPush({
        title: "Jolie hat einen Duo-Termin verschoben",
        body: `${linked.guest_name} · neu: ${when(startMs)}, ${input.dauer_minuten} Min. Bitte bei dir anpassen.`,
        url, tag: `partner-api-${input.id}`,
      });
      return { ergebnis: "verschiebung_gemeldet" as const };
    }
    await enrichBooking(db, linked, input);
    return { ergebnis: "aktualisiert" as const };
  }

  const { loadHiddenDuoNames } = await import("./hidden-duo-names.server");
  const { open, same, free } = await checkAppointmentTime(db, { startMs, endMs }, await loadHiddenDuoNames());
  if (same) {
    const { data: rows, error: sameErr } = await db
      .from("bookings").select(BOOKING_COLUMNS).eq("slot_id", same.id).eq("status", "confirmed").limit(2);
    if (sameErr) throw new Error(sameErr.message);
    const booking = (rows as BookingRow[] | null)?.length === 1 ? (rows as BookingRow[])[0]! : null;
    const sameGuest = booking && (booking.guest_name === AUTO_NAME || !input.name ||
      booking.guest_name.toLowerCase().includes(input.name.toLowerCase()) || input.name.toLowerCase().includes(booking.guest_name.toLowerCase()));
    if (booking && sameGuest) {
      await enrichBooking(db, booking, input);
      return { ergebnis: "aktualisiert" as const };
    }
  }
  if (!free) {
    await sendAdminPush({
      title: "Jolie hat einen Duo-Termin",
      body: `${input.name ?? "Kunde"} · ${when(startMs)} passt nicht zu deinem Kalender (dort steht schon etwas anderes). Bitte prüfen.`,
      url: "/admin/terminplan", tag: `partner-api-${input.id}`,
    });
    return { ergebnis: "konflikt" as const };
  }
  const details = toDetails(input);
  const bookingId = await insertAppointment(db, { startMs, endMs }, open, details);
  await remember(db, input, details.guest_email, details.guest_name);
  await sendAdminPush({
    title: "Neuer Duo-Termin von Jolie",
    body: `${details.guest_name} · ${when(startMs)} ist eingetragen. Bitte Betrag und Anzahlung ergänzen.`,
    url: `/admin/buchung/${bookingId}`, tag: `partner-api-${input.id}`,
  });
  return { ergebnis: "eingetragen" as const };
}

/** Kommende Duo-Termine mit Jolie samt allen Kundenangaben, ohne Beträge und interne Vermerke. */
export async function listPartnerAppointments(db: any) {
  const { data, error } = await db
    .from("bookings")
    .select(`${BOOKING_COLUMNS}, availability_slots(is_duo, duo_partner, location)`)
    .eq("status", "confirmed")
    .gte("requested_start", new Date().toISOString())
    .order("requested_start", { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  const { loadHiddenDuoNames } = await import("./hidden-duo-names.server");
  const { realLocation } = await import("./slot-location");
  const hidden = await loadHiddenDuoNames();

  const rows = ((data ?? []) as Array<BookingRow & { availability_slots: any }>).flatMap((b) => {
    const slot = Array.isArray(b.availability_slots) ? b.availability_slots[0] : b.availability_slots;
    const type = parseSessionType(b.admin_note) ?? { isDuo: Boolean(slot?.is_duo), partner: slot?.duo_partner ?? null };
    const startMs = new Date(b.requested_start!).getTime();
    const partner = type.partner?.replace("OPTIONAL_DUO::", "").trim() || hidden[berlinDay(startMs)] || "";
    if (!type.isDuo || !partner.toLowerCase().includes(PARTNER_KEYWORD)) return [];
    return [{ b, slot, startMs }];
  });
  // Kundenprofil und ältere Termine dazuholen. Über den Namen nur bei vollem Namen
  // (Vor- und Nachname), damit nie die Angaben eines anderen Kunden mitgehen.
  // „*“ statt einzelner Spalten: Eine fehlende Spalte darf den Abruf nicht stoppen.
  const key = (value?: string | null) => (value ?? "").trim().toLocaleLowerCase("de-DE");
  const isFullName = (name?: string | null) => (name ?? "").trim().split(/\s+/).length >= 2;
  const escapeLike = (value: string) => value.replace(/[%_\\]/g, "\\$&");
  const emails = [...new Set(rows.map(({ b }) => key(b.guest_email)))];
  const names = [...new Set(rows.map(({ b }) => b.guest_name.trim()).filter(isFullName))];
  const load = async (table: string, emailColumn: string, nameColumn: string) => {
    const results = await Promise.all([
      ...(emails.length ? [db.from(table).select("*").in(emailColumn, emails).limit(500)] : []),
      ...names.map((name) => db.from(table).select("*").ilike(nameColumn, escapeLike(name)).limit(50)),
    ]);
    const found = new Map<string, any>();
    for (const result of results) {
      if (result.error) throw new Error(result.error.message);
      for (const row of result.data ?? []) found.set(row.id, row);
    }
    return [...found.values()];
  };
  const profiles = await load("customer_notes", "email", "pseudonym");
  const history = (await load("bookings", "guest_email", "guest_name"))
    .sort((a, b) => String(b.requested_start ?? b.created_at ?? "").localeCompare(String(a.requested_start ?? a.created_at ?? "")));

  return rows.map(({ b, slot, startMs }) => {
    const sameName = (name?: string | null) => isFullName(b.guest_name) && key(name) === key(b.guest_name);
    const profile = profiles.find((row) => key(row.email) === key(b.guest_email)) ?? profiles.find((row) => sameName(row.pseudonym));
    const older = history.filter((row) => row.id !== b.id && (key(row.guest_email) === key(b.guest_email) || sameName(row.guest_name)));
    const mail = [b.guest_email, profile?.email, ...older.map((row) => row.guest_email)].find((value) => !isInternalMail(value));
    const phone = [b, ...older].map((row) => row.guest_phone || row.message?.match(/^(?:Kontakt|WhatsApp):[ \t]*(.+)$/m)?.[1]?.trim());
    return {
      id: b.id,
      jolie_id: b.admin_note?.match(ID_RE)?.[1] ?? null,
      datum: berlinDay(startMs),
      uhrzeit: new Date(startMs).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }),
      dauer_minuten: b.duration_minutes,
      ort: realLocation(slot?.location) ?? null,
      name: b.guest_name,
      email: mail ?? null,
      whatsapp: phone[0] || profile?.phone || phone.find(Boolean) || null,
      ...collectCustomerInfo(b, profile, older),
    };
  });
}
