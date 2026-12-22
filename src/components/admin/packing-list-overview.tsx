import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, X } from "lucide-react";
import { addDaysToKey, berlinDayKey } from "@/lib/berlin-day";
import { GENERAL_PACKING_ID, packingItems, packingKey, type PackingItem, type PackingList, type PackingState } from "@/lib/packing-list";
import { listPackingList, savePackingEntry } from "@/lib/packing-list.functions";

const QUERY_KEY = ["packing-list"];

const dayLabel = (key: string, today: string) => {
  const date = new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", ...(key.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }).format(new Date(`${key}T12:00:00Z`));
  if (key === today) return `Heute · ${date}`;
  if (key === addDaysToKey(today, 1)) return `Morgen · ${date}`;
  return date;
};
const timeLabel = (iso: string) => new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Was für die kommenden Gäste eingepackt werden soll, nach Tagen sortiert und zum Abhaken. */
export function PackingListOverview() {
  const qc = useQueryClient();
  const listFn = useServerFn(listPackingList);
  const saveFn = useServerFn(savePackingEntry);
  const q = useQuery({ queryKey: QUERY_KEY, queryFn: () => listFn(), refetchOnMount: "always" });

  const saveMut = useMutation({
    // Nacheinander speichern, damit bei schnellem Antippen immer der letzte Stand gilt.
    scope: { id: "packing-list" },
    mutationFn: (data: { id: string; state: PackingState }) => saveFn({ data }),
    onError: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  /** Sofort anzeigen, dann speichern. */
  const update = (id: string, change: (state: PackingState) => PackingState) => {
    void qc.cancelQueries({ queryKey: QUERY_KEY });
    const list = qc.getQueryData<PackingList>(QUERY_KEY);
    if (!list) return;
    const current = id === GENERAL_PACKING_ID ? list.general : list.entries.find((entry) => entry.bookingId === id)?.state;
    if (!current) return;
    const state = change(current);
    qc.setQueryData<PackingList>(QUERY_KEY, {
      general: id === GENERAL_PACKING_ID ? state : list.general,
      entries: list.entries.map((entry) => (entry.bookingId === id ? { ...entry, state } : entry)),
    });
    saveMut.mutate({ id, state });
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
  const days = new Map<string, PackingList["entries"]>();
  for (const entry of q.data.entries) {
    const key = berlinDayKey(entry.start);
    days.set(key, [...(days.get(key) ?? []), entry]);
  }

  return (
    <div className="space-y-8">
      {saveMut.isError && <p role="alert" className="border border-bordeaux/50 bg-bordeaux/10 p-3 text-sm text-vanilla/85">Das Speichern hat nicht geklappt. Bitte versuch es noch einmal.</p>}

      <section>
        <h2 className="mb-1 font-display text-2xl text-champagne">Immer dabei</h2>
        <p className="mb-3 text-xs text-vanilla/55">Sachen, die du unabhängig vom Gast mitnehmen willst.</p>
        <div className="border border-champagne/25 bg-card p-4">
          <Items
            items={packingItems({ wishes: [], state: q.data.general })}
            state={q.data.general}
            onChange={(change) => update(GENERAL_PACKING_ID, change)}
          />
          {q.data.general.packed.length > 0 && (
            <button type="button" onClick={() => update(GENERAL_PACKING_ID, (state) => ({ ...state, packed: [] }))} className="mt-3 text-xs text-champagne/80 underline underline-offset-4 hover:text-champagne">
              Haken für die nächste Tasche entfernen
            </button>
          )}
        </div>
      </section>

      {days.size === 0 && <p className="border border-dashed border-champagne/20 p-6 text-center text-sm text-vanilla/50">Es stehen gerade keine Termine an.</p>}

      {[...days.entries()].map(([key, entries]) => (
        <section key={key}>
          <h2 className="mb-3 font-display text-2xl text-champagne">{dayLabel(key, today)}</h2>
          <div className="space-y-3">
            {entries.map((entry) => (
              <article key={entry.bookingId} className="border border-champagne/25 bg-card p-4">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="font-display text-lg text-vanilla">
                    <Link to="/admin/buchung/$id" params={{ id: entry.bookingId }} className="hover:text-champagne">{entry.name}</Link>
                    {entry.depositOpen && <span className="ml-2 font-sans text-xs text-amber-200">Anzahlung offen</span>}
                  </h3>
                  <span className="text-sm tabular-nums text-vanilla/60">{timeLabel(entry.start)} Uhr</span>
                </div>
                <Items items={packingItems(entry)} state={entry.state} onChange={(change) => update(entry.bookingId, change)} />
                <Link to="/admin/kunden" search={{ buchung: entry.bookingId, von: "packliste" }} className="mt-3 inline-flex items-center gap-1.5 text-xs text-champagne/80 underline underline-offset-4 hover:text-champagne">
                  <Pencil size={11} /> Dauerhafte Wünsche ändern
                </Link>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Items({ items, state, onChange }: { items: PackingItem[]; state: PackingState; onChange: (change: (state: PackingState) => PackingState) => void }) {
  const [text, setText] = useState("");
  const toggle = (key: string) =>
    onChange((s) => ({ ...s, packed: s.packed.includes(key) ? s.packed.filter((entry) => entry !== key) : [...s.packed, key] }));
  const remove = (item: PackingItem) => {
    const key = packingKey(item.text);
    onChange((s) => ({
      packed: s.packed.filter((entry) => entry !== key),
      extra: s.extra.filter((entry) => packingKey(entry) !== key),
      hidden: item.source === "eigen" ? s.hidden : [...s.hidden, key],
    }));
  };
  const add = () => {
    const value = text.trim();
    if (!value) return;
    const key = packingKey(value);
    // Vorher ausgeblendetes wieder zeigen, sonst als eigenen Zusatz aufnehmen.
    if (!items.some((item) => packingKey(item.text) === key)) {
      onChange((s) => ({ ...s, hidden: s.hidden.filter((entry) => entry !== key), extra: [...s.extra.filter((entry) => packingKey(entry) !== key), value] }));
    }
    setText("");
  };

  return (
    <>
      {items.length === 0 ? (
        <p className="text-sm text-vanilla/45">Nichts Besonderes eingetragen.</p>
      ) : (
        <ul className="divide-y divide-champagne/10">
          {items.map((item) => {
            const key = packingKey(item.text);
            const done = state.packed.includes(key);
            return (
              <li key={key} className="flex items-start gap-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-2.5">
                  <input type="checkbox" checked={done} onChange={() => toggle(key)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c9a96a]" />
                  <span className={`min-w-0 break-words text-sm ${done ? "text-vanilla/40 line-through" : "text-vanilla/90"}`}>
                    {item.text}
                    {item.source === "buchung" && <span className="ml-2 inline-block text-xs text-vanilla/45">aus der Buchung</span>}
                  </span>
                </label>
                <button type="button" aria-label={`${item.text} von der Packliste nehmen`} onClick={() => remove(item)} className="p-2.5 text-vanilla/40 hover:text-vanilla">
                  <X size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="mt-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label="Etwas zur Packliste hinzufügen" placeholder="Noch etwas einpacken …" className="input-luxe min-w-0 flex-1" />
        <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen" className="btn-outline-gold !px-4 !py-2 disabled:opacity-40"><Plus size={16} /></button>
      </form>
    </>
  );
}
