import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, X } from "lucide-react";
import { addDaysToKey, berlinDayKey } from "@/lib/berlin-day";
import {
  addItem, applyPackingChanges, generalParts, packingItems, packingTrips, removeItem, togglePacked,
  type PackingChange, type PackingList, type PackingPart,
} from "@/lib/packing-list";
import { listPackingList, savePackingEntries } from "@/lib/packing-list.functions";

const QUERY_KEY = ["packing-list"];

const dayLabel = (key: string, today: string) => {
  const date = new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", ...(key.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }).format(new Date(`${key}T12:00:00Z`));
  if (key === today) return `Heute · ${date}`;
  if (key === addDaysToKey(today, 1)) return `Morgen · ${date}`;
  return date;
};
const shortDay = (key: string) => new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${key}T12:00:00Z`));
/** „Heute · Dienstag, 22. Dezember“ oder „Mo., 28. Dez. bis Di., 29. Dez.“ */
const tripLabel = (days: string[], today: string) =>
  days.length === 1
    ? dayLabel(days[0], today)
    : `${days[0] === today ? "Heute" : days[0] === addDaysToKey(today, 1) ? "Morgen" : shortDay(days[0])} bis ${shortDay(days[days.length - 1])}`;
const timeLabel = (iso: string) => new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Was für die kommenden Gäste eingepackt werden soll: pro Tag, bei Tagen direkt hintereinander gemeinsam. */
export function PackingListOverview() {
  const qc = useQueryClient();
  const listFn = useServerFn(listPackingList);
  const saveFn = useServerFn(savePackingEntries);
  const q = useQuery({ queryKey: QUERY_KEY, queryFn: () => listFn(), refetchOnMount: "always" });

  const saveMut = useMutation({
    // Nacheinander speichern, damit bei schnellem Antippen immer der letzte Stand gilt.
    scope: { id: "packing-list" },
    mutationFn: (changes: PackingChange[]) => saveFn({ data: { changes } }),
    onError: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  /** Sofort anzeigen, dann speichern. */
  const save = (changes: PackingChange[]) => {
    const list = qc.getQueryData<PackingList>(QUERY_KEY);
    if (!list || changes.length === 0) return;
    void qc.cancelQueries({ queryKey: QUERY_KEY });
    qc.setQueryData<PackingList>(QUERY_KEY, applyPackingChanges(list, changes));
    saveMut.mutate(changes);
  };

  if (q.isLoading) return <p className="text-sm text-vanilla/50">Lade…</p>;
  if (!q.data) {
    return (
      <div className="border border-bordeaux/50 bg-bordeaux/10 p-4 text-sm text-vanilla/80">
        <p>Die Packliste konnte nicht geladen werden.</p>
        <button type="button" onClick={() => void q.refetch()} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem] mt-3">Erneut laden</button>
      </div>
    );
  }

  const today = berlinDayKey(new Date());
  const trips = packingTrips(q.data);
  const general = generalParts(q.data);

  return (
    <div className="space-y-8">
      {saveMut.isError && <p role="alert" className="border border-bordeaux/50 bg-bordeaux/10 p-3 text-sm text-vanilla/85">Das Speichern hat nicht geklappt. Bitte versuch es noch einmal.</p>}

      <section>
        <h2 className="mb-1 font-display text-2xl text-champagne">Immer dabei</h2>
        <p className="mb-3 text-xs text-vanilla/55">Sachen, die du unabhängig vom Gast mitnehmen willst.</p>
        <div className="border border-champagne/25 bg-card p-4">
          <Items parts={general} onChange={save} />
          {q.data.general.packed.length > 0 && (
            <button type="button" onClick={() => save(general.map(({ id, state }) => ({ id, state: { ...state, packed: [] } })))} className="mt-3 text-xs text-champagne/80 underline underline-offset-4 hover:text-champagne">
              Haken für die nächste Tasche entfernen
            </button>
          )}
        </div>
      </section>

      {trips.length === 0 && <p className="border border-dashed border-champagne/20 p-6 text-center text-sm text-vanilla/50">Es stehen gerade keine Termine an.</p>}

      {trips.map((trip) => (
        <section key={trip.days[trip.days.length - 1]}>
          <h2 className="mb-1 font-display text-2xl text-champagne">{tripLabel(trip.days, today)}</h2>
          <p className="mb-3 text-xs text-vanilla/55">
            {trip.days.length > 1 ? `${trip.days.length} Tage hintereinander, alles zusammen in einer Liste.` : "Alles für diesen Tag."}
          </p>
          <div className="border border-champagne/25 bg-card p-4">
            <Items parts={trip.parts} onChange={save} />
            {trip.guests.length > 0 && (
              <div className="mt-5 border-t border-champagne/15 pt-4">
                <h3 className="mb-2 text-xs uppercase tracking-[0.16em] text-champagne/80">Deine Gäste</h3>
                <ul className="space-y-3">
                  {trip.guests.map((guest) => (
                    <li key={guest.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <Link to="/admin/buchung/$id" params={{ id: guest.id }} className="break-words text-vanilla hover:text-champagne">{guest.name}</Link>
                        <p className="text-xs tabular-nums text-vanilla/55">
                          {trip.days.length > 1 && `${shortDay(berlinDayKey(guest.start))}, `}{timeLabel(guest.start)} Uhr
                          {guest.depositOpen && <span className="ml-2 text-amber-200">Anzahlung offen</span>}
                        </p>
                      </div>
                      <Link to="/admin/kunden" search={{ buchung: guest.id, von: "packliste" }} aria-label={`Wünsche von ${guest.name} ändern`} className="inline-flex shrink-0 items-center gap-1.5 py-1 text-xs text-champagne/80 underline underline-offset-4 hover:text-champagne">
                        <Pencil size={11} /> Wünsche
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function Items({ parts, onChange }: { parts: PackingPart[]; onChange: (changes: PackingChange[]) => void }) {
  const [text, setText] = useState("");
  const items = packingItems(parts);

  return (
    <>
      {items.length === 0 ? (
        <p className="text-sm text-vanilla/45">Nichts Besonderes eingetragen.</p>
      ) : (
        <ul className="divide-y divide-champagne/10">
          {items.map((item) => (
            <li key={item.key} className="flex items-start gap-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-2.5">
                <input type="checkbox" checked={item.packed} onChange={() => onChange(togglePacked(parts, item.key, !item.packed))} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c9a96a]" />
                <span className="min-w-0 break-words text-sm">
                  <span className={item.packed ? "text-vanilla/40 line-through" : "text-vanilla/90"}>{item.text}</span>
                  {item.names.length > 0 && <span className="block text-xs text-vanilla/45">für {item.names.join(", ")}</span>}
                </span>
              </label>
              <button type="button" aria-label={`${item.text} von der Packliste nehmen`} onClick={() => onChange(removeItem(parts, item.key))} className="p-2.5 text-vanilla/40 hover:text-vanilla">
                <X size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); onChange(addItem(parts, text)); setText(""); }} className="mt-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label="Etwas zur Packliste hinzufügen" placeholder="Noch etwas einpacken …" className="input-luxe min-w-0 flex-1" />
        <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen" className="btn-outline-gold !px-4 !py-2 disabled:opacity-40"><Plus size={16} /></button>
      </form>
    </>
  );
}
