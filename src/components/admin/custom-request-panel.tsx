import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Euro, MessageSquare, Send } from "lucide-react";
import { sendAdminAppointmentChat } from "@/lib/appointment-page.functions";
import { berlinDayKey } from "@/lib/berlin-day";
import { euro } from "@/lib/custom-prices";
import { getCustomRequest, markCustomDone, markCustomPaid, saveCustomPartnerPayment } from "@/lib/custom-request.functions";

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-1.5 border px-3 py-2 text-sm transition disabled:opacity-40";
const GOLD = `${BUTTON} border-champagne/40 text-champagne hover:bg-champagne/10`;

/** Custom-Anfrage: Preis, Chat, Zahlungsinfo schicken und Zahlung eintragen. */
export function CustomRequestPanel({ bookingId, message }: { bookingId: string; message: string | null }) {
  const qc = useQueryClient();
  const load = useServerFn(getCustomRequest);
  const sendFn = useServerFn(sendAdminAppointmentChat);
  const partnerFn = useServerFn(saveCustomPartnerPayment);
  const paidFn = useServerFn(markCustomPaid);
  const doneFn = useServerFn(markCustomDone);
  // Die Anfrage im Schlüssel: Nach einem Wechsel Single/Duo wird der Preis neu berechnet.
  const q = useQuery({ queryKey: ["admin-custom-request", bookingId, message], queryFn: () => load({ data: { id: bookingId } }) });
  const [open, setOpen] = useState<"send" | "paid" | null>(null);
  const [text, setText] = useState("");
  const [payment, setPayment] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("PayPal");
  const [date, setDate] = useState(() => berlinDayKey(new Date()));

  const refresh = () =>
    Promise.all([
      ["admin-custom-request"], ["admin-bookings"], ["admin-booking-detail", bookingId], ["cashbook"], ["admin-chats"], ["admin-appointment", bookingId],
    ].map((queryKey) => qc.invalidateQueries({ queryKey })));

  const sendMut = useMutation({
    mutationFn: () => sendFn({ data: { id: bookingId, text: text.trim() } }),
    onSuccess: () => { setOpen(null); return refresh(); },
  });
  const partnerMut = useMutation({
    mutationFn: (input: { partner: string; payment: string }) => partnerFn({ data: input }),
    onSuccess: () => { setPayment(null); setOpen(null); return refresh(); },
  });
  const paidMut = useMutation({
    mutationFn: () => paidFn({ data: { id: bookingId, amount: Number(amount.replace(/\s|€/g, "").replace(",", ".")) || 0, method, paid_at: date } }),
    onSuccess: () => { setOpen(null); return refresh(); },
  });
  const doneMut = useMutation({ mutationFn: () => doneFn({ data: { id: bookingId } }), onSuccess: refresh });

  const box = "mb-3 border border-champagne/25 bg-champagne/5 p-3 text-sm";
  if (q.isLoading) return <div className={`${box} text-vanilla/60`}>Preis und Chat werden geladen…</div>;
  if (q.error || !q.data) return <div role="alert" className={`${box} text-destructive`}>{(q.error as Error | null)?.message ?? "Nicht gefunden."}</div>;
  const d = q.data;
  const error = (sendMut.error ?? partnerMut.error ?? paidMut.error ?? doneMut.error) as Error | null;

  return (
    <div className={box}>
      <div className="text-base text-vanilla">
        {d.quote ? <>Preis: <strong className="text-champagne">{euro(d.quote.total)}</strong></> : "Preis noch offen"}
      </div>
      <p className="mt-0.5 text-vanilla/65">
        {d.quote
          ? [
              d.quote.minutes ? `${d.quote.minutes.toLocaleString("de-DE")} Min. Video` : null,
              d.quote.images ? `${d.quote.images} Bilder` : null,
              d.quote.isDuo ? `${euro(d.quote.ownShare)} an dich, ${euro(d.quote.ownShare)} an ${d.partner ?? "die Kollegin"}` : null,
            ].filter(Boolean).join(" · ")
          : "Dauer, Anzahl oder Single/Duo ist nicht eindeutig. Frag im Chat nach."}
      </p>

      {d.partner && !d.closed && !d.paid && (
        d.partnerPayment && payment === null ? (
          <p className="mt-2 break-words text-vanilla/65">
            {d.partner} bekommt ihr Geld über: {d.partnerPayment}{" "}
            <button type="button" onClick={() => setPayment(d.partnerPayment ?? "")} className="py-1 text-champagne underline underline-offset-4">Ändern</button>
          </p>
        ) : (
          <form className="mt-3" onSubmit={(e) => { e.preventDefault(); partnerMut.mutate({ partner: d.partner!, payment: (payment ?? "").trim() }); }}>
            <label className="block text-vanilla/75">
              Wohin soll der Kunde {d.partner} bezahlen?
              <span className="mt-1 flex gap-2">
                <input value={payment ?? ""} onChange={(e) => setPayment(e.target.value)} maxLength={300} placeholder="z. B. PayPal: name@mail.de" className="input-luxe min-w-0 flex-1 !py-2.5 !text-base" />
                <button type="submit" disabled={partnerMut.isPending || (!payment?.trim() && !d.partnerPayment)} className={GOLD}>Merken</button>
              </span>
            </label>
            <p className="mt-1 text-xs text-vanilla/55">Steht dann automatisch in jeder neuen Duo-Anfrage mit {d.partner}.</p>
          </form>
        )
      )}

      {d.paid && (
        <p className="mt-2 text-green-300">
          <Check size={14} className="mr-1 inline" />Bezahlt: {euro(d.paid.amount)}{d.paid.method ? ` · ${d.paid.method}` : ""}{d.paid.date ? ` · ${d.paid.date.split("-").reverse().join(".")}` : ""}
        </p>
      )}
      {!d.paid && d.paymentSent && <p className="mt-2 text-vanilla/75"><Check size={14} className="mr-1 inline text-champagne" />Zahlungsinfo ist im Chat, Geld noch offen.</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {d.chatId && (
          <a href={`/admin/chat?c=${d.chatId}`} className={GOLD}>
            <MessageSquare size={15} /> Chat öffnen{d.unread > 0 && <span className="bg-bordeaux px-1.5 text-xs text-vanilla">{d.unread} neu</span>}
          </a>
        )}
        {!d.closed && !d.paid && (
          <>
            <button type="button" aria-expanded={open === "send"} onClick={() => { setText(d.text); setOpen(open === "send" ? null : "send"); }} className={GOLD}>
              <Send size={15} /> {!d.quote ? "Im Chat nachfragen" : d.paymentSent ? "Zahlungsinfo nochmal schicken" : "Zahlungsinfo schicken"}
            </button>
            <button type="button" aria-expanded={open === "paid"} onClick={() => { setAmount(d.quote ? String(d.quote.ownShare).replace(".", ",") : ""); setOpen(open === "paid" ? null : "paid"); }} className={`${BUTTON} border-green-500/50 text-green-300 hover:bg-green-500/10`}>
              <Euro size={15} /> Geld ist da
            </button>
          </>
        )}
        {d.paid && !d.closed && (
          <button type="button" disabled={doneMut.isPending} onClick={() => doneMut.mutate()} className={`${BUTTON} border-green-500/50 text-green-300 hover:bg-green-500/10`}>
            <Check size={15} /> Fertig verschickt
          </button>
        )}
      </div>

      {open === "send" && (
        <form className="mt-3 border-t border-champagne/15 pt-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) sendMut.mutate(); }}>
          <textarea aria-label="Nachricht an den Kunden" rows={12} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} className="input-luxe w-full !text-base" />
          <button type="submit" disabled={sendMut.isPending || !text.trim()} className="btn-gold mt-2 disabled:opacity-40">{sendMut.isPending ? "Wird geschickt…" : "In den Chat schicken"}</button>
          <p className="mt-2 text-xs text-vanilla/55">Der Kunde bekommt eine E-Mail mit seinem Chat-Link.</p>
        </form>
      )}
      {open === "paid" && (
        <form className="mt-3 grid grid-cols-2 gap-3 border-t border-champagne/15 pt-3" onSubmit={(e) => { e.preventDefault(); paidMut.mutate(); }}>
          <label className="text-vanilla/75">{d.quote?.isDuo ? "Dein Anteil (€)" : "Betrag (€)"}<input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="input-luxe mt-1 w-full !text-base" /></label>
          <label className="text-vanilla/75">Zahlungsart
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="input-luxe mt-1 w-full !text-base">
              {/* Gleiche Werte wie im Zahlungsfeld der Buchung */}
              <option value="PayPal">PayPal</option><option value="Bank">Überweisung</option><option value="Kreditkarte">Kreditkarte</option><option value="Sonstige">Sonstige</option>
            </select>
          </label>
          <label className="col-span-2 text-vanilla/75">Eingegangen am<input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-luxe mt-1 w-full !text-base" /></label>
          <div className="col-span-2">
            <button type="submit" disabled={paidMut.isPending} className="btn-gold disabled:opacity-40">{paidMut.isPending ? "Speichert…" : "Ins Kassenbuch eintragen"}</button>
            {d.quote?.isDuo && <p className="mt-2 text-xs text-vanilla/55">Nur dein Anteil kommt ins Kassenbuch. Prüf vor dem Dreh, ob {d.partner ?? "die Kollegin"} ihr Geld auch hat.</p>}
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-destructive">{error.message}</p>}
    </div>
  );
}
