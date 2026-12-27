import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Users } from "lucide-react";
import { listUpcomingSlots } from "@/lib/public-booking.functions";
import { useLang, useTr } from "@/i18n";
import { duoPartnerImage } from "@/lib/duo-partner-image";

/**
 * Öffentliche Liste der freien Duo-Termine, gruppiert nach Kollegin.
 * Nutzt dieselben Daten wie der Kalender (listUpcomingSlots). Versteckte
 * Duo-Namen stehen dort nie drin, die Termine erscheinen dann als
 * „Kollegin wird noch bekannt gegeben“.
 */

const OPTIONAL_DUO_PREFIX = "OPTIONAL_DUO::";
const TZ = "Europe/Berlin";

type PublicWindow = {
  id: string;
  starts_at: string;
  ends_at: string;
  status?: string;
  is_duo: boolean;
  duo_partner: string | null;
  is_fully_booked?: boolean;
};

type PublicDay = PublicWindow & {
  is_vacation?: boolean;
  windows?: PublicWindow[];
};

export type DuoTermin = {
  dayKey: string;
  startHm: string;
  times: string;
  partner: string;
  flex: boolean;
};

function berlinParts(value: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { dayKey: `${get("year")}-${get("month")}-${get("day")}`, hm: `${hour}:${get("minute")}` };
}

function startHm(value: string) {
  const hm = berlinParts(value).hm;
  return hm === "23:59" ? "00:00" : hm;
}

function partnerName(raw: string | null) {
  return (raw ?? "").replace(OPTIONAL_DUO_PREFIX, "").trim();
}

/** Freie Duo-Termine aus den öffentlichen Kalenderdaten, nach Datum sortiert. */
export function duoTermineFrom(days: PublicDay[] | undefined): DuoTermin[] {
  const MIN_MS = 60 * 60_000;
  const result: DuoTermin[] = [];
  for (const day of days ?? []) {
    if (day.is_vacation || !day.is_duo || day.is_fully_booked) continue;
    // Nur wirklich buchbare Duo-Fenster (offen, nicht voll, mindestens 60 Minuten).
    const windows = (day.windows?.length ? day.windows : [day]).filter(
      (w) =>
        w.is_duo &&
        (w.status ?? "open") === "open" &&
        !w.is_fully_booked &&
        new Date(w.ends_at).getTime() - new Date(w.starts_at).getTime() >= MIN_MS,
    );
    if (windows.length === 0) continue;
    // Pro Kollegin ein Eintrag, falls an einem Tag mehrere Kolleginnen dabei sind.
    const byPartner = new Map<string, PublicWindow[]>();
    for (const w of windows) {
      const name = partnerName(w.duo_partner);
      byPartner.set(name, [...(byPartner.get(name) ?? []), w]);
    }
    for (const [partner, partnerWindows] of byPartner) {
      const sorted = [...partnerWindows].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      result.push({
        dayKey: berlinParts(day.starts_at).dayKey,
        startHm: startHm(sorted[0].starts_at),
        times: sorted.map((w) => `${startHm(w.starts_at)}–${berlinParts(w.ends_at).hm}`).join(" · "),
        partner,
        flex: sorted.some((w) => w.duo_partner?.startsWith(OPTIONAL_DUO_PREFIX)),
      });
    }
  }
  return result.sort((a, b) => a.dayKey.localeCompare(b.dayKey) || a.partner.localeCompare(b.partner));
}

export function useDuoTermine() {
  const list = useServerFn(listUpcomingSlots);
  const q = useQuery({ queryKey: ["public-slots"], queryFn: () => list(), staleTime: 30_000 });
  return { ...q, termine: duoTermineFrom(q.data as PublicDay[] | undefined) };
}

/** inBlog: im Blogbeitrag gibt es kein Formular darunter, deshalb Link zur Duo-Seite. */
export function DuoTermineList({ inBlog = false }: { inBlog?: boolean } = {}) {
  const tr = useTr();
  const { lang } = useLang();
  const { termine, isLoading } = useDuoTermine();

  const groups = new Map<string, DuoTermin[]>();
  for (const t of termine) groups.set(t.partner, [...(groups.get(t.partner) ?? []), t]);
  // Benannte Kolleginnen alphabetisch, noch unbekannte ans Ende.
  const ordered = [...groups.entries()].sort(([a], [b]) => {
    if (!a) return 1;
    if (!b) return -1;
    return a.localeCompare(b, "de");
  });

  const dateLabel = (dayKey: string) =>
    new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${dayKey}T12:00:00.000Z`));

  return (
    <div id="duo-termine" className={inBlog ? "scroll-mt-28 mt-8" : "scroll-mt-28 mb-14"}>
      <div className="flex items-center gap-3 mb-4 text-champagne">
        <CalendarDays size={20} strokeWidth={1.2} />
        <h2 className="eyebrow">{tr("Aktuelle Duo-Termine", "Upcoming duo dates")}</h2>
      </div>

      {isLoading ? (
        <p className="text-sm text-vanilla/50">{tr("Lade Termine…", "Loading dates…")}</p>
      ) : ordered.length === 0 ? (
        <p className="border border-dashed border-champagne/25 p-5 text-sm text-vanilla/60 leading-relaxed">
          {inBlog ? tr(
            <>Gerade ist kein Duo-Termin frei. Auf der <a href="/duo-sessions" className="text-champagne hover:underline">Duo-Seite</a> kannst du dein Interesse hinterlegen, dann melde ich mich, sobald ein neuer Termin freigeschaltet ist.</>,
            <>No duo date is available right now. Register your interest on the <a href="/duo-sessions" className="text-champagne hover:underline">duo page</a> and I'll get in touch as soon as a new date opens up.</>,
          ) : tr(
            "Gerade ist kein Duo-Termin frei. Hinterlege unten dein Interesse — ich melde mich, sobald ein neuer Duo-Termin freigeschaltet ist.",
            "No duo date is available right now. Register your interest below — I'll get in touch as soon as a new duo date opens up.",
          )}
        </p>
      ) : (
        <div className="space-y-6">
          {ordered.map(([partner, items]) => {
            const img = partner ? duoPartnerImage(partner)?.src : null;
            return (
              <section key={partner || "unbekannt"} className="border border-champagne/25 bg-card">
                <header className="flex items-center gap-4 border-b border-champagne/15 px-4 py-3">
                  {img ? (
                    <img src={img} alt={partner} className="h-12 w-12 shrink-0 rounded-full border border-champagne/40 object-cover" loading="lazy" />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-champagne/40 text-champagne">
                      <Users size={18} strokeWidth={1.2} />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-script gold-text text-lg leading-tight">
                      {partner
                        ? `Lady_Vanillaice x ${partner}`
                        : tr("Kollegin wird noch bekannt gegeben", "Colleague to be announced")}
                    </p>
                    <p className="text-[0.7rem] uppercase tracking-[0.2em] text-vanilla/50">
                      {items.length === 1
                        ? tr("1 Termin", "1 date")
                        : tr(`${items.length} Termine`, `${items.length} dates`)}
                    </p>
                  </div>
                </header>
                <ul className="divide-y divide-champagne/10">
                  {items.map((t) => (
                    <li key={`${t.dayKey}-${t.startHm}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-vanilla">{dateLabel(t.dayKey)}</p>
                        <p className="text-xs text-vanilla/60">
                          {t.times} {tr("Uhr", "")}
                          {t.flex && (
                            <span className="ml-2 text-champagne">
                              {tr("· auch als Single buchbar", "· also bookable as single")}
                            </span>
                          )}
                        </p>
                      </div>
                      <a
                        href={`/kalender?date=${t.dayKey}&start=${t.startHm}`}
                        className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]"
                      >
                        {tr("Termin buchen", "Book this date")}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
