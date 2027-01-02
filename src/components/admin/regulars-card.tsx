import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { ChevronDown, Repeat } from "lucide-react";
import { getRegularsReport } from "@/lib/regulars.functions";
import { RegularReminder } from "@/components/admin/regular-reminder";
import type { MonthPart, RegularCustomer, RegularState } from "@/lib/regulars";

const PARTS: { key: MonthPart; label: string; days: string }[] = [
  { key: "anfang", label: "Anfang", days: "1.–10." },
  { key: "mitte", label: "Mitte", days: "11.–20." },
  { key: "ende", label: "Ende", days: "21.–31." },
];
const GROUPS: { state: RegularState; title: string; hint: string }[] = [
  { state: "ueberfaellig", title: "Länger nicht da als sonst", hint: "Namen antippen und eine Erinnerung schicken." },
  { state: "faellig", title: "Jetzt ungefähr dran", hint: "Nach ihrem Rhythmus müssten sie sich gerade melden." },
  { state: "spaeter", title: "Kommen voraussichtlich später", hint: "Der nächste Besuch wäre erst in einiger Zeit dran." },
  { state: "gebucht", title: "Haben schon wieder gebucht", hint: "Der nächste Termin steht fest." },
];

const show = (day: string, pattern: string) => format(new Date(`${day}T12:00:00`), pattern, { locale: de });
const range = (from: string, to: string) => `${show(from, from.slice(0, 4) === to.slice(0, 4) ? "d. MMM" : "d. MMM yyyy")} – ${show(to, "d. MMM yyyy")}`;

export function gapText(days: number) {
  if (days < 14) return days === 1 ? "1 Tag" : `${days} Tage`;
  const weeks = Math.round(days / 7);
  return weeks < 9 ? `${weeks} Wochen` : `${(days / 30.4).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Monate`;
}

function CustomerRow({ customer: c }: { customer: RegularCustomer }) {
  const part = PARTS.find((p) => p.key === c.mainPart);
  const onlyTwo = c.visits.length === 2;
  return (
    <details className="group px-3 py-2.5">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="break-words text-sm text-vanilla">{c.name}</div>
          <div className="mt-0.5 text-xs text-vanilla/55">
            {c.visits.length}× da · {onlyTwo ? `Abstand ${gapText(c.typicalGap)}` : `etwa alle ${gapText(c.typicalGap)}`} ·{" "}
            {part ? `${onlyTwo ? "beide Male" : "meist"} ${part.label} des Monats` : "Monatszeit gemischt"}
          </div>
          <div className="mt-0.5 text-xs text-champagne">
            {c.nextBooked ? `Nächster Termin: ${show(c.nextBooked, "EEEEEE, d. MMM yyyy")}` : `${c.state === "ueberfaellig" ? "War erwartet" : "Erwartet"}: ${range(c.expectedFrom, c.expectedTo)}`}
          </div>
          {c.remindedOn && <div className="mt-0.5 text-xs text-emerald-300/80">Erinnert am {show(c.remindedOn, "d. MMM yyyy")}</div>}
          {onlyTwo && <div className="mt-0.5 text-[0.65rem] text-vanilla/45">Erst 2 Besuche, daher nur grob geschätzt</div>}
        </div>
        <ChevronDown size={14} className="mt-1 shrink-0 text-champagne transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 border-t border-champagne/10 pt-3 text-xs text-vanilla/70">
        <ul className="space-y-1">
          {c.visits.map((day, i) => (
            <li key={day} className="flex justify-between gap-3">
              <span>
                {show(day, "EEEEEE, dd.MM.yyyy")}
                {c.details[i] && <span className="block text-vanilla/50">{c.details[i]}</span>}
              </span>
              <span className="shrink-0 text-vanilla/45">{i === 0 ? "erster Besuch" : `${c.gaps[i - 1]} ${c.gaps[i - 1] === 1 ? "Tag" : "Tage"} später`}</span>
            </li>
          ))}
        </ul>
        {c.leadDays !== null && (
          <p className="mt-2 text-vanilla/55">
            {c.leadDays === 0 ? "Bucht meist am selben Tag." : `Bucht meist etwa ${c.leadDays} ${c.leadDays === 1 ? "Tag" : "Tage"} vorher.`}
          </p>
        )}
        {c.state !== "gebucht" && <RegularReminder customer={c} />}
      </div>
    </details>
  );
}

/** Seite „Stammkunden“: Wer war mehrfach da, in welchem Abstand, und wann ist er wieder dran? */
export function RegularsCard() {
  const load = useServerFn(getRegularsReport);
  const q = useQuery({ queryKey: ["admin-regulars"], queryFn: () => load() });

  if (q.isLoading) {
    return <section className="mb-8 border border-champagne/20 bg-card p-5"><p className="text-xs text-vanilla/50">Stammkunden werden geladen…</p></section>;
  }
  if (q.isError || !q.data) {
    return <section className="mb-8 border border-champagne/20 bg-card p-5"><p className="text-xs text-bordeaux">Stammkunden konnten nicht geladen werden.</p></section>;
  }

  const { customers, typicalGap, parts, unclear, firstDay } = q.data;
  const count = (state: RegularState) => customers.filter((c) => c.state === state).length;
  const perDay = (key: MonthPart) => (parts[key].workdays ? parts[key].visits / parts[key].workdays : 0);
  const maxVisits = Math.max(1, ...PARTS.map((p) => parts[p.key].visits));
  const tiles = [
    { value: String(customers.length), label: "Waren mehrfach da" },
    { value: typicalGap === null ? "–" : gapText(typicalGap), label: "Üblicher Abstand" },
    { value: String(count("faellig")), label: "Jetzt ungefähr dran" },
    { value: String(count("ueberfaellig")), label: "Länger nicht da" },
  ];

  return (
    <section className="mb-8 border border-champagne/25 bg-card p-4 sm:p-5">
      <div className="mb-1 flex items-center gap-2">
        <Repeat className="text-champagne" size={17} />
        <h2 className="font-display text-lg text-champagne">Wann sie wiederkommen</h2>
      </div>
      <p className="mb-3 text-xs text-vanilla/50">
        Alle, die mindestens zweimal da waren{firstDay ? `, seit ${show(firstDay, "d. MMMM yyyy")}` : ""}. Wird mit jedem Besuch genauer.
      </p>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="border border-champagne/15 bg-anthracite/30 px-3 py-2.5">
            <div className="font-display text-xl leading-tight text-vanilla sm:text-2xl">{tile.value}</div>
            <div className="mt-0.5 text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/45">{tile.label}</div>
          </div>
        ))}
      </div>

      {GROUPS.map((group) => {
        const list = customers.filter((c) => c.state === group.state);
        if (list.length === 0) return null;
        return (
          <details key={group.state} open={group.state === "ueberfaellig" || group.state === "faellig"} className="mt-3 border-t border-champagne/10 pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[0.6rem] uppercase tracking-[0.18em] text-champagne">
              {group.title} ({list.length})
              <ChevronDown size={14} />
            </summary>
            <p className="mt-2 text-[0.65rem] text-vanilla/45">{group.hint}</p>
            <div className="mt-2 divide-y divide-champagne/10 border border-champagne/15">
              {list.map((c) => <CustomerRow key={c.key} customer={c} />)}
            </div>
          </details>
        );
      })}

      {customers.length > 0 && (
        <div className="mt-5">
          <h3 className="eyebrow mb-2 text-champagne">Anfang, Mitte oder Ende des Monats?</h3>
          <div className="space-y-3 border border-champagne/15 p-3">
            {PARTS.map((p) => (
              <div key={p.key}>
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-vanilla/70">{p.label} <span className="text-vanilla/40">({p.days})</span></span>
                  <span className="text-vanilla">{parts[p.key].visits} Besuche</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden bg-champagne/10">
                  <div className="h-full bg-champagne/70" style={{ width: `${(parts[p.key].visits / maxVisits) * 100}%` }} />
                </div>
                <div className="mt-1 text-[0.65rem] text-vanilla/45">
                  an {parts[p.key].workdays} Arbeitstagen, also {perDay(p.key).toLocaleString("de-DE", { maximumFractionDigits: 1 })} pro Arbeitstag
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.65rem] leading-relaxed text-vanilla/45">
            Kunden können nur an deinen Studio-Tagen kommen. Vergleiche deshalb die Zahl pro Arbeitstag.
          </p>
        </div>
      )}

      {unclear.length > 0 && (
        <p className="mt-4 text-[0.65rem] leading-relaxed text-vanilla/45">
          Gleicher Name, aber verschiedene Kunden (getrennt gezählt): {unclear.join(", ")}.
        </p>
      )}
    </section>
  );
}
