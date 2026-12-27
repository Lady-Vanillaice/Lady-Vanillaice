import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Users } from "lucide-react";
import { PartnerSinglesForDay } from "@/components/admin/partner-singles";
import { supabase } from "@/integrations/supabase/client";
import type { Slot } from "@/components/admin/admin-shared";

/**
 * Duo-Übersicht im Admin-Kalender: alle kommenden Duo-Tage auf einen Blick,
 * sortiert nach Datum und filterbar nach Kollegin. Zeigt freie und gebuchte
 * Duo-Zeitfenster (gebuchte mit Pseudonym und Link zur Buchung).
 */

const NO_NAME = "__ohne_name__";

function berlinDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function startHm(value: string) {
  const hm = format(new Date(value), "HH:mm");
  return hm === "23:59" ? "00:00" : hm;
}

type DuoDay = {
  dayKey: string;
  date: Date;
  partner: string;
  hidden: boolean;
  flex: boolean;
  slots: Slot[];
};

type DuoBooking = { id: string; slot_id: string | null; guest_name: string; status: string };

export function DuoOverview({
  slots,
  hiddenDuoNames,
  onJumpToDay,
}: {
  slots: Slot[];
  hiddenDuoNames: Record<string, string>;
  onJumpToDay: (dayKey: string) => void;
}) {
  const [filter, setFilter] = useState<string | null>(null);

  const duoSlots = slots.filter((slot) => slot.is_duo);
  const byDay = new Map<string, Slot[]>();
  for (const slot of duoSlots) {
    const key = berlinDayKey(slot.starts_at);
    byDay.set(key, [...(byDay.get(key) ?? []), slot]);
  }
  const days: DuoDay[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dayKey, daySlots]) => {
      const visible =
        daySlots
          .map((slot) => slot.duo_partner?.replace("OPTIONAL_DUO::", "").trim() ?? "")
          .find((name) => name.length > 0) ?? "";
      const hiddenName = hiddenDuoNames[dayKey]?.trim() ?? "";
      return {
        dayKey,
        date: new Date(`${dayKey}T12:00:00.000Z`),
        partner: visible || hiddenName,
        hidden: !visible && Boolean(hiddenName),
        flex: daySlots.some((slot) => slot.duo_partner?.startsWith("OPTIONAL_DUO::")),
        slots: [...daySlots].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      };
    });

  const bookedSlotIds = duoSlots.filter((slot) => slot.status !== "open").map((slot) => slot.id);
  const bookingsQ = useQuery({
    queryKey: ["admin-duo-overview-bookings", bookedSlotIds.join(",")],
    enabled: bookedSlotIds.length > 0,
    queryFn: async (): Promise<DuoBooking[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, slot_id, guest_name, status")
        .in("slot_id", bookedSlotIds)
        .in("status", ["pending", "confirmed", "rescheduling", "waiting_deposit"]);
      if (error) throw error;
      return (data ?? []) as DuoBooking[];
    },
  });
  const bookingsBySlot = new Map<string, DuoBooking[]>();
  for (const booking of bookingsQ.data ?? []) {
    if (!booking.slot_id) continue;
    bookingsBySlot.set(booking.slot_id, [...(bookingsBySlot.get(booking.slot_id) ?? []), booking]);
  }

  // Kolleginnen mit Anzahl Tage, alphabetisch; „ohne Namen“ ans Ende.
  const partnerCounts = new Map<string, number>();
  for (const day of days) {
    const key = day.partner || NO_NAME;
    partnerCounts.set(key, (partnerCounts.get(key) ?? 0) + 1);
  }
  const partners = [...partnerCounts.entries()].sort(([a], [b]) => {
    if (a === NO_NAME) return 1;
    if (b === NO_NAME) return -1;
    return a.localeCompare(b, "de");
  });
  const activeFilter = filter && partnerCounts.has(filter) ? filter : null;
  const shownDays = activeFilter ? days.filter((day) => (day.partner || NO_NAME) === activeFilter) : days;

  if (days.length === 0) {
    return (
      <p className="text-vanilla/50 text-sm border border-dashed border-champagne/20 p-6 text-center">
        Keine kommenden Duo-Tage im Kalender.
      </p>
    );
  }

  const chipClass = (active: boolean) =>
    `border px-3 py-1.5 text-xs transition-colors ${
      active
        ? "border-champagne bg-champagne/15 text-champagne"
        : "border-champagne/25 text-vanilla/70 hover:border-champagne/60"
    }`;

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 flex items-center gap-2 text-sm text-vanilla/70">
          <Users size={16} className="text-champagne" />
          Alle kommenden Duo-Tage. Tippe auf einen Namen, um nur ihre Tage zu sehen.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipClass(activeFilter === null)} onClick={() => setFilter(null)}>
            Alle ({days.length})
          </button>
          {partners.map(([name, count]) => (
            <button
              key={name}
              type="button"
              className={chipClass(activeFilter === name)}
              onClick={() => setFilter(activeFilter === name ? null : name)}
            >
              {name === NO_NAME ? "Ohne Namen" : name} ({count})
            </button>
          ))}
        </div>
      </div>

      <ul className="space-y-3">
        {shownDays.map((day) => {
          const hasOpen = day.slots.some((slot) => slot.status === "open");
          return (
            <li key={day.dayKey} className="border border-champagne/15 bg-card px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="eyebrow block text-champagne">
                    {format(day.date, "EEEE", { locale: de })}
                  </span>
                  <span className="font-display text-xl text-vanilla">
                    {format(day.date, "dd.MM.yyyy", { locale: de })}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-base text-champagne">
                    {day.partner ? `mit ${day.partner}` : "Kollegin noch offen"}
                  </span>
                  <span className="block text-[0.7rem] uppercase tracking-wider text-vanilla/50">
                    {day.flex ? "Flex" : "Nur Duo"}
                    {day.hidden ? " · Name versteckt" : ""}
                  </span>
                </div>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {day.slots.map((slot) => {
                  const bookings = bookingsBySlot.get(slot.id) ?? [];
                  return (
                    <li key={slot.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-vanilla">
                        {startHm(slot.starts_at)}–{format(new Date(slot.ends_at), "HH:mm")}
                      </span>
                      {slot.status === "open" ? (
                        <span className="text-xs text-emerald-300/80">frei</span>
                      ) : bookings.length > 0 ? (
                        bookings.map((booking) => (
                          <Link
                            key={booking.id}
                            to="/admin/buchung/$id"
                            params={{ id: booking.id }}
                            className="text-xs text-champagne underline"
                          >
                            gebucht: {booking.guest_name}
                          </Link>
                        ))
                      ) : (
                        <span className="text-xs text-champagne">
                          {slot.status === "held" ? "reserviert" : "gebucht"}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <PartnerSinglesForDay dayKey={day.dayKey} className="mt-2" />
              {hasOpen && (
                <button
                  type="button"
                  onClick={() => onJumpToDay(day.dayKey)}
                  className="mt-2 text-xs text-champagne underline"
                >
                  Tag im Tab „Zeitfenster“ öffnen
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
