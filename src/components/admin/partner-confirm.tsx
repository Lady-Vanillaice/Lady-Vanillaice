import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellRing } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { berlinDayKey } from "@/lib/berlin-day";
import { listCustomers } from "@/lib/customers.functions";
import { formatEuro } from "@/lib/latex-surcharge";
import { AUTO_NAME, CONFIRM_LINE, isAwaitingConfirmation } from "@/lib/partner-sync";
import { confirmPartnerAppointment } from "@/lib/partner-sync.functions";

type Booking = {
  id: string; status: string; guest_name: string | null; admin_note: string | null;
  bar: number | string | null; anzahlung: number | string | null; anzahlung_method?: string | null; anzahlung_paid?: boolean | null;
};
/** „1.200“, „1200“, „1.200,50 €“ → Zahl, alles andere → null (0 ist erlaubt). */
const parseEuro = (value: string) => {
  const text = value.replace(/[\s€]/g, "");
  if (!/^(\d{1,3}(\.\d{3})+|\d+)([,.]\d{1,2})?$/.test(text)) return null;
  const [, whole, cents] = text.match(/^(.*?)(?:[,.](\d{1,2}))?$/)!;
  return Number(`${whole!.replace(/\./g, "")}.${cents ?? 0}`);
};
const amountText = (value: number) => (value > 0 ? String(value).replace(".", ",") : "");

/** Termin von Jolie: eigenen Betrag eintragen und bestätigen (Wunsch 25.12.2026). */
export function PartnerConfirmCard({ booking }: { booking: Booking }) {
  if (booking.status !== "confirmed" || !isAwaitingConfirmation(booking.admin_note)) return null;
  return <ConfirmForm key={booking.id} booking={booking} />;
}

function ConfirmForm({ booking }: { booking: Booking }) {
  const qc = useQueryClient();
  const confirmFn = useServerFn(confirmPartnerAppointment);
  const listCustomersFn = useServerFn(listCustomers);
  const customersQ = useQuery({ queryKey: ["customers"], queryFn: () => listCustomersFn() });
  const [name, setName] = useState(booking.guest_name === AUTO_NAME ? "" : booking.guest_name ?? "");
  const [total, setTotal] = useState(amountText(Number(booking.bar ?? 0) + Number(booking.anzahlung ?? 0)));
  const [deposit, setDeposit] = useState(amountText(Number(booking.anzahlung ?? 0)));
  const [method, setMethod] = useState(booking.anzahlung_method || "PayPal");
  const [paid, setPaid] = useState(Boolean(booking.anzahlung_paid));
  const [paidDate, setPaidDate] = useState(berlinDayKey(new Date()));

  const totalValue = total.trim() ? parseEuro(total) : null;
  const depositValue = deposit.trim() ? parseEuro(deposit) : 0;
  const problem = !name.trim() ? "Bitte den Namen eintragen."
    : totalValue === null ? "Bitte deinen Betrag eintragen."
    : depositValue === null ? "Bitte die Anzahlung als Zahl eintragen."
    : depositValue > totalValue ? "Die Anzahlung ist höher als dein Betrag."
    : depositValue > 0 && paid && !paidDate ? "Bitte das Datum der Anzahlung eintragen." : null;

  const save = useMutation({
    mutationFn: () => confirmFn({ data: {
      id: booking.id, name: name.trim(), gesamt: totalValue!, anzahlung: depositValue!,
      zahlungsart: depositValue! > 0 ? method : null, erhalten_am: depositValue! > 0 && paid ? paidDate : null,
    } }),
    onSuccess: () => qc.invalidateQueries(),
  });
  const field = "mt-1 w-full border border-champagne/30 bg-background p-2.5 text-base text-vanilla";

  return (
    <form
      onSubmit={(event) => { event.preventDefault(); if (!problem) save.mutate(); }}
      className="space-y-3 border-2 border-amber-300/70 bg-amber-300/10 p-3 sm:p-4"
    >
      <div>
        <div className="flex items-center gap-2 text-base font-semibold text-amber-200"><BellRing size={18} className="shrink-0" /> Termin von Jolie: noch bestätigen</div>
        <p className="mt-1 text-sm text-vanilla/70">Die Zeit ist schon für dich reserviert. Trag deinen Betrag ein und bestätige, dann ist der Termin fest.</p>
      </div>
      <label className="block text-sm text-vanilla/70">Name
        <input value={name} onChange={(e) => setName(e.target.value)} list="partner-confirm-names" maxLength={120} autoComplete="off" className={field} />
      </label>
      <datalist id="partner-confirm-names">
        {[...new Set((customersQ.data ?? []).flatMap((c) => c.names).filter(Boolean))].map((n) => <option key={n} value={n} />)}
      </datalist>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm text-vanilla/70">Dein Betrag gesamt (€)
          <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" className={field} />
        </label>
        <label className="block text-sm text-vanilla/70">Davon Anzahlung (€)
          <input value={deposit} onChange={(e) => setDeposit(e.target.value)} inputMode="decimal" placeholder="keine" className={field} />
        </label>
      </div>
      {depositValue !== null && depositValue > 0 && (
        <div className="grid grid-cols-2 items-end gap-3">
          <label className="block text-sm text-vanilla/70">Anzahlung per
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={field}>
              {[...new Set([method, "PayPal", "Überweisung", "Bar", "Karte", "Sonstige"])].map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-3 text-sm text-vanilla/80">
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="h-5 w-5" /> Schon erhalten
          </label>
          {paid && (
            <label className="col-span-2 block text-sm text-vanilla/70">Erhalten am
              <input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className={field} />
            </label>
          )}
        </div>
      )}
      {totalValue !== null && depositValue !== null && depositValue <= totalValue && (
        <p className="text-sm text-vanilla/70">Vor Ort zu zahlen: {formatEuro(totalValue - depositValue)}</p>
      )}
      {(problem || save.error) && <p className="text-sm text-amber-200">{save.error?.message ?? problem}</p>}
      <button type="submit" disabled={Boolean(problem) || save.isPending} className="btn-gold w-full disabled:opacity-50">
        {save.isPending ? "Speichert …" : "Termin bestätigen"}
      </button>
    </form>
  );
}

/** Startseite: alle Termine von Jolie, die noch bestätigt werden müssen. */
export function PartnerConfirmReminder() {
  const q = useQuery({
    queryKey: ["partner-confirm-open"],
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings").select("id, guest_name, requested_start")
        .eq("status", "confirmed").like("admin_note", `%${CONFIRM_LINE}%`)
        .gte("requested_start", new Date(Date.now() - 12 * 3600_000).toISOString())
        .order("requested_start", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
  if (!q.data?.length) return null;
  return (
    <div className="border-2 border-amber-300/70 bg-amber-300/10 p-4 sm:col-span-2">
      <h2 className="mb-2 flex items-center gap-2 font-display text-xl text-amber-200"><BellRing size={20} /> Termine von Jolie bestätigen</h2>
      <ul className="space-y-2">
        {q.data.map((b) => (
          <li key={b.id}>
            <Link to="/admin/buchung/$id" params={{ id: b.id }} className="flex flex-wrap items-center justify-between gap-2 border border-amber-300/30 p-3 hover:border-amber-300">
              <span className="text-vanilla">{b.guest_name === AUTO_NAME ? "Name fehlt noch" : b.guest_name}
                <span className="block text-sm text-vanilla/60">
                  {new Date(b.requested_start!).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })} Uhr
                </span>
              </span>
              <span className="text-sm text-amber-200 underline underline-offset-4">Betrag eintragen</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
