import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { berlinDayKey } from "@/lib/berlin-day";
import { setCamInterestStatus } from "@/lib/cam-interest.functions";
import { createCashBookEntry } from "@/lib/cashbook.functions";

/** Gleiche Preise wie auf der Seite /cam. */
const CAM_PRICES = [
  { minutes: 10, price: 50 },
  { minutes: 15, price: 75 },
  { minutes: 20, price: 100 },
];

/** Bezahlte Cam-Session ins Kassenbuch eintragen (gleiches Format wie im Kassenbuch-Formular). */
export function CamPaidForm({ id, guest, onDone }: { id: string; guest: string; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const statusFn = useServerFn(setCamInterestStatus);
  const [name, setName] = useState(guest);
  const [minutes, setMinutes] = useState("10");
  const [betrag, setBetrag] = useState("50");
  const [datum, setDatum] = useState(() => berlinDayKey(new Date()));
  const [zahlungsart, setZahlungsart] = useState("PayPal");
  // Damit ein zweiter Versuch die Zahlung nicht doppelt einträgt.
  const booked = useRef(false);

  const mut = useMutation({
    mutationFn: async () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      const duration = Number(minutes);
      if (!name.trim()) throw new Error("Bitte den Namen eintragen.");
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (!Number.isInteger(duration) || duration <= 0) throw new Error("Bitte die Dauer in Minuten eintragen.");
      if (!booked.current) {
        await createFn({ data: { studio: "Camsession", datum, kunde: name.trim(), anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: `${duration} Min.` } });
        booked.current = true;
      }
      await statusFn({ data: { id, status: "contacted" } });
    },
    onSuccess: async () => {
      await Promise.all(["cam-interest", "cashbook"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      onDone();
    },
  });
  const field = "block min-w-0 text-[0.65rem] uppercase tracking-[0.1em] text-vanilla/60";
  const input = "input-luxe mt-1 w-full min-w-0";
  return (
    <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="mt-3 grid grid-cols-2 gap-3 border-t border-champagne/15 pt-3">
      <label className={`${field} col-span-2`}>Name (echter Name, wenn bekannt)<input required value={name} onChange={(e) => setName(e.target.value)} className={input} /></label>
      <label className={field}>Dauer (Minuten)
        <input
          required
          type="number"
          inputMode="numeric"
          min={1}
          value={minutes}
          onChange={(e) => {
            setMinutes(e.target.value);
            const match = CAM_PRICES.find((p) => p.minutes === Number(e.target.value));
            if (match) setBetrag(String(match.price));
          }}
          className={input}
        />
      </label>
      <label className={field}>Betrag (€)<input required inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className={input} /></label>
      <label className={field}>Bezahlt am<input required type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className={input} /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className={input}>
          <option>PayPal</option><option>Überweisung</option><option>Bar</option><option>Karte</option><option>Sonstige</option>
        </select>
      </label>
      <p className="col-span-2 text-xs text-vanilla/50">Kommt ins Kassenbuch als „Camsession“.</p>
      <div className="col-span-2 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={mut.isPending} className="btn-gold !py-2.5 !px-4 !text-[0.65rem] disabled:opacity-40">{mut.isPending ? "Speichert…" : "Zahlung speichern"}</button>
        <button type="button" onClick={onDone} className="py-2 text-[0.65rem] uppercase tracking-[0.14em] text-vanilla/60 hover:text-champagne">Abbrechen</button>
        {mut.error && <span role="alert" className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </form>
  );
}
