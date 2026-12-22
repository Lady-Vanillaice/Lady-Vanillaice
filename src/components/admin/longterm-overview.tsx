import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LongtermIdeaEditor } from "@/components/admin/task-idea-editor";
import { createCashBookEntry } from "@/lib/cashbook.functions";
import { listLongtermClients, listLongtermTaskIdeas, updateLongtermEntry, type LongtermClient } from "@/lib/longterm.functions";
import { formatTaskDate, planLongtermTasks } from "@/lib/longterm-tasks";

/** Laufende Langzeiterziehungen mit Laufzeit-Ende, Aufgaben und Bearbeiten. */
export function LongtermOverview() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const listFn = useServerFn(listLongtermClients);
  const q = useQuery({ queryKey: ["longterm-clients"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const todayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const daysLeft = (bis: string) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86_400_000);
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  // Abgelaufene ausblenden (Wunsch 18.12.2026): nur laufende Langzeiterziehungen zeigen.
  const rows = (q.data ?? []).filter((c) => daysLeft(c.bis) >= 0);
  if (q.isLoading) return <p className="text-sm text-vanilla/50">Lade…</p>;
  if (q.error && !q.data) return <p className="text-sm text-bordeaux">Die Langzeiterziehungen konnten nicht geladen werden. Bitte lade die Seite neu.</p>;
  if (rows.length === 0) {
    return (
      <p className="border border-dashed border-champagne/20 p-6 text-center text-sm text-vanilla/50">Gerade läuft keine Langzeiterziehung.</p>
    );
  }
  // Gemeinsame Aufgaben-Tage aller laufenden Kunden (nächste 14 Tage).
  const horizon = new Date(Date.parse(`${todayKey}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = new Map<string, string[]>();
  for (const c of rows) {
    for (const d of planLongtermTasks(c, todayKey).dates) {
      if (d < todayKey || d > horizon) continue;
      upcoming.set(d, [...(upcoming.get(d) ?? []), c.kunde]);
    }
  }
  const upcomingDays = [...upcoming.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="border border-champagne/40 bg-champagne/[0.06] p-4">
      {upcomingDays.length > 0 && (
        <div className="mb-3 border-b border-champagne/20 pb-3">
          <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/50">Nächste Aufgaben-Tage (Erinnerung kommt am Tag per E-Mail)</div>
          <div className="space-y-0.5 text-sm">
            {upcomingDays.map(([d, names]) => (
              <div key={d} className={d === todayKey ? "text-amber-200" : "text-vanilla/80"}>
                <span className="inline-block w-24 font-medium">{d === todayKey ? "Heute" : formatTaskDate(d)}</span>
                {names.join(", ")}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
        {rows.map((c) => {
          const left = daysLeft(c.bis);
          const tone = left < 0 ? "text-bordeaux" : left <= 3 ? "text-amber-200" : "text-vanilla/70";
          return (
            <details key={c.id} className="border-b border-champagne/10 pb-2 last:border-0 last:pb-0">
              <summary className="cursor-pointer py-1 marker:text-champagne">
                <span className="font-medium text-vanilla">{c.kunde}</span>
                <span className="ml-2 text-xs uppercase tracking-[0.14em] text-champagne">{c.paket}</span>
                <span className={`mt-0.5 block pl-4 text-xs ${tone}`}>
                  bis {fmt(c.bis)}
                  {left < 0 ? " · abgelaufen" : left === 0 ? " · endet heute" : ` · noch ${left} ${left === 1 ? "Tag" : "Tage"}`}
                </span>
              </summary>
              <div className="space-y-2 pb-1 pl-4 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-vanilla/60">{c.summe.toLocaleString("de-DE")} €{c.summe !== c.betrag ? " gesamt" : ""}</span>
                  <button
                    type="button"
                    onClick={() => setEditingId(editingId === c.id ? null : c.id)}
                    className="border border-champagne/40 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10"
                  >
                    {editingId === c.id ? "Schließen" : "Bearbeiten"}
                  </button>
                </div>
                {editingId === c.id && <LongtermEditForm client={c} onDone={() => setEditingId(null)} />}
                <LongtermTaskDates client={c} todayKey={todayKey} />
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

/** Aufgaben-Termine eines Kunden passend zum Paket – Termin antippen = Idee notieren. */
function LongtermTaskDates({ client, todayKey }: { client: LongtermClient; todayKey: string }) {
  const ideasFn = useServerFn(listLongtermTaskIdeas);
  const ideasQ = useQuery({ queryKey: ["longterm-task-ideas"], queryFn: () => ideasFn(), staleTime: 60_000 });
  const plan = planLongtermTasks(client, todayKey);
  const nextDate = plan.dates.find((d) => d >= todayKey) ?? null;
  const [openDate, setOpenDate] = useState<string | null>(nextDate);
  if (!plan.dates.length && !plan.meta) return null;
  const ideas = (ideasQ.data ?? {}) as Record<string, string>;
  const ideaFor = (d: string) => ideas[`${client.kunde.trim().toLowerCase()}|${d}`] ?? "";
  const next = plan.dates.find((d) => d >= todayKey);
  return (
    <div className="w-full text-xs">
      <div className="text-vanilla/60">
        Aufgaben: {plan.done} von {plan.total} erledigt{next ? ` · nächste ${next === todayKey ? "heute" : formatTaskDate(next)}` : ""}
      </div>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Die Aufgaben stehen schon automatisch drin. Tag antippen: lesen, ändern, „Neue Aufgabe“ oder per WhatsApp schicken.</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {plan.dates.map((d) => {
          const has = Boolean(ideaFor(d));
          return (
            <button
              key={d}
              type="button"
              onClick={() => setOpenDate(openDate === d ? null : d)}
              className={`border px-1.5 py-0.5 ${openDate === d ? "bg-champagne/20 " : ""}${d === todayKey ? "border-amber-200 text-amber-200" : d < todayKey ? "border-champagne/10 text-vanilla/35" : "border-champagne/30 text-vanilla/80"}`}
            >
              {formatTaskDate(d)}{has ? " ✎" : ""}
            </button>
          );
        })}
      </div>
      {openDate && !ideasQ.isLoading && <LongtermIdeaEditor key={openDate} kunde={client.kunde} date={openDate} initial={ideaFor(openDate)} onDone={() => setOpenDate(null)} reroll phone={ideas[`__phone__|${client.kunde.trim().toLowerCase()}`] ?? ""} />}
    </div>
  );
}

function LongtermEditForm({ client, onDone }: { client: LongtermClient; onDone: () => void }) {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateLongtermEntry);
  const [kunde, setKunde] = useState(client.kunde);
  const [paket, setPaket] = useState(client.paket);
  const [betrag, setBetrag] = useState(String(client.betrag).replace(".", ","));
  const [zahlungsart, setZahlungsart] = useState(client.zahlungsart ?? "");
  const [bis, setBis] = useState(client.bis);
  const [notiz, setNotiz] = useState(client.notiz);
  const startDone = planLongtermTasks(client, new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date())).done;
  const [erledigt, setErledigt] = useState(String(startDone));
  const mut = useMutation({
    mutationFn: () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (!kunde.trim()) throw new Error("Bitte einen Namen eingeben.");
      if (!bis) throw new Error("Bitte „Laufzeit bis“ eintragen.");
      const done = Number(erledigt);
      const aufgabenErledigt = Number.isInteger(done) && done >= 0 && done !== startDone ? done : null;
      return updateFn({ data: { id: client.id, kunde: kunde.trim(), paket, betrag: amount, zahlungsart: zahlungsart || null, bis, notiz, aufgabenErledigt } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["longterm-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45";
  return (
    <div className="mt-2 w-full grid grid-cols-2 gap-2 border border-champagne/25 bg-card p-3">
      <label className={`${field} col-span-2`}>Name<input value={kunde} onChange={(e) => setKunde(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal" /></label>
      <label className={field}>Paket
        <select value={paket} onChange={(e) => setPaket(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          {["Basis", "Intensiv", "Premium", "Individuell"].map((p) => <option key={p}>{p}</option>)}
          {!["Basis", "Intensiv", "Premium", "Individuell"].includes(paket) && <option>{paket}</option>}
        </select>
      </label>
      <label className={field}>Betrag (€)<input inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          <option value="">—</option>
          {["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].map((m) => <option key={m}>{m}</option>)}
          {zahlungsart && !["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].includes(zahlungsart) && <option>{zahlungsart}</option>}
        </select>
      </label>
      <label className={field}>Laufzeit bis<input type="date" value={bis} onChange={(e) => setBis(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={`${field} col-span-2`}>Aufgaben schon erledigt<input inputMode="numeric" value={erledigt} onChange={(e) => setErledigt(e.target.value.replace(/\D/g, ""))} className="input-luxe w-full mt-1" /></label>
      <label className={`${field} col-span-2`}>Notiz<input value={notiz} onChange={(e) => setNotiz(e.target.value)} maxLength={500} className="input-luxe w-full mt-1 normal-case tracking-normal" /></label>
      <div className="col-span-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
          {mut.isPending ? "Speichere…" : "Speichern"}
        </button>
        <button type="button" onClick={onDone} className="text-xs text-vanilla/50 underline">Abbrechen</button>
        {mut.error && <span className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
      <LongtermTopUpForm client={client} onDone={onDone} />
    </div>
  );
}

/** Upgrade / Nachzahlung: eigene Kassenbuch-Zahlung mit eigenem Datum, gleiche Laufzeit. */
function LongtermTopUpForm({ client, onDone }: { client: LongtermClient; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const packages = ["Basis", "Intensiv", "Premium", "Individuell"];
  const tierIndex = ["Basis", "Intensiv", "Premium"].indexOf(client.paket);
  const [paket, setPaket] = useState(tierIndex >= 0 && tierIndex < 2 ? packages[tierIndex + 1] : client.paket);
  const [betrag, setBetrag] = useState("");
  const [datum, setDatum] = useState(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()));
  const [zahlungsart, setZahlungsart] = useState(client.zahlungsart ?? "");
  const [bis, setBis] = useState(client.bis);
  const mut = useMutation({
    mutationFn: () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte den nachgezahlten Betrag eingeben.");
      if (!zahlungsart) throw new Error("Bitte eine Zahlungsart auswählen.");
      if (!datum) throw new Error("Bitte das Zahlungsdatum eintragen.");
      if (!bis || bis < datum) throw new Error("„Laufzeit bis“ darf nicht vor dem Zahlungsdatum liegen.");
      const [y, m, d] = bis.split("-");
      const what = paket !== client.paket ? `Upgrade ${client.paket} → ${paket}` : "Nachzahlung";
      const notiz = [`Paket ${paket}`, `Laufzeit bis ${d}.${m}.${y}`, what].join(" · ");
      return createFn({ data: { studio: "Langzeiterziehung", datum, kunde: client.kunde, anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["longterm-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45";
  return (
    <div className="col-span-2 mt-2 grid grid-cols-2 gap-2 border-t border-champagne/20 pt-3">
      <div className="col-span-2 eyebrow text-champagne">Upgrade / Nachzahlung</div>
      <p className="col-span-2 text-[0.7rem] text-vanilla/55">Für eine zusätzliche Zahlung, z. B. wenn auf ein höheres Paket gewechselt wird. Sie erscheint im Kassenbuch mit eigenem Datum. Die alte Zahlung bleibt unverändert.</p>
      <label className={field}>Neues Paket
        <select value={paket} onChange={(e) => setPaket(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          {packages.map((p) => <option key={p}>{p}</option>)}
          {!packages.includes(paket) && <option>{paket}</option>}
        </select>
      </label>
      <label className={field}>Nachgezahlt (€)<input inputMode="decimal" placeholder="z. B. 100" value={betrag} onChange={(e) => setBetrag(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Bezahlt am<input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          <option value="">—</option>
          {["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].map((m) => <option key={m}>{m}</option>)}
          {zahlungsart && !["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].includes(zahlungsart) && <option>{zahlungsart}</option>}
        </select>
      </label>
      <label className={`${field} col-span-2`}>Laufzeit bis<input type="date" value={bis} onChange={(e) => setBis(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <div className="col-span-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
          {mut.isPending ? "Speichere…" : "Nachzahlung speichern"}
        </button>
        {mut.error && <span className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </div>
  );
}
