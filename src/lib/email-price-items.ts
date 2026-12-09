/**
 * Aufschlüsselung für Kunden-Mails: Session, Latex, Vorbereitung … einzeln
 * mit Preis, damit der Gast genau sieht, was er gebucht hat.
 * Die Zusatz-Beträge stehen als eigene Zeilen in admin_note (wie im Kassenbuch)
 * und stecken bereits im Gesamtbetrag (Anzahlung + Restbetrag).
 */
import { parseLatexSurcharge } from "@/lib/latex-surcharge";
import { parsePrepBlock, parsePrepSurcharge } from "@/lib/preparation";
import { parseLiegezeitSurcharge } from "@/lib/liegezeit-surcharge";

export type PriceItem = { label: string; amount: string };

const fmt = (n: number) =>
  `${n.toLocaleString("de-DE", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;

function parseEuro(text: string | undefined): number | null {
  if (!text) return null;
  const raw = text.replace(/[^\d.,]/g, "");
  if (!raw) return null;
  const n = Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/\.(?=\d{3}(\D|$))/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function buildPriceItems(
  booking: { admin_note?: string | null; message?: string | null; duration?: string | null },
  totalAmount: string | undefined,
): PriceItem[] | undefined {
  const latex = parseLatexSurcharge(booking.admin_note);
  const prep = parsePrepSurcharge(booking.admin_note);
  const liegezeit = parseLiegezeitSurcharge(booking.admin_note);
  if (!latex && !prep && !liegezeit) return undefined;

  const extras: Array<{ label: string; value: number }> = [];
  if (latex) extras.push({ label: "Latex", value: latex });
  if (liegezeit) extras.push({ label: "Liegezeit", value: liegezeit });
  if (prep) {
    const block = parsePrepBlock(booking.message) ?? parsePrepBlock(booking.admin_note);
    extras.push({ label: block ? `Vorbereitung (Paket ${block.paket})` : "Vorbereitung", value: prep });
  }

  const items: PriceItem[] = [];
  const total = parseEuro(totalAmount);
  const extrasSum = extras.reduce((s, e) => s + e.value, 0);
  const sessionLabel = "Session";
  if (total != null && total - extrasSum > 0) items.push({ label: sessionLabel, amount: fmt(Math.round((total - extrasSum) * 100) / 100) });
  for (const e of extras) items.push({ label: e.label, amount: fmt(e.value) });
  return items;
}

/** Lädt Notiz + Nachricht einer Buchung und baut daraus die Aufschlüsselung. */
export async function loadPriceItems(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  bookingId: string,
  totalAmount: string | undefined,
): Promise<PriceItem[] | undefined> {
  try {
    const { data } = await supabase
      .from("bookings")
      .select("admin_note, message, duration")
      .eq("id", bookingId)
      .maybeSingle();
    return data ? buildPriceItems(data, totalAmount) : undefined;
  } catch {
    return undefined;
  }
}
