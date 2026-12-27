import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Mail, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { createCashBookEntry } from "@/lib/cashbook.functions";
import { listWornItemsRequests, sendWornItemsOffer, setWornItemsStatus } from "@/lib/worn-items.functions";
import { useContact } from "@/components/admin/customer-contact-field";
import { messageApp, messageLink, phoneWay } from "@/lib/customer-contact";
import { whatsappNumber } from "@/lib/countdown-share";
import { useCustomerLanguage } from "@/components/admin/customer-language-field";
import { WORN_ITEMS_STUDIO, roundTo5, wornItemsOfferMessage } from "@/lib/worn-items";

export const Route = createFileRoute("/_authenticated/admin/waesche")({
  head: () => ({
    meta: [
      { title: "Getragene Wäsche — Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminWornItemsPage,
});

type Req = Awaited<ReturnType<typeof listWornItemsRequests>>[number];

const todayKey = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(value));
const parseEuro = (text: string) => Number(text.replace(/\s|€/g, "").replace(",", "."));

function AdminWornItemsPage() {
  const listFn = useServerFn(listWornItemsRequests);
  const q = useQuery({ queryKey: ["worn-items-requests"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const all = q.data ?? [];
  const groups: { title: string; items: Req[] }[] = [
    { title: "Neu – Preisvorschlag schicken", items: all.filter((r) => r.status === "open") },
    { title: "Angebot geschickt – Zahlung offen", items: all.filter((r) => r.status === "offered") },
    { title: "Bezahlt", items: all.filter((r) => r.status === "paid") },
    { title: "Abgesagt", items: all.filter((r) => r.status === "declined") },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={<>Getragene <em className="font-script gold-text not-italic">Wäsche</em></>}
        intro="Anfragen von der Seite „Getragene Wäsche“. Preisvorschlag schicken, nach der Zahlung auf „Bezahlt“ – dann steht es im Kassenbuch."
      />
      <section className="py-16">
        <div className="container-luxe max-w-3xl">
          <Link to="/admin" className="btn-outline-gold mb-6 !py-2 !px-4 !text-[0.65rem]">
            <ArrowLeft size={12} /> Zum Admin-Bereich
          </Link>
          {q.isLoading && <p className="text-sm text-vanilla/60">Lädt…</p>}
          {q.error && <p className="text-sm text-bordeaux">{(q.error as Error).message}</p>}
          {q.data && all.length === 0 && <p className="text-sm text-vanilla/60">Noch keine Anfragen.</p>}
          {groups.filter((g) => g.items.length).map((g) => (
            <div key={g.title} className="mb-8">
              <div className="eyebrow mb-3">{g.title} ({g.items.length})</div>
              <div className="space-y-3">
                {g.items.map((r) => <RequestCard key={r.id} request={r} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function RequestCard({ request: r }: { request: Req }) {
  const qc = useQueryClient();
  const setFn = useServerFn(setWornItemsStatus);
  const [mode, setMode] = useState<"offer" | "paid" | null>(r.status === "open" ? "offer" : null);
  const statusMut = useMutation({
    mutationFn: (status: "open" | "declined" | "delete") => setFn({ data: { id: r.id, status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["worn-items-requests"] }),
  });
  const small = "text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-champagne";
  return (
    <div className={`border p-4 text-sm ${r.status === "open" ? "border-amber-200/40 bg-amber-200/[0.04]" : "border-champagne/20 bg-card"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium text-vanilla">{r.name}</span>
        <span className="text-[0.7rem] text-vanilla/45">{dateLabel(r.created_at)}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {r.whatsapp && <span className="text-champagne">WhatsApp {r.whatsapp}</span>}
        {r.email && <a href={`mailto:${r.email}`} className="text-vanilla/70 hover:text-champagne">{r.email}</a>}
      </div>
      {r.items.length > 0 && <div className="mt-2 text-xs text-vanilla/70">Interesse: {r.items.join(", ")}</div>}
      {(r.color || r.material) && <div className="mt-1 text-xs text-vanilla/70">{[r.color && `Farbe: ${r.color}`, r.material && `Material: ${r.material}`].filter(Boolean).join(" · ")}</div>}
      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-vanilla/80">„{r.wishes}“</p>

      {r.offerPrice != null && (
        <div className="mt-3 border-t border-champagne/15 pt-2 text-xs text-vanilla/70">
          <span className="text-champagne">Dein Angebot: {r.offerPrice} €</span>
          {r.offeredAt && <> · geschickt am {dateLabel(r.offeredAt)} per {r.offeredVia === "email" ? "E-Mail" : "Nachricht"}</>}
          {r.offerText && <div className="mt-1 whitespace-pre-wrap text-vanilla/55">{r.offerText}</div>}
        </div>
      )}
      {r.status === "paid" && (
        <div className="mt-2 text-xs text-champagne">Bezahlt{r.paidAmount != null ? `: ${r.paidAmount} €` : ""}{r.paidAt ? ` am ${r.paidAt.split("-").reverse().join(".")}` : ""} · steht im Kassenbuch</div>
      )}

      {mode === "offer" && <OfferForm request={r} onDone={() => setMode(null)} />}
      {mode === "paid" && <PaidForm request={r} onDone={() => setMode(null)} />}

      {mode === null && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {r.status !== "paid" && r.status !== "declined" && (
            <>
              <button type="button" onClick={() => setMode("paid")} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem]">Bezahlt – ins Kassenbuch</button>
              <button type="button" onClick={() => setMode("offer")} className={small}>{r.offerPrice != null ? "Angebot ändern" : "Preisvorschlag schicken"}</button>
              <button type="button" disabled={statusMut.isPending} onClick={() => statusMut.mutate("declined")} className={small}>Absagen</button>
            </>
          )}
          {r.status === "declined" && (
            <button type="button" disabled={statusMut.isPending} onClick={() => statusMut.mutate("open")} className={small}>Wieder öffnen</button>
          )}
          <button
            type="button"
            disabled={statusMut.isPending}
            onClick={() => { if (window.confirm("Anfrage wirklich löschen?")) statusMut.mutate("delete"); }}
            className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/40 hover:text-bordeaux"
          >
            Löschen
          </button>
          {statusMut.error && <span className="text-xs text-bordeaux">{(statusMut.error as Error).message}</span>}
        </div>
      )}
    </div>
  );
}

function OfferForm({ request: r, onDone }: { request: Req; onDone: () => void }) {
  const qc = useQueryClient();
  const offerFn = useServerFn(sendWornItemsOffer);
  const lang = useCustomerLanguage({ email: r.email }).data?.lang ?? "de";
  const way = phoneWay(useContact({ email: r.email, phone: r.whatsapp }).way);
  const [price, setPrice] = useState(r.offerPrice != null ? String(r.offerPrice) : "");
  const [text, setText] = useState(r.offerText ?? "");
  const amount = parseEuro(price);
  const rounded = Number.isFinite(amount) && amount > 0 ? roundTo5(amount) : null;
  const mut = useMutation({
    mutationFn: async (via: "whatsapp" | "email") => {
      if (!rounded || rounded < 5) throw new Error("Bitte einen Preis eingeben.");
      if (!text.trim()) throw new Error("Bitte schreib, was machbar ist und was nicht.");
      let win: Window | null = null;
      // Fenster sofort öffnen (sonst blockiert das Handy den Link nach dem Speichern).
      if (via === "whatsapp" && way === "whatsapp") win = window.open("about:blank", "_blank");
      try {
        await offerFn({ data: { id: r.id, price: rounded, text: text.trim(), via } });
      } catch (error) {
        win?.close();
        throw error;
      }
      if (via === "whatsapp" && r.whatsapp) {
        const url = messageLink(way, { number: whatsappNumber(r.whatsapp) }, wornItemsOfferMessage(r.name, rounded, text, lang)).href;
        if (win) win.location.href = url; else window.location.href = url;
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["worn-items-requests"] });
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55";
  return (
    <div className="mt-3 space-y-2 border-t border-champagne/15 pt-3">
      <label className={`${field} block`}>Dein Preis (€)
        <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="input-luxe mt-1 w-full" placeholder="z. B. 60" />
      </label>
      {rounded != null && rounded !== amount && <div className="text-[0.65rem] text-vanilla/50">Wird auf {rounded} € gerundet.</div>}
      <label className={`${field} block`}>Was machbar ist – und was nicht{lang === "en" && " (Kunde spricht Englisch, bitte auf Englisch schreiben)"}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={3000} className="input-luxe mt-1 w-full resize-y normal-case tracking-normal" placeholder="z. B. Den schwarzen String trage ich gern 2 Tage für dich. Socken habe ich gerade nicht." />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        {r.whatsapp && (
          <button type="button" disabled={mut.isPending} onClick={() => mut.mutate("whatsapp")} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
            <MessageCircle size={12} /> Per {messageApp(way)} schicken
          </button>
        )}
        {r.email && (
          <button type="button" disabled={mut.isPending} onClick={() => mut.mutate("email")} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
            <Mail size={12} /> Per E-Mail schicken
          </button>
        )}
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
      </div>
      <div className="text-[0.65rem] text-vanilla/45">
        {messageApp(way)} öffnet sich mit dem fertigen Text – du musst nur noch auf Senden tippen. Die E-Mail geht direkt raus.
      </div>
      {mut.isPending && <div className="text-xs text-vanilla/60">Speichert…</div>}
      {mut.error && <div className="text-xs text-bordeaux">{(mut.error as Error).message}</div>}
    </div>
  );
}

function PaidForm({ request: r, onDone }: { request: Req; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const setFn = useServerFn(setWornItemsStatus);
  const [datum, setDatum] = useState(todayKey);
  const [betrag, setBetrag] = useState(r.offerPrice != null ? String(r.offerPrice) : "");
  const [zahlungsart, setZahlungsart] = useState("PayPal");
  const mut = useMutation({
    mutationFn: async () => {
      const raw = parseEuro(betrag);
      if (!Number.isFinite(raw) || raw <= 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      const amount = roundTo5(raw);
      const notiz = ["Getragene Wäsche", r.items.join(", "), r.color, r.material].filter(Boolean).join(" · ");
      await createFn({ data: { studio: WORN_ITEMS_STUDIO, datum, kunde: r.name, anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz } });
      await setFn({ data: { id: r.id, status: "paid", paidAt: datum, paidAmount: amount } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["worn-items-requests"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55";
  return (
    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-champagne/15 pt-3">
      <label className={field}>Bezahlt am<input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Betrag (€)<input inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe mt-1 w-full">
          <option>PayPal</option><option>Überweisung</option><option>Bar</option><option>Karte</option><option>Sonstige</option>
        </select>
      </label>
      <div className="col-span-3 text-[0.65rem] text-vanilla/45">Kommt ins Kassenbuch als „Getragene Wäsche“ (auf volle 5 € gerundet).</div>
      <div className="col-span-3 flex items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Zahlung speichern"}
        </button>
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
        {mut.error && <span className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </div>
  );
}
