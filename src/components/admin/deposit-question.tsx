import { useState } from "react";
import { format } from "date-fns";
import { CheckCircle2, Hourglass, X } from "lucide-react";

const METHODS = ["PayPal", "Bank", "Bar", "Sonstige"];

/**
 * Fragt beim Bestätigen, ob die Anzahlung schon da ist. Ohne diese Angabe gilt sie als offen,
 * und der Kunde sieht auf der Termin-Seite und in der Mail „Noch offen“ samt PayPal-Knopf.
 */
export function DepositQuestion({ amount, initialDate, initialMethod, note, openLabel, pending, error, onPaid, onOpen, onClose }: {
  amount: number;
  initialDate: string;
  initialMethod: string;
  note?: string;
  openLabel: string;
  pending: boolean;
  error?: string;
  onPaid: (payment: { date: string; method: string }) => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState(initialDate || format(new Date(), "yyyy-MM-dd"));
  const [method, setMethod] = useState(initialMethod.trim());
  const methods = !method || METHODS.includes(method) ? METHODS : [...METHODS, method];
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-3 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Ist die Anzahlung schon da?" onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-md overflow-y-auto border border-champagne/40 bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl text-vanilla">Ist die Anzahlung schon da?</h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="p-1 text-vanilla/70"><X size={20} /></button>
        </div>
        <p className="mt-1 text-sm text-vanilla/70">{amount.toLocaleString("de-DE")} € Anzahlung. {note}</p>
        <label className="mt-4 block text-sm text-vanilla/65">Erhalten am
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-luxe mt-1 w-full" />
        </label>
        <div className="mt-3 text-sm text-vanilla/65">Zahlungsart</div>
        <div className="mt-1 flex flex-wrap gap-2">
          {methods.map((opt) => (
            <button key={opt} type="button" aria-pressed={method === opt} onClick={() => setMethod(opt)} className={`border px-3 py-2 text-sm ${method === opt ? "border-champagne bg-champagne/15 text-champagne" : "border-champagne/30 text-vanilla/60"}`}>{opt}</button>
          ))}
        </div>
        <button type="button" disabled={pending || !date || !method} onClick={() => onPaid({ date, method })} className="mt-5 flex w-full items-center justify-center gap-2 bg-green-700 px-3 py-3 text-sm text-white hover:bg-green-600 disabled:opacity-40">
          <CheckCircle2 size={15} /> {pending ? "Wird gespeichert…" : "Ja, Anzahlung ist da"}
        </button>
        {!method && <p className="mt-1 text-center text-xs text-vanilla/60">Bitte zuerst die Zahlungsart antippen.</p>}
        <button type="button" disabled={pending} onClick={onOpen} className="mt-2 flex w-full items-center justify-center gap-2 border border-champagne/40 px-3 py-3 text-sm text-champagne hover:bg-champagne/10 disabled:opacity-40">
          <Hourglass size={15} /> {openLabel}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      </div>
    </div>
  );
}
