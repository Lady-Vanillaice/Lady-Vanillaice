// Geschützter Austausch von Duo-Terminen MIT Kundendaten zwischen dem Admin von
// Jolie Berrie und diesem Admin. Nur mit persönlichem Schlüssel, Server zu Server.
import { AUTO_NAME, CONFIRM_LINE, isAwaitingConfirmation, PARTNER_KEYWORD, PARTNER_NAME, berlinDay, berlinTimeToMs } from "./partner-sync";
import { AMOUNT_HINT, AUTO_MESSAGE, AUTO_NOTE, checkAppointmentTime, insertAppointment, when, type AppointmentDetails } from "./partner-sync.server";
import type { PartnerAppointmentInput } from "./partner-api.schema";
import { bestName, bookingPhone, findKnownCustomer, isInternalMail, loadCrm, onlyNew, type KnownCustomer } from "./partner-crm";
import { collectCustomerInfo } from "./partner-customer-info";
import { forgetPartnerSingle, rememberPartnerSingle } from "./partner-singles.server";
import { splitCustomerAdminNote, splitCustomerProfileExtras } from "./customer-special-rules";
import { rememberCustomerProfile, rememberProfileAfterRename } from "./remember-customer-profile";
import { parseSessionType, setSessionTypeInNote } from "./session-type";

const ID_LABEL = "Jolie-Termin-ID:";
const ID_RE = /^Jolie-Termin-ID:\s*([A-Za-z0-9_-]+)\s*$/m;
/** Kennung für einen Termin der Chefin, zu dem Jolies Seite nur Angaben ergänzt. */
const OWN_ID_RE = /^lv-([A-Za-z0-9-]+)$/;
const validMail = (email?: string | null) =>
  email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email.toLowerCase() : null;
// Datenbank-Regel: 6 bis 40 Zeichen.
const validPhone = (phone?: string | null) => (phone && phone.length >= 6 && phone.length <= 40 ? phone : null);

type BookingRow = {
  id: string; guest_name: string; guest_email: string; guest_phone: string | null; message: string | null;
  admin_note: string | null; requested_start: string | null; duration_minutes: number | null; status: string;
};
const BOOKING_COLUMNS = "id, guest_name, guest_email, guest_phone, message, admin_note, requested_start, duration_minutes, status";

/** „known“ ist derselbe Kunde im eigenen CRM: Name und Kontakt von dort, falls bei Jolie etwas fehlt. */
function toDetails(input: PartnerAppointmentInput, known: KnownCustomer | null): AppointmentDetails {
  const name = bestName(input.name, known?.name);
  const phone = input.whatsapp ?? known?.phone ?? null;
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
    phone ? `Kontakt: ${phone}` : null,
    ...sections,
    input.nachricht ? `Nachricht:\n${input.nachricht}` : null,
    "—\nAutomatisch von Jolie übernommen.",
  ].filter(Boolean).join("\n\n").slice(0, 2000);
  const note = [
    ...sections,
    input.nachricht ? `Weitere Notiz:\n${input.nachricht}` : null,
    input.name && name !== input.name ? `Name bei Jolie: ${input.name}` : null,
    AMOUNT_HINT,
    CONFIRM_LINE,
    OWN_ID_RE.test(input.id) ? null : `${ID_LABEL} ${input.id}`,
  ].filter(Boolean).join("\n\n");
  return {
    guest_name: name ?? AUTO_NAME,
    // Auch die interne Adresse aus dem CRM: So hängt der Termin am bestehenden Kundenprofil.
    guest_email: validMail(input.email) ?? known?.email ?? `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`,
    guest_phone: validPhone(phone),
    message,
    admin_note: note,
    location: input.ort,
  };
}

/** Angaben im Kundenprofil merken. Was dort schon steht, wird nicht noch einmal angehängt. */
const remember = (db: any, input: PartnerAppointmentInput, email: string, name: string, known: KnownCustomer | null) => {
  const note = known?.note;
  const extras = splitCustomerProfileExtras(splitCustomerAdminNote(note?.admin_note).adminNote);
  return rememberCustomerProfile(db, {
    email: note?.email ?? email,
    // Ohne Namen nicht unter „Kunde von Jolie“ suchen, sonst würden verschiedene Gäste vermischt.
    name: name === AUTO_NAME ? null : name,
    vorlieben: onlyNew([input.vorlieben, input.wuensche].filter(Boolean).join("\n\n"), [note?.vorlieben, extras.wuensche]),
    tabus: onlyNew(input.tabus, [note?.tabus]),
    gesundheit: onlyNew(input.gesundheit, [note?.gesundheit, extras.gesundheit]),
    safeword: onlyNew(input.safeword, [note?.safeword, extras.safeword]),
    mode: "merge", dateLabel: input.datum.split("-").reverse().join("."),
  });
};

/** Ergänzt einen vorhandenen Termin. Von Hand Eingetragenes wird nie überschrieben. */
async function enrichBooking(db: any, booking: BookingRow, input: PartnerAppointmentInput, known: KnownCustomer | null) {
  const details = toDetails(input, known);
  const note = booking.admin_note ?? "";
  const mail = validMail(input.email);
  const autoBooking = booking.guest_name === AUTO_NAME;
  // Nur Texte ersetzen, die noch genau so dastehen, wie der Abgleich sie geschrieben hat.
  const untouchedNote = autoBooking && note === AUTO_NOTE;
  const fillMail = autoBooking && isInternalMail(booking.guest_email) && (mail ?? known?.email);
  const extra = [
    isInternalMail(booking.guest_email) && mail && !fillMail && !note.includes(mail) ? `E-Mail (von Jolie): ${mail}` : null,
    ID_RE.test(note) || OWN_ID_RE.test(input.id) ? null : `${ID_LABEL} ${input.id}`,
  ].filter(Boolean);
  const update: Record<string, unknown> = {
    ...(autoBooking && details.guest_name !== AUTO_NAME ? { guest_name: details.guest_name } : {}),
    ...(fillMail ? { guest_email: fillMail } : {}),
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
  const name = String(update.guest_name ?? booking.guest_name);
  await remember(db, input, String(update.guest_email ?? booking.guest_email), name, known);
  return { ergebnis: "aktualisiert" as const, name_fehlt: name === AUTO_NAME };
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
  let linked = ((linkedRows ?? []) as BookingRow[]).find((row) => row.admin_note?.match(ID_RE)?.[1] === input.id) ?? null;
  // „lv-…“: Jolie ergänzt Angaben zu einem Termin von hier. Nur bei gemeinsamen Terminen, nie neu anlegen.
  const ownId = input.id.match(OWN_ID_RE)?.[1];
  if (ownId) {
    if (!(await listPartnerAppointments(db)).some((row) => row.id === ownId)) return { ergebnis: "unbekannt" as const };
    const { data: ownRows, error: ownErr } = await db.from("bookings").select(BOOKING_COLUMNS).eq("id", ownId).limit(1);
    if (ownErr) throw new Error(ownErr.message);
    linked = (ownRows as BookingRow[] | null)?.[0] ?? null;
    if (!linked) return { ergebnis: "unbekannt" as const };
  }

  if (input.art === "single") {
    // Jolies eigener Termin: nur die Uhrzeit merken, Kundendaten werden nicht gespeichert.
    await rememberPartnerSingle(db, input);
    if (linked && linked.status === "confirmed") {
      await sendAdminPush({
        title: "Jolie macht aus eurem Duo einen Single-Termin",
        body: `${linked.guest_name} · ${when(startMs)}. Bitte prüfen und bei dir ändern.`,
        url: `/admin/buchung/${linked.id}`, tag: `partner-api-${input.id}`,
      });
    }
    return { ergebnis: "single_gemerkt" as const };
  }
  await forgetPartnerSingle(db, input.id);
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

  // Im eigenen CRM nachsehen, ob der Kunde schon bekannt ist (Wunsch der Chefin, 25.12.2026).
  const crm = await loadCrm(db);
  const findKnown = (from: typeof crm, booking?: BookingRow) =>
    findKnownCustomer(from, { name: input.name, email: validMail(input.email), phone: input.whatsapp }, booking?.id) ??
    // Sonst über den eigenen Eintrag, wenn dort schon ein Name steht.
    (booking && booking.guest_name !== AUTO_NAME
      ? findKnownCustomer(from, { name: booking.guest_name, email: booking.guest_email, phone: bookingPhone(booking) })
      : null);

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
    return enrichBooking(db, linked, input, findKnown(crm, linked));
  }

  const { loadHiddenDuoNames } = await import("./hidden-duo-names.server");
  const { open, same, free } = await checkAppointmentTime(db, { startMs, endMs }, await loadHiddenDuoNames());
  if (same) {
    const { data: rows, error: sameErr } = await db
      .from("bookings").select(BOOKING_COLUMNS).eq("slot_id", same.id).eq("status", "confirmed").limit(2);
    if (sameErr) throw new Error(sameErr.message);
    const booking = (rows as BookingRow[] | null)?.length === 1 ? (rows as BookingRow[])[0]! : null;
    const known = booking && findKnown(crm);
    const similar = (name?: string | null) => Boolean(booking && name &&
      (booking.guest_name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(booking.guest_name.toLowerCase())));
    const sameGuest = booking && (booking.guest_name === AUTO_NAME || !input.name || similar(input.name) || similar(known?.name) ||
      Boolean(known?.bookings.some((row) => row.id === booking.id)));
    if (booking && sameGuest) return enrichBooking(db, booking, input, findKnown(crm, booking));
  }
  if (!free) {
    await sendAdminPush({
      title: "Jolie hat einen Duo-Termin",
      body: `${input.name ?? "Kunde"} · ${when(startMs)} passt nicht zu deinem Kalender (dort steht schon etwas anderes). Bitte prüfen.`,
      url: "/admin/terminplan", tag: `partner-api-${input.id}`,
    });
    return { ergebnis: "konflikt" as const };
  }
  const known = findKnown(crm);
  const details = toDetails(input, known);
  const nameMissing = details.guest_name === AUTO_NAME;
  const bookingId = await insertAppointment(db, { startMs, endMs }, open, details);
  await remember(db, input, details.guest_email, details.guest_name, known);
  await sendAdminPush({
    title: "Neuer Duo-Termin von Jolie: bitte bestätigen",
    body: `${details.guest_name} · ${when(startMs)} ist reserviert. ${nameMissing ? "Der Name fehlt noch. " : ""}Bitte deinen Betrag eintragen und bestätigen.`,
    url: `/admin/buchung/${bookingId}`, tag: `partner-api-${input.id}`,
  });
  return { ergebnis: "eingetragen" as const, name_fehlt: nameMissing };
}

export type PartnerConfirmation = { id: string; name: string; gesamt: number; anzahlung: number; zahlungsart: string | null; erhalten_am: string | null };

/** Die Chefin trägt ihren eigenen Betrag ein und bestätigt. Erst damit gilt der Termin als fest. */
export async function confirmPartnerBooking(db: any, input: PartnerConfirmation) {
  const { data, error } = await db.from("bookings").select(BOOKING_COLUMNS).eq("id", input.id).limit(1);
  if (error) throw new Error(error.message);
  const booking = (data as BookingRow[] | null)?.[0];
  if (!booking) throw new Error("Buchung nicht gefunden.");
  if (booking.status !== "confirmed" || !isAwaitingConfirmation(booking.admin_note)) throw new Error("Dieser Termin ist schon bestätigt oder abgesagt.");
  // Steht der Kunde schon im CRM, den Termin mit seinem Profil und seiner Nummer verbinden.
  const known = isInternalMail(booking.guest_email) ? findKnownCustomer(await loadCrm(db), { name: input.name }, booking.id) : null;
  const note = (booking.admin_note ?? "").split("\n")
    .filter((line) => ![CONFIRM_LINE, AMOUNT_HINT, "Automatisch von Jolies Kalender übernommen. Bitte Name, Vorlieben und Tabus prüfen."].includes(line.trim()))
    .join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const paid = input.anzahlung > 0 && Boolean(input.erhalten_am);
  const { error: saveError } = await db.from("bookings").update({
    guest_name: input.name,
    ...(known?.email && known.note ? { guest_email: known.email } : {}),
    ...(!booking.guest_phone && validPhone(known?.phone) ? { guest_phone: known!.phone } : {}),
    bar: Math.round((input.gesamt - input.anzahlung) * 100) / 100,
    anzahlung: input.anzahlung,
    anzahlung_method: input.anzahlung > 0 ? input.zahlungsart : null,
    anzahlung_paid: paid,
    anzahlung_paid_at: paid ? `${input.erhalten_am}T12:00:00.000Z` : null,
    admin_note: note,
  }).eq("id", booking.id);
  if (saveError) throw new Error(saveError.message);
  await rememberProfileAfterRename(db, booking.id, booking.guest_name);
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
  if (!rows.length) return [];
  // Kundenprofil und ältere Termine aus dem CRM dazuholen, gesucht über E-Mail, Nummer und vollen Namen.
  const crm = await loadCrm(db);
  return rows.map(({ b, slot, startMs }) => {
    const known = findKnownCustomer(crm, { name: b.guest_name, email: b.guest_email, phone: bookingPhone(b) }, b.id);
    const older = known?.bookings ?? [];
    return {
      id: b.id,
      jolie_id: b.admin_note?.match(ID_RE)?.[1] ?? null,
      datum: berlinDay(startMs),
      uhrzeit: new Date(startMs).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }),
      dauer_minuten: b.duration_minutes,
      ort: realLocation(slot?.location) ?? null,
      // Nie den Platzhalter „Kunde von Jolie“ als Namen schicken.
      name: bestName(b.guest_name, known?.name),
      email: [b.guest_email, known?.email].find((value) => !isInternalMail(value)) ?? null,
      whatsapp: bookingPhone(b) ?? known?.phone ?? null,
      ...collectCustomerInfo(b, known?.note, older),
    };
  });
}
