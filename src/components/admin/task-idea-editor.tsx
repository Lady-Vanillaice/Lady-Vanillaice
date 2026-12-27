import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useContact } from "@/components/admin/customer-contact-field";
import { messageApp, messageLink } from "@/lib/customer-contact";
import { rerollLongtermTaskIdea, saveLongtermTaskIdea } from "@/lib/longterm.functions";
import { formatTaskDate } from "@/lib/longterm-tasks";
import { whatsappNumber } from "@/lib/preparation";

/** Text einer Aufgabe (Langzeit) oder Nachricht (Vorbereitung) lesen, ändern, neu würfeln, per WhatsApp oder SMS schicken. */
export function LongtermIdeaEditor({ kunde, date, initial, onDone, label, reroll, phone }: { kunde: string; date: string; initial: string; onDone: () => void; label?: string; reroll?: boolean; phone?: string }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveLongtermTaskIdea);
  const [text, setText] = useState(initial);
  const isPrep = kunde.startsWith("vorbereitung:");
  const waNumber = whatsappNumber(phone);
  const { way, email } = useContact({ phone: waNumber });
  // Texte kommen erst nach dem Öffnen vom Server: leeres Feld dann nachfüllen.
  useEffect(() => { setText((current) => (current.trim() ? current : initial)); }, [initial]);
  const rerollFn = useServerFn(rerollLongtermTaskIdea);
  const rerollMut = useMutation({
    mutationFn: () => rerollFn({ data: { kunde, date } }),
    onSuccess: async (res) => {
      setText(res.text);
      await qc.invalidateQueries({ queryKey: ["longterm-task-ideas"] });
    },
  });
  const mut = useMutation({
    mutationFn: () => saveFn({ data: { kunde, date, text } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["longterm-task-ideas"] });
      onDone();
    },
  });
  return (
    <div className="mt-2 border border-champagne/25 bg-card p-2">
      <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-champagne">{isPrep ? "Nachricht" : reroll ? "Aufgabe" : "Idee"} für {formatTaskDate(date)} · {label ?? kunde}</div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={text.length > 200 ? 9 : 3}
        maxLength={4000}
        placeholder="z. B. Foto vom geputzten Bad schicken"
        className="input-luxe w-full text-sm normal-case tracking-normal"
      />
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Speichern"}
        </button>
        {reroll && (
          <button type="button" disabled={rerollMut.isPending} onClick={() => rerollMut.mutate()} className="border border-champagne/40 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10 disabled:opacity-40">
            {rerollMut.isPending ? "Sucht…" : isPrep ? "Neue Nachricht" : "Neue Aufgabe"}
          </button>
        )}
        {text.trim() && (
          <a
            {...messageLink(way, { number: waNumber, email }, text.trim())}
            className="border border-emerald-400/50 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-emerald-300 hover:bg-emerald-400/10"
          >
            {waNumber ? `${messageApp(way)} an ${(label ?? kunde).split(" ")[0]}` : isPrep ? "WhatsApp Nachricht teilen" : "WhatsApp Aufgabe teilen"}
          </a>
        )}
        {reroll && !waNumber && (
          <span className="text-[0.6rem] text-vanilla/45">Keine Handynummer gespeichert – im Kunden-Eintrag eintragen, dann geht der Text direkt an ihn.</span>
        )}
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
        {rerollMut.error && <span className="text-bordeaux">{(rerollMut.error as Error).message}</span>}
      </div>
    </div>
  );
}
