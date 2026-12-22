import { MessageCircleHeart } from "lucide-react";
import { berlinDayKey } from "@/lib/berlin-day";
import { formatTaskDate } from "@/lib/longterm-tasks";
import { parsePrepBlock, parsePrepSurcharge, prepDates, prepMessagesLabel, prepPackage } from "@/lib/preparation";

/** Deutlicher Hinweis „Vorbereitung gebucht“ direkt oben bei der Buchung (Wunsch 22.12.2026). */
export function PrepBanner({ message, adminNote, start, warnPayment = false }: {
  message: string | null | undefined;
  adminNote: string | null | undefined;
  start: string | null | undefined;
  /** Hinweis zeigen, wenn der Preis noch nicht bei der Zahlung steht. */
  warnPayment?: boolean;
}) {
  const prep = parsePrepBlock(adminNote) ?? parsePrepBlock(message);
  if (!prep) return null;
  const surcharge = parsePrepSurcharge(adminNote);
  const price = surcharge ?? prep.preis;
  const dates = start ? prepDates(prep.paket, prep.ab, berlinDayKey(new Date(start))) : [];
  const todayKey = berlinDayKey(new Date());
  return (
    <div className="border-2 border-champagne bg-champagne/15 p-3 sm:p-4">
      <div className="flex items-center gap-2 text-base font-semibold text-champagne">
        <MessageCircleHeart size={20} className="shrink-0" /> Vorbereitung gebucht
      </div>
      <div className="mt-1 text-lg text-vanilla">
        Paket {prep.paket}{price ? ` · ${price.toLocaleString("de-DE")} €` : ""}
      </div>
      <div className="text-sm text-vanilla/80">{prepMessagesLabel(prepPackage(prep.paket).perWeek)} per WhatsApp</div>
      {dates.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-vanilla/60">Du schreibst ihm am:</span>
          {dates.map((d) => (
            <span
              key={d}
              className={`border px-1.5 py-0.5 ${d === todayKey ? "border-amber-200 text-amber-200" : d < todayKey ? "border-champagne/20 text-vanilla/40" : "border-champagne/50 text-vanilla"}`}
            >
              {d === todayKey ? "heute" : formatTaskDate(d)}
            </span>
          ))}
        </div>
      )}
      {warnPayment && !surcharge && (
        <div className="mt-2 text-sm text-amber-200">Der Preis ist noch nicht übernommen: Tab „Zahlung“ → Feld „Vorbereitung“ → übernehmen.</div>
      )}
    </div>
  );
}
