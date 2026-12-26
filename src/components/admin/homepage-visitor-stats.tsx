import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Users } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { VisitorsPerDayChart } from "@/components/admin/visitors-per-day-chart";
import { getHomepageVisitStats } from "@/lib/visitor-stats.functions";

/** Besucher-Karte: nur auf /admin/statistik (auf Wunsch nicht mehr in der Übersicht). */
export function HomepageVisitorStatsCard() {
  const getStats = useServerFn(getHomepageVisitStats);
  const q = useQuery({
    queryKey: ["homepage-visitor-stats"],
    queryFn: () => getStats(),
    refetchInterval: 60_000,
  });

  if (q.isLoading) {
    return <section className="mb-6 border border-champagne/20 bg-card p-4"><p className="text-xs text-vanilla/50">Besucherstatistik wird geladen…</p></section>;
  }
  if (q.isError || !q.data) {
    return <section className="mb-6 border border-champagne/20 bg-card p-4"><p className="text-xs text-bordeaux">Besucherstatistik konnte nicht geladen werden.</p></section>;
  }

  return (
    <section className="mb-8 border border-champagne/25 bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Users className="text-champagne" size={17} />
        <h2 className="font-display text-lg text-champagne">Homepage-Besucher</h2>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="border border-champagne/15 bg-anthracite/30 px-3 py-2.5">
          <div className="font-display text-2xl text-vanilla">{q.data.today}</div>
          <div className="mt-0.5 text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/45">Heute</div>
        </div>
        <div className="border border-champagne/15 bg-anthracite/30 px-3 py-2.5">
          <div className="font-display text-2xl text-vanilla">{q.data.thisMonth}</div>
          <div className="mt-0.5 text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/45">Dieser Monat</div>
        </div>
      </div>

      <VisitorsPerDayChart days={q.data.daily} />

      <div className="mt-5">
        <h3 className="eyebrow text-champagne mb-2">Woher kommen die Besucher · dieser Monat</h3>
        {(q.data.sourcesThisMonth ?? []).length === 0 ? (
          <p className="text-xs text-vanilla/45">Noch keine Daten. Die Herkunft wird ab dem 20.12.2026 gespeichert.</p>
        ) : (
          <div className="divide-y divide-champagne/10 border border-champagne/15">
            {(q.data.sourcesThisMonth ?? []).slice(0, 8).map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span className="text-vanilla/70">{row.label}</span>
                <strong className="font-display text-base text-champagne">{row.visitors}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <details className="mt-3 border-t border-champagne/10 pt-3">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-[0.6rem] uppercase tracking-[0.18em] text-champagne">
          Verlauf anzeigen
          <ChevronDown size={14} />
        </summary>

        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div>
            <h3 className="eyebrow text-champagne mb-2">Täglich · letzte 30 Tage</h3>
            <div className="max-h-80 overflow-y-auto divide-y divide-champagne/10 border border-champagne/15">
              {[...q.data.daily].reverse().map((row) => (
                <div key={row.date} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/60">{format(new Date(`${row.date}T12:00:00`), "dd.MM.yyyy", { locale: de })}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="eyebrow text-champagne mb-2">Monatlich · letzte 6 Monate</h3>
            <div className="divide-y divide-champagne/10 border border-champagne/15">
              {q.data.monthly.map((row) => (
                <div key={row.month} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/60">{format(new Date(`${row.month}-15T12:00:00`), "MMMM yyyy", { locale: de })}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
        {(q.data.sourcesSixMonths ?? []).length > 0 && (
          <div className="mt-4">
            <h3 className="eyebrow text-champagne mb-2">Herkunft · alle gespeicherten Besuche</h3>
            <div className="divide-y divide-champagne/10 border border-champagne/15">
              {(q.data.sourcesSixMonths ?? []).map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/70">{row.label}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </details>
    </section>
  );
}
