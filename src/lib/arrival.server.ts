/**
 * Anfahrt zu Orten, die Kunden erst mit festem Termin sehen dürfen.
 * ACHTUNG: Dieses Repo ist öffentlich. Der Schranken-Code steht deshalb NIE hier,
 * sondern nur in der geschützten Vercel-Variable ROYAL_SUITE_GATE_CODE.
 * Die Datei darf nur serverseitig (per import() in Server-Funktionen) geladen werden.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isFixedUpcoming } from "./countdown-share";
import { realLocation } from "./slot-location";

export type Arrival = { de: string[]; en: string[] };

/** Royal Empire, Raum Royal Suite. Ohne Raumangabe zählt Royal Empire auch, ein anderer Raum nicht. */
export function isRoyalSuite(place: string | null | undefined): boolean {
  const text = place ?? "";
  if (!/royal\s*empire/i.test(text)) return false;
  return !/\bRaum\b/i.test(text) || /\bRaum\s+Royal\s*Suite/i.test(text);
}

/** Ort des Termins: der eigene Ort der Buchung gilt vor dem des Zeitfensters. */
function bookingPlace(booking: any): string {
  const own = booking?.studio_override?.trim();
  return own
    ? `${own} ${booking.studio_address_override ?? ""}`
    : `${realLocation(booking?.slot?.location) ?? ""} ${booking?.studio_address_override?.trim() || booking?.slot?.location_address || ""}`;
}

/** Nur der Text zum Ort. Ob der Termin fest ist, muss der Aufrufer vorher prüfen. */
export function arrivalForPlace(booking: any): Arrival | null {
  if (!isRoyalSuite(bookingPlace(booking))) return null;
  const code = process.env.ROYAL_SUITE_GATE_CODE?.trim();
  return {
    de: [
      `Parken kannst du drinnen am Parkplatz. ${code ? `Code für die Schranke: ${code}` : "Den Code für die Schranke bekommst du von mir."}`,
      "Benutze dann bitte den Hintereingang und klingele dort bei „Royal Suite“.",
      "Komm anschließend in den ersten Stock.",
    ],
    en: [
      `You can park inside, in the car park. ${code ? `Code for the barrier: ${code}` : "I will give you the code for the barrier."}`,
      "Then please use the back entrance and ring the bell marked “Royal Suite”.",
      "After that, come up to the first floor (one floor up).",
    ],
  };
}

/** Anfahrt für Mails und Textvorlagen: nur bei festem, kommendem Termin und nie bei privatem Terminort. */
export async function arrivalForBooking(db: SupabaseClient, booking: any): Promise<Arrival | null> {
  try {
    if (!isFixedUpcoming(booking)) return null;
    const arrival = arrivalForPlace(booking);
    if (!arrival) return null;
    const { privateLocationBucket, readPrivateLocation } = await import("./private-booking-location.server");
    const bucket = await privateLocationBucket(db);
    if (bucket && (await readPrivateLocation(bucket, booking.id))?.mode === "private") return null;
    return arrival;
  } catch (error) {
    // Im Zweifel nichts zeigen; auf der Termin-Seite steht es trotzdem.
    console.error("Anfahrt nicht lesbar", error);
    return null;
  }
}

/** Für die Bestätigungs-Mail. Steht die Anfahrt schon in der persönlichen Nachricht, kommt sie nicht doppelt. */
export async function arrivalForMail(db: SupabaseClient, bookingId: string, note?: string | null, justPaid = false): Promise<Arrival | undefined> {
  try {
    const { loadAppointmentBooking } = await import("./appointment-page.server");
    const booking = await loadAppointmentBooking(db, bookingId);
    const arrival = await arrivalForBooking(db, booking && justPaid ? { ...booking, status: "confirmed" } : booking);
    if (!arrival || [arrival.de, arrival.en].some((lines) => note?.includes(lines[0]))) return undefined;
    return arrival;
  } catch (error) {
    console.error("Anfahrt konnte nicht geladen werden", error);
    return undefined;
  }
}
