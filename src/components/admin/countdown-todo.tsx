import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Hourglass, MessageSquare } from "lucide-react";
import { getCountdownTodos, markCountdownSent } from "@/lib/appointment-page.functions";
import { useSetContactWay } from "@/components/admin/customer-contact-field";
import { messageApp, messageLink } from "@/lib/customer-contact";

/** Haken setzen: Der Countdown-Link ist raus. */
export function useMarkCountdownSent() {
  const qc = useQueryClient();
  const mark = useServerFn(markCountdownSent);
  return useMutation({
    mutationFn: (v: { id: string; sent: boolean }) => mark({ data: v }),
    onSuccess: (_res, v) => Promise.all([
      qc.invalidateQueries({ queryKey: ["countdown-todos"] }),
      qc.invalidateQueries({ queryKey: ["admin-appointment", v.id] }),
    ]),
  });
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

/** Startseite: Diese Kunden haben keine E-Mail und warten noch auf ihren Countdown-Link. */
export function CountdownTodoReminder() {
  const load = useServerFn(getCountdownTodos);
  const q = useQuery({ queryKey: ["countdown-todos"], queryFn: () => load(), refetchInterval: 5 * 60_000 });
  const mark = useMarkCountdownSent();
  const setWay = useSetContactWay();
  const [all, setAll] = useState(false);
  const todos = q.data ?? [];
  if (!todos.length) return null;
  return (
    <div className="border-2 border-champagne sm:col-span-2 bg-champagne/10 p-4">
      <h2 className="mb-1 flex items-center gap-2 font-display text-xl text-champagne">
        <Hourglass size={20} className="shrink-0" /> Countdown-Link schicken ({todos.length})
      </h2>
      <p className="text-xs text-vanilla/60">Termin ist fix, aber keine E-Mail hinterlegt. Der Text ist schon fertig. Danach auf „Geschickt“ tippen.</p>
      <ul className="mt-2 divide-y divide-champagne/15">
        {(all ? todos : todos.slice(0, 3)).map((t) => (
          <li key={t.id} className="py-3">
            <Link to="/admin/buchung/$id" params={{ id: t.id }} className="block break-words text-vanilla">
              {t.guestName} <span className="text-xs text-vanilla/60">· {when(t.start)} Uhr{t.lang === "en" ? " · Text auf Englisch" : ""}</span>
            </Link>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
              <a {...messageLink(t.way, t.phone, t.shareText)} className="flex items-center justify-center gap-1.5 bg-green-700 px-2 py-2.5 text-white hover:bg-green-600">
                <MessageSquare size={15} className="shrink-0" /> {messageApp(t.way)}
              </a>
              <button type="button" disabled={mark.isPending} onClick={() => mark.mutate({ id: t.id, sent: true })} className="flex items-center justify-center gap-1.5 border border-champagne/40 px-2 py-2.5 text-champagne hover:bg-champagne/10 disabled:opacity-40">
                <Check size={15} className="shrink-0" /> Geschickt
              </button>
            </div>
            <button type="button" disabled={setWay.isPending} onClick={() => setWay.mutate({ bookingId: t.id, way: t.way === "sms" ? "whatsapp" : "sms" })} className="mt-1 py-1.5 text-xs text-vanilla/70 underline underline-offset-4 disabled:opacity-40">
              {t.way === "sms" ? "Schreibt doch über WhatsApp" : "Schreibt über Nachrichten (SMS)"}
            </button>
          </li>
        ))}
      </ul>
      {!all && todos.length > 3 && <button type="button" onClick={() => setAll(true)} className="mt-1 py-2 text-sm text-champagne underline underline-offset-4">Alle {todos.length} anzeigen</button>}
      {(mark.error ?? setWay.error) && <p role="alert" className="mt-2 text-sm text-red-300">{((mark.error ?? setWay.error) as Error).message}</p>}
    </div>
  );
}
