import { useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Kleiner Monatskalender zum Aufklappen (Admin). Tage mit Einträgen sind
 * markiert; Antippen ruft onPick(yyyy-MM-dd) auf, z. B. um zum Tag zu scrollen.
 */
export function JumpCalendar({
  marks,
  onPick,
  title = "Kalender – zum Tag springen",
  todayKey,
}: {
  /** Tag (yyyy-MM-dd) → Anzahl Einträge */
  marks: Map<string, number>;
  onPick: (dayKey: string) => void;
  title?: string;
  todayKey: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => todayKey.slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  // Montag = 0
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const monthLabel = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const marksInMonth = [...marks.entries()].filter(([d]) => d.startsWith(`${month}-`)).length;

  return (
    <div className="mb-8 border border-champagne/25 bg-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-5 py-4 text-left text-sm text-vanilla/80 hover:text-champagne"
      >
        <CalendarDays size={16} className="text-champagne" />
        <span className="flex-1">{title}</span>
        <ChevronDown size={18} className={`text-champagne transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-champagne/15 p-4">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} className="p-2 text-champagne hover:text-vanilla" aria-label="Vorheriger Monat">
              <ChevronLeft size={18} />
            </button>
            <div className="text-center">
              <div className="font-display text-lg capitalize text-vanilla">{monthLabel}</div>
              <div className="text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/45">
                {marksInMonth === 0 ? "keine Termine" : `${marksInMonth} ${marksInMonth === 1 ? "Tag" : "Tage"} mit Terminen`}
              </div>
            </div>
            <button type="button" onClick={() => shift(1)} className="p-2 text-champagne hover:text-vanilla" aria-label="Nächster Monat">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
              <div key={d} className="pb-1 text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/45">{d}</div>
            ))}
            {cells.map((dayKey, i) => {
              if (!dayKey) return <div key={`e${i}`} />;
              const count = marks.get(dayKey) ?? 0;
              const isToday = dayKey === todayKey;
              const dayNum = Number(dayKey.slice(8));
              if (!count) {
                return (
                  <div key={dayKey} className={`py-2 text-sm text-vanilla/30 ${isToday ? "ring-1 ring-champagne/40" : ""}`}>
                    {dayNum}
                  </div>
                );
              }
              return (
                <button
                  key={dayKey}
                  type="button"
                  onClick={() => onPick(dayKey)}
                  className={`relative py-2 text-sm font-medium text-anthracite bg-champagne/85 hover:bg-champagne ${isToday ? "ring-2 ring-vanilla" : ""}`}
                  title={`${count} ${count === 1 ? "Eintrag" : "Einträge"}`}
                >
                  {dayNum}
                  {count > 1 && <span className="absolute right-0.5 top-0 text-[0.55rem] leading-none">{count}</span>}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[0.65rem] text-vanilla/45">Goldene Tage antippen, dann springt die Seite zu diesem Tag.</p>
        </div>
      )}
    </div>
  );
}

/** Scrollt sanft zu einem Element mit dieser id (nach kurzer Wartezeit fürs Aufklappen). */
export function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 60);
}
