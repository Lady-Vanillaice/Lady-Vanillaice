import type { CustomerRow } from "./customers.functions";

type BookingContact = { guest_name: string | null; guest_email: string | null; guest_phone: string | null };

const norm = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase("de-DE");

/**
 * Findet zu einer Buchung den passenden Eintrag in der Kundenliste.
 * Der erste Eintrag ist der wahrscheinlichste, danach folgen weitere Kunden
 * mit demselben Namen und – falls es zur E-Mail der Buchung noch nichts gibt –
 * ein leerer Eintrag, der erst beim Speichern angelegt wird.
 *
 * `profileEmail` ist der Kunde, den die Buchungsdetails unter „Kunden-Info“
 * zeigen. Eine echte E-Mail in der Buchung geht vor, damit zwei Gäste mit
 * gleichem Vornamen nicht verwechselt werden.
 */
export function customersForBooking(list: CustomerRow[], booking: BookingContact, profileEmail: string | null) {
  const email = norm(booking.guest_email);
  const name = norm(booking.guest_name);
  const byEmail = (key: string) => (key ? list.find((c) => norm(c.email) === key) : undefined);
  const own = byEmail(email);
  const profile = byEmail(norm(profileEmail));
  const sameName = name.length >= 2
    ? list.filter((c) => [c.note?.pseudonym, ...c.names].some((candidate) => norm(candidate) === name))
    : [];

  const isRealEmail = !!email && !email.endsWith("@intern.local");
  const ordered = isRealEmail || own?.note ? [own, profile, ...sameName] : [profile, ...sameName.filter((c) => c.note), own, ...sameName];
  const customers = [...new Set(ordered.filter((c): c is CustomerRow => !!c))];

  if (!own && email) {
    customers.push({
      email: booking.guest_email!.trim(),
      names: booking.guest_name?.trim() ? [booking.guest_name.trim()] : [],
      phones: booking.guest_phone?.trim() ? [booking.guest_phone.trim()] : [],
      bookings_count: 0,
      visits_count: 0,
      last_booking_at: null,
      testimonial: null,
      booking_profile: { vorlieben: null, tabus: null, gesundheit: null, safeword: null },
      note: null,
    });
  }
  return {
    customers,
    /** Nur über den Namen gefunden – bitte prüfen. */
    byNameOnly: customers.length > 0 && norm(customers[0].email) !== email,
    /** Schlüssel des noch nicht gespeicherten Eintrags. */
    newEmail: !own && email ? email : null,
  };
}
