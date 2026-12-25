// Kunden im eigenen CRM wiederfinden (Kundenprofile + Termine), damit bei Duo-Terminen
// mit Jolie immer der Name und alle bekannten Angaben dabei sind.
// Reine Zuordnung, nur loadCrm() greift auf die Datenbank zu.
// Geprüft bei jedem Build: scripts/jolie-abgleich.test.ts
import { customerAliasList, splitCustomerAdminNote, splitCustomerProfileExtras } from "./customer-special-rules";
import { AUTO_NAME } from "./partner-sync";

type Row = Record<string, any>;
export type Crm = { notes: Row[]; bookings: Row[] };
export type Contact = { name?: string | null; email?: string | null; phone?: string | null };
export type KnownCustomer = { name: string | null; email: string | null; phone: string | null; note: Row | null; bookings: Row[] };

const norm = (value?: string | null) => (value ?? "").toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();
export const isInternalMail = (email?: string | null) => !email || /@intern\.local$/i.test(email.trim());
/** „Kunde von Jolie“ ist nur ein Platzhalter und nie ein echter Name. */
export const realName = (name?: string | null) => (norm(name) && norm(name) !== norm(AUTO_NAME) ? name!.trim() : null);
/** Nur Vor- und Nachname sind eindeutig genug, um jemanden allein über den Namen zuzuordnen. */
export const isFullName = (name?: string | null) => (realName(name) ?? "").split(/\s+/).length >= 2;
/** Die letzten 9 Ziffern: +49 170 …, 0049170… und 0170… sind dieselbe Nummer. */
const phoneKey = (phone?: string | null) => {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-9) : null;
};
export const bookingPhone = (row: Row): string | null =>
  row.guest_phone || row.message?.match(/^(?:Kontakt|WhatsApp):[ \t]*(.+)$/m)?.[1]?.trim() || null;
const aliases = (note: Row) => customerAliasList(splitCustomerProfileExtras(splitCustomerAdminNote(note.admin_note).adminNote).pseudonyme);

/** Lädt seitenweise, weil die Datenbank höchstens 1000 Zeilen auf einmal liefert. */
export async function loadCrm(db: any): Promise<Crm> {
  const all = async (table: string) => {
    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      // „*“ statt einzelner Spalten: Eine fehlende Spalte darf den Abgleich nicht stoppen.
      const { data, error } = await db.from(table).select("*").order("id", { ascending: true }).range(from, from + 999);
      if (error) throw new Error(error.message);
      rows.push(...(data ?? []));
      if ((data ?? []).length < 1000) return rows;
    }
  };
  const [notes, bookings] = await Promise.all([all("customer_notes"), all("bookings")]);
  const time = (row: Row) => new Date(row.requested_start ?? row.created_at ?? 0).getTime();
  return { notes, bookings: bookings.sort((a, b) => time(b) - time(a)) };
}

/**
 * Sucht zuerst über die E-Mail, dann über die Nummer, dann über den vollen Namen
 * (auch frühere Pseudonyme). Passen mehrere verschiedene Kunden, wird keiner genommen,
 * damit nie die Angaben eines anderen Kunden mitgehen.
 */
export function findKnownCustomer(crm: Crm, contact: Contact, exceptBookingId?: string): KnownCustomer | null {
  const bookings = crm.bookings.filter((row) => row.id !== exceptBookingId);
  const mail = norm(contact.email);
  const phone = phoneKey(contact.phone);
  const name = isFullName(contact.name) ? norm(contact.name) : null;
  const tiers: Array<[(note: Row) => boolean, (row: Row) => boolean]> = [
    [(note) => Boolean(mail) && norm(note.email) === mail, (row) => Boolean(mail) && norm(row.guest_email) === mail],
    [(note) => Boolean(phone) && phoneKey(note.phone) === phone, (row) => Boolean(phone) && phoneKey(bookingPhone(row)) === phone],
    [
      (note) => Boolean(name) && [note.pseudonym, ...aliases(note)].some((value) => norm(value) === name),
      (row) => Boolean(name) && norm(row.guest_name) === name,
    ],
  ];
  const noteOf = (row: Row) =>
    crm.notes.find((note) => norm(note.email) && norm(note.email) === norm(row.guest_email)) ??
    (isFullName(row.guest_name) ? crm.notes.find((note) => norm(note.pseudonym) === norm(row.guest_name)) : undefined);

  for (const [matchNote, matchBooking] of tiers) {
    const rows = bookings.filter(matchBooking);
    const notes = [...new Set([...crm.notes.filter(matchNote), ...rows.map(noteOf).filter((note): note is Row => Boolean(note))])];
    if (!notes.length && !rows.length) continue;
    const noteNames = new Set(notes.map((note) => norm(realName(note.pseudonym)) || note.id));
    if (noteNames.size > 1) continue;
    const note = notes[0] ?? null;
    const names = rows.map((row) => realName(row.guest_name)).filter((value): value is string => Boolean(value));
    if (!note && new Set(names.map(norm)).size > 1) continue;

    // Alle Termine dieses Kunden: gleiche E-Mail, Nummer oder voller Name.
    const mails = new Set([mail, ...notes.map((n) => norm(n.email)), ...rows.map((row) => norm(row.guest_email))].filter(Boolean));
    const phones = new Set([phone, ...notes.map((n) => phoneKey(n.phone))].filter(Boolean));
    const fullNames = new Set([name, ...notes.flatMap((n) => [n.pseudonym, ...aliases(n)]).filter(isFullName).map(norm)].filter(Boolean));
    const own = bookings.filter((row) =>
      mails.has(norm(row.guest_email)) || phones.has(phoneKey(bookingPhone(row))) || (isFullName(row.guest_name) && fullNames.has(norm(row.guest_name))));
    const allMails = [note?.email, ...own.map((row) => row.guest_email)].filter(Boolean);
    return {
      name: realName(note?.pseudonym) ?? names.find(isFullName) ?? names[0] ?? null,
      email: allMails.find((value) => !isInternalMail(value)) ?? allMails[0] ?? null,
      phone: note?.phone || own.map(bookingPhone).find(Boolean) || null,
      note,
      bookings: own,
    };
  }
  return null;
}

/** Der vollständigere Name gewinnt, der eigene CRM-Eintrag vor einem Pseudonym. */
export function bestName(given: string | null | undefined, known: string | null | undefined) {
  const own = realName(given), crm = realName(known);
  if (!own || !crm) return own ?? crm;
  return isFullName(crm) || !isFullName(own) ? crm : own;
}

/** Nur Absätze behalten, die noch nicht bekannt sind (sonst schaukeln sich beide Seiten hoch). */
export function onlyNew(value: string | null | undefined, known: Array<string | null | undefined>) {
  const old = norm(known.filter(Boolean).join("\n"));
  return (value ?? "").replace(/^Neu aus Buchung.*:[ \t]*\n/gm, "").split(/\n\s*\n/)
    .map((part) => part.trim()).filter((part) => part && !old.includes(norm(part))).join("\n\n") || null;
}
