import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LongtermIdeaEditor } from "@/components/admin/task-idea-editor";
import { addDaysToKey, berlinDayKey } from "@/lib/berlin-day";
import { createCashBookEntry } from "@/lib/cashbook.functions";
import { listLongtermTaskIdeas } from "@/lib/longterm.functions";
import { formatTaskDate } from "@/lib/longterm-tasks";
import { PREP_PACKAGES, PREP_PRICES_SLUG, daysBetween, parsePrepPrices, prepDates, prepIdeaKunde, prepMessagesLabel, prepPackage, prepPrice, type PrepClient } from "@/lib/preparation";
import { listPreparationClients, listPreparationRequests, setPreparationRequestStatus } from "@/lib/preparation.functions";
import { getSiteContent, upsertSiteContent } from "@/lib/site-content.functions";

/** Laufende Vorbereitungen, offene Anfragen und Wochenpreise. */
export function PreparationOverview() {
  const listFn = useServerFn(listPreparationClients);
  const q = useQuery({ queryKey: ["preparation-clients"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const requestsFn = useServerFn(listPreparationRequests);
  const requestsQ = useQuery({ queryKey: ["preparation-requests"], queryFn: () => requestsFn(), refetchInterval: 5 * 60_000 });
  const openRequests = (requestsQ.data ?? []).filter((r) => r.status === "open").length;
  const todayKey = berlinDayKey(new Date());
  // Nach der Session noch 3 Tage zeigen, dann verschwindet der Eintrag.
  const rows = (q.data ?? []).filter((c) => c.sessionKey >= addDaysToKey(todayKey, -3));
  const horizon = new Date(Date.parse(`${todayKey}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = new Map<string, string[]>();
  for (const c of rows) {
    for (const d of prepDates(c.paket, c.ab, c.sessionKey)) {
      if (d < todayKey || d > horizon) continue;
      upcoming.set(d, [...(upcoming.get(d) ?? []), c.kunde]);
    }
  }
  const upcomingDays = [...upcoming.entries()].sort(([a], [b]) => a.localeCompare(b));
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  if (q.isLoading || requestsQ.isLoading) return <p className="text-sm text-vanilla/50">Lade…</p>;
  if ((q.error && !q.data) || (requestsQ.error && !requestsQ.data)) return <p className="text-sm text-bordeaux">Die Vorbereitungen konnten nicht geladen werden. Bitte lade die Seite neu.</p>;
  if (rows.length === 0 && openRequests === 0) {
    return (
      <div className="border border-champagne/40 bg-champagne/[0.06] p-4">
        <p className="text-sm text-vanilla/50">Gerade läuft keine Vorbereitung. Sie erscheint hier, sobald du eine Buchung mit Vorbereitung bestätigst oder eine Anfrage als bezahlt markierst.</p>
        <PreparationPriceForm />
      </div>
    );
  }
  return (
    <div className="border border-champagne/40 bg-champagne/[0.06] p-4">
      <PreparationRequests />
      {upcomingDays.length > 0 && (
        <div className="mb-3 border-b border-champagne/20 pb-3">
          <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/50">Nächste Nachrichten-Tage (Erinnerung kommt am Tag aufs Handy und per E-Mail)</div>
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
        {rows.map((c) => (
          <div key={c.bookingId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-champagne/15 pb-2 last:border-0">
            {c.source === "anfrage" ? (
              <span className="font-medium text-vanilla">{c.kunde} <span className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/45">· später gebucht</span></span>
            ) : (
              <Link to="/admin/buchung/$id" params={{ id: c.bookingId }} className="font-medium text-vanilla hover:text-champagne">{c.kunde}</Link>
            )}
            <div className="text-xs text-vanilla/70">
              {c.paket} · {prepMessagesLabel(prepPackage(c.paket).perWeek)}{c.preis ? ` · ${c.preis} €` : ""}
            </div>
            <div className={`w-full text-xs ${c.sessionKey <= todayKey ? "text-amber-200" : "text-vanilla/60"}`}>
              Session am {fmt(c.sessionKey)}{c.phone ? ` · WhatsApp ${c.phone}` : ""}
            </div>
            <PreparationDates client={c} todayKey={todayKey} />
          </div>
        ))}
      </div>
      <PreparationPriceForm />
    </div>
  );
}

function PreparationDates({ client, todayKey }: { client: PrepClient; todayKey: string }) {
  const ideasFn = useServerFn(listLongtermTaskIdeas);
  const ideasQ = useQuery({ queryKey: ["longterm-task-ideas"], queryFn: () => ideasFn(), staleTime: 60_000 });
  const dates = prepDates(client.paket, client.ab, client.sessionKey);
  const [openDate, setOpenDate] = useState<string | null>(dates.find((d) => d >= todayKey) ?? null);
  if (!dates.length) return null;
  const ideaKunde = prepIdeaKunde(client.bookingId);
  const ideas = (ideasQ.data ?? {}) as Record<string, string>;
  const ideaFor = (d: string) => ideas[`${ideaKunde.toLowerCase()}|${d}`] ?? "";
  const done = dates.filter((d) => d < todayKey).length;
  const next = dates.find((d) => d >= todayKey);
  return (
    <details className="w-full text-xs" open={next === todayKey}>
      <summary className="cursor-pointer text-vanilla/60 hover:text-champagne">
        Nachrichten: {done} von {dates.length} geschickt{next ? ` · nächste ${next === todayKey ? "heute" : formatTaskDate(next)}` : ""}
      </summary>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Die Texte stehen schon automatisch drin, passend zu seinen Vorlieben und Tabus. Lesen, ändern, „Neue Nachricht“ oder direkt per WhatsApp schicken.</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setOpenDate(openDate === d ? null : d)}
            className={`border px-1.5 py-0.5 ${openDate === d ? "bg-champagne/20 " : ""}${d === todayKey ? "border-amber-200 text-amber-200" : d < todayKey ? "border-champagne/10 text-vanilla/35" : "border-champagne/30 text-vanilla/80"}`}
          >
            {formatTaskDate(d)}{ideaFor(d) ? " ✎" : ""}
          </button>
        ))}
      </div>
      {openDate && (
        <LongtermIdeaEditor key={openDate} kunde={ideaKunde} label={client.kunde} date={openDate} initial={ideaFor(openDate)} onDone={() => setOpenDate(null)} reroll phone={client.phone || ideas[`__phone__|${ideaKunde.toLowerCase()}`] || ""} />
      )}
    </details>
  );
}

/** Spätere Anfragen über die Seite /vorbereitung: erst nach Zahlung startet die Vorbereitung. */
function PreparationRequests() {
  const listFn = useServerFn(listPreparationRequests);
  const q = useQuery({ queryKey: ["preparation-requests"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const open = (q.data ?? []).filter((r) => r.status === "open");
  const [payingId, setPayingId] = useState<string | null>(null);
  if (!open.length) return null;
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  return (
    <div className="mb-3 border-b border-champagne/20 pb-3">
      <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-amber-200">Neue Anfragen – Zahlung noch offen ({open.length})</div>
      <div className="space-y-2">
        {open.map((r) => (
          <div key={r.id} className="border border-amber-200/30 bg-amber-200/[0.04] p-2 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium text-vanilla">{r.name}</span>
              <span className="text-vanilla/70">{r.paket} · {r.preis} € (angefragt)</span>
            </div>
            <div className="text-vanilla/60">
              Session am {fmt(r.sessionDate)} · WhatsApp {r.phone}{r.email ? ` · ${r.email}` : ""}
            </div>
            {r.message && <div className="mt-1 whitespace-pre-wrap text-vanilla/55">„{r.message}“</div>}
            {payingId === r.id ? (
              <PreparationPaidForm request={r} onDone={() => setPayingId(null)} />
            ) : (
              <PreparationRequestActions id={r.id} onPaid={() => setPayingId(r.id)} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function PreparationRequestActions({ id, onPaid }: { id: string; onPaid: () => void }) {
  const qc = useQueryClient();
  const setFn = useServerFn(setPreparationRequestStatus);
  const mut = useMutation({
    mutationFn: () => setFn({ data: { id, status: "delete" } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["preparation-requests"] }),
  });
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" onClick={onPaid} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem]">Bezahlt – Vorbereitung starten</button>
      <button
        type="button"
        disabled={mut.isPending}
        onClick={() => { if (window.confirm("Anfrage wirklich löschen?")) mut.mutate(); }}
        className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-bordeaux"
      >
        Löschen
      </button>
      {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
    </div>
  );
}

function PreparationPaidForm({ request, onDone }: { request: { id: string; name: string; paket: string; preis: number; sessionDate: string }; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const setFn = useServerFn(setPreparationRequestStatus);
  const pricesFn = useServerFn(getSiteContent);
  const pricesQ = useQuery({ queryKey: ["site-content", PREP_PRICES_SLUG], queryFn: () => pricesFn({ data: { slug: PREP_PRICES_SLUG } }) });
  const [datum, setDatum] = useState(() => berlinDayKey(new Date()));
  // Preis ab dem Zahlungstag neu berechnen (zahlt er später, wird es günstiger).
  const suggested = prepPrice(parsePrepPrices(pricesQ.data?.body)[prepPackage(request.paket).key], Math.max(0, daysBetween(datum, request.sessionDate)));
  const [betrag, setBetrag] = useState<string | null>(null);
  const [zahlungsart, setZahlungsart] = useState("PayPal");
  const amountText = betrag ?? String(suggested);
  const mut = useMutation({
    mutationFn: async () => {
      const amount = Number(amountText.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (datum >= request.sessionDate) throw new Error("Das Zahlungsdatum muss vor der Session liegen.");
      const notiz = `Paket ${request.paket} · Session am ${request.sessionDate.split("-").reverse().join(".")}`;
      await createFn({ data: { studio: "Vorbereitung", datum, kunde: request.name, anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz } });
      await setFn({ data: { id: request.id, status: "paid", paidAt: datum, preis: amount } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["preparation-requests"] }),
        qc.invalidateQueries({ queryKey: ["preparation-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55";
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      <label className={field}>Bezahlt am<input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Betrag (€)<input inputMode="decimal" value={amountText} onChange={(e) => setBetrag(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe mt-1 w-full">
          <option>PayPal</option><option>Überweisung</option><option>Bar</option><option>Karte</option><option>Sonstige</option>
        </select>
      </label>
      <div className="col-span-3 text-[0.65rem] text-vanilla/45">Preis ab Zahlungstag: {suggested} € · kommt ins Kassenbuch als „Vorbereitung“, die Nachrichten-Tage starten ab dem Zahlungstag.</div>
      <div className="col-span-3 flex items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Zahlung speichern"}
        </button>
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </div>
  );
}

function PreparationPriceForm() {
  const qc = useQueryClient();
  const getFn = useServerFn(getSiteContent);
  const saveFn = useServerFn(upsertSiteContent);
  const q = useQuery({ queryKey: ["site-content", PREP_PRICES_SLUG], queryFn: () => getFn({ data: { slug: PREP_PRICES_SLUG } }) });
  const current = parsePrepPrices(q.data?.body);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const values = draft ?? Object.fromEntries(PREP_PACKAGES.map((p) => [p.key, String(current[p.key])]));
  const mut = useMutation({
    mutationFn: () => {
      const out: Record<string, number> = {};
      for (const p of PREP_PACKAGES) {
        const n = Number(String(values[p.key] ?? "").replace(/\D/g, ""));
        if (!Number.isFinite(n) || n <= 0) throw new Error(`Bitte einen Preis für ${p.key} eingeben.`);
        out[p.key] = Math.round(n);
      }
      return saveFn({ data: { slug: PREP_PRICES_SLUG, body: JSON.stringify(out) } });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["site-content", PREP_PRICES_SLUG] });
      setDraft(null);
    },
  });
  return (
    <details className="mt-3 border-t border-champagne/20 pt-3 text-xs">
      <summary className="cursor-pointer text-vanilla/60 hover:text-champagne">
        Preise pro Woche: {PREP_PACKAGES.map((p) => `${p.key} ${current[p.key]} €`).join(" · ")}
      </summary>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {PREP_PACKAGES.map((p) => (
          <label key={p.key} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55">
            {p.key} (€/Woche)
            <input
              inputMode="numeric"
              value={values[p.key] ?? ""}
              onChange={(e) => setDraft({ ...values, [p.key]: e.target.value.replace(/\D/g, "") })}
              className="input-luxe mt-1 w-full"
            />
          </label>
        ))}
      </div>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Im Kalender wird der Preis nach den Tagen bis zum Termin berechnet und auf 5 € gerundet.</div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" disabled={mut.isPending || !draft} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Preise speichern"}
        </button>
        {mut.isSuccess && !draft && <span className="text-champagne">Gespeichert</span>}
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </details>
  );
}
