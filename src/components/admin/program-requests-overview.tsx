import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, MessageCircle } from "lucide-react";
import { useContact } from "@/components/admin/customer-contact-field";
import { messageApp, messageLink, phoneWay } from "@/lib/customer-contact";
import { whatsappNumber } from "@/lib/preparation";
import { useCustomerLanguage } from "@/components/admin/customer-language-field";
import { berlinDayKey } from "@/lib/berlin-day";
import { createCashBookEntry } from "@/lib/cashbook.functions";
import { saveLongtermPhone } from "@/lib/longterm.functions";
import { PROGRAMS, programCashbookNote, programEndDate, programPackage, programReplyText, programSubject, type ProgramKind } from "@/lib/program-requests";
import { listProgramRequests, setProgramRequestStatus } from "@/lib/program-requests.functions";

type Req = Awaited<ReturnType<typeof listProgramRequests>>[number];

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(value));
const small = "py-2 text-[0.65rem] uppercase tracking-[0.14em] text-vanilla/60 hover:text-champagne disabled:opacity-40";

/** Anfragen von der Seite Keyholding bzw. Langzeiterziehung. */
export function ProgramRequestsOverview({ kind }: { kind: ProgramKind }) {
  const listFn = useServerFn(listProgramRequests);
  const q = useQuery({ queryKey: ["program-requests"], queryFn: () => listFn(), refetchInterval: 60_000 });
  const all = (q.data ?? []).filter((r) => r.kind === kind);
  const groups = [
    { title: "Neue Anfragen", items: all.filter((r) => r.status === "open") },
    { title: "Beantwortet – Zahlung offen", items: all.filter((r) => r.status === "answered") },
    { title: "Bezahlt", items: all.filter((r) => r.status === "paid") },
    { title: "Abgesagt", items: all.filter((r) => r.status === "declined") },
  ].filter((g) => g.items.length > 0);

  if (q.isLoading) return <p className="text-sm text-vanilla/60">Lädt…</p>;
  if (q.error && !q.data) return <p className="text-sm text-bordeaux">Die Anfragen konnten nicht geladen werden. Bitte lade die Seite neu.</p>;
  if (groups.length === 0) {
    return <p className="border border-dashed border-champagne/20 p-6 text-center text-sm text-vanilla/50">Noch keine Anfragen.</p>;
  }
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="eyebrow mb-3">{g.title} ({g.items.length})</div>
          <div className="space-y-3">{g.items.map((r) => <RequestCard key={r.id} request={r} />)}</div>
        </div>
      ))}
    </div>
  );
}

function RequestCard({ request: r }: { request: Req }) {
  const qc = useQueryClient();
  const setFn = useServerFn(setProgramRequestStatus);
  const [paying, setPaying] = useState(false);
  const statusMut = useMutation({
    mutationFn: (status: "open" | "answered" | "declined" | "delete") => setFn({ data: { id: r.id, status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["program-requests"] }),
  });
  const active = r.status === "open" || r.status === "answered";
  const pkg = programPackage(r.kind, r.paket);
  const lang = useCustomerLanguage({ email: r.email }).data?.lang ?? "de";
  const way = phoneWay(useContact({ email: r.email, phone: r.whatsapp }).way);
  const reply = programReplyText(r.kind, r.name, r.paket, lang);
  const markAnswered = () => { if (r.status === "open") statusMut.mutate("answered"); };
  const subject = encodeURIComponent(programSubject(r.kind, lang));

  return (
    <div className={`border p-4 text-sm ${r.status === "open" ? "border-amber-200/40 bg-amber-200/[0.04]" : "border-champagne/20 bg-card"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium text-vanilla">{r.name}</span>
        <span className="text-[0.7rem] text-vanilla/50">{dateLabel(r.created_at)}</span>
      </div>
      <div className="mt-1 text-champagne">{pkg ? `${pkg.name}${r.status !== "paid" && pkg.price != null ? ` · ${pkg.price} €` : ""}` : r.paket ?? "Noch unentschieden"}</div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-vanilla/70">
        {r.whatsapp && <span>{messageApp(way)} {r.whatsapp}</span>}
        {r.email && <span className="break-all">{r.email}</span>}
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-vanilla/80">„{r.message}“</p>
      {r.status === "paid" && (
        <div className="mt-2 text-xs text-champagne">
          Bezahlt{r.paidAmount != null ? `: ${r.paidAmount} €` : ""}{r.paidAt ? ` am ${r.paidAt.split("-").reverse().join(".")}` : ""} · steht im Kassenbuch
        </div>
      )}

      {paying ? <PaidForm request={r} onDone={() => setPaying(false)} /> : (
        <>
          {active && (
            <div className="mt-3 flex flex-wrap gap-2">
              {r.whatsapp && (
                <a {...messageLink(way, { number: whatsappNumber(r.whatsapp) }, reply)} onClick={markAnswered} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">
                  <MessageCircle size={13} /> Per {messageApp(way)} antworten
                </a>
              )}
              {r.email && (
                <a href={`mailto:${r.email}?subject=${subject}&body=${encodeURIComponent(reply)}`} onClick={markAnswered} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">
                  <Mail size={13} /> Per E-Mail antworten
                </a>
              )}
              <button type="button" onClick={() => setPaying(true)} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">Bezahlt – ins Kassenbuch</button>
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4">
            {r.status === "open" && <button type="button" disabled={statusMut.isPending} onClick={() => statusMut.mutate("answered")} className={small}>Schon beantwortet</button>}
            {active && <button type="button" disabled={statusMut.isPending} onClick={() => statusMut.mutate("declined")} className={small}>Absagen</button>}
            {(r.status === "answered" || r.status === "declined") && <button type="button" disabled={statusMut.isPending} onClick={() => statusMut.mutate("open")} className={small}>Wieder auf neu</button>}
            <button type="button" disabled={statusMut.isPending} onClick={() => { if (window.confirm("Anfrage wirklich löschen?")) statusMut.mutate("delete"); }} className={small}>Löschen</button>
            {statusMut.error && <span className="text-xs text-bordeaux">{(statusMut.error as Error).message}</span>}
          </div>
        </>
      )}
    </div>
  );
}

function PaidForm({ request: r, onDone }: { request: Req; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const phoneFn = useServerFn(saveLongtermPhone);
  const setFn = useServerFn(setProgramRequestStatus);
  const program = PROGRAMS[r.kind];
  const [name, setName] = useState(r.name);
  const [paket, setPaket] = useState(r.paket ?? "");
  const [betrag, setBetrag] = useState(String(programPackage(r.kind, r.paket)?.price ?? ""));
  const [datum, setDatum] = useState(() => berlinDayKey(new Date()));
  const [customUntil, setCustomUntil] = useState("");
  const [zahlungsart, setZahlungsart] = useState("PayPal");
  // Merkt sich, dass die Zahlung schon im Kassenbuch steht, damit ein zweiter Versuch sie nicht doppelt einträgt.
  const booked = useRef(false);
  const until = customUntil || (datum ? programEndDate(datum, programPackage(r.kind, paket)) : "");

  const mut = useMutation({
    mutationFn: async () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (!name.trim()) throw new Error("Bitte den Namen eintragen.");
      if (!datum) throw new Error("Bitte das Zahlungsdatum eintragen.");
      if (until < datum) throw new Error("„Laufzeit bis“ darf nicht vor dem Zahlungsdatum liegen.");
      if (!booked.current) {
        await createFn({ data: { studio: program.studio, datum, kunde: name.trim(), anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: programCashbookNote(r.kind, paket || null, until) } });
        booked.current = true;
      }
      // Nummer beim Kunden speichern, damit die Aufgaben per WhatsApp-Knopf direkt an ihn gehen.
      if (r.kind === "langzeit" && r.whatsapp) await phoneFn({ data: { kunde: name.trim(), phone: r.whatsapp } });
      await setFn({ data: { id: r.id, status: "paid", paidAt: datum, paidPaket: paket || "Individuell", paidAmount: amount } });
    },
    onSuccess: async () => {
      await Promise.all(["program-requests", "cashbook", "longterm-clients"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      onDone();
    },
  });
  const field = "block min-w-0 text-[0.65rem] uppercase tracking-[0.1em] text-vanilla/60";
  const input = "input-luxe mt-1 w-full min-w-0";
  return (
    <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="mt-3 grid grid-cols-2 gap-3 border-t border-champagne/15 pt-3">
      <label className={`${field} col-span-2`}>Name (echter Name, wenn bekannt)<input required value={name} onChange={(e) => setName(e.target.value)} className={input} /></label>
      <label className={field}>{r.kind === "keyholding" ? "Laufzeit" : "Paket"}
        <select
          value={paket}
          onChange={(e) => {
            setPaket(e.target.value);
            setCustomUntil("");
            const price = programPackage(r.kind, e.target.value)?.price;
            if (price != null) setBetrag(String(price));
          }}
          className={input}
        >
          {program.packages.map((p) => <option key={p.name}>{p.name}</option>)}
          <option value="">Individuell</option>
        </select>
      </label>
      <label className={field}>Betrag (€)<input required inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className={input} /></label>
      <label className={field}>Bezahlt am<input required type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className={input} /></label>
      <label className={field}>Läuft bis<input type="date" value={until} min={datum} onChange={(e) => setCustomUntil(e.target.value)} className={input} /></label>
      <label className={`${field} col-span-2`}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className={input}>
          <option>PayPal</option><option>Überweisung</option><option>Bar</option><option>Karte</option><option>Sonstige</option>
        </select>
      </label>
      <p className="col-span-2 text-xs text-vanilla/50">Kommt ins Kassenbuch als „{program.studio}“.</p>
      <div className="col-span-2 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={mut.isPending} className="btn-gold !py-2.5 !px-4 !text-[0.65rem] disabled:opacity-40">{mut.isPending ? "Speichert…" : "Zahlung speichern"}</button>
        <button type="button" onClick={onDone} className={small}>Abbrechen</button>
        {mut.error && <span role="alert" className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </form>
  );
}
