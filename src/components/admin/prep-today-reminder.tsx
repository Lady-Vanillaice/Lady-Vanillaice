import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircleHeart } from "lucide-react";
import { useContact } from "@/components/admin/customer-contact-field";
import { berlinDayKey } from "@/lib/berlin-day";
import { messageApp, messageLink } from "@/lib/customer-contact";
import { listLongtermTaskIdeas } from "@/lib/longterm.functions";
import { prepDates, prepIdeaKunde, whatsappNumber } from "@/lib/preparation";
import { listPreparationClients } from "@/lib/preparation.functions";

/** Öffnet WhatsApp oder die Nachrichten-App mit dem fertigen Text. */
function SendButton({ guest, phone, text }: { guest: string; phone: string; text: string }) {
  const { way, email } = useContact({ phone });
  return (
    <a {...messageLink(way, { number: phone, email }, text)} className="border border-emerald-400/60 px-4 py-2.5 text-xs uppercase tracking-[0.14em] text-emerald-300 hover:bg-emerald-400/10">
      {phone ? `${messageApp(way)} an ${guest.split(" ")[0]}` : "WhatsApp Nachricht teilen"}
    </a>
  );
}

/** Startseite: Wer bekommt heute eine Vorbereitungs-Nachricht? Mit Knopf und fertigem Text. */
export function PrepTodayReminder() {
  const listFn = useServerFn(listPreparationClients);
  const ideasFn = useServerFn(listLongtermTaskIdeas);
  const q = useQuery({ queryKey: ["preparation-clients"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const todayKey = berlinDayKey(new Date());
  const due = (q.data ?? []).filter((c) => prepDates(c.paket, c.ab, c.sessionKey).includes(todayKey));
  const ideasQ = useQuery({ queryKey: ["longterm-task-ideas"], queryFn: () => ideasFn(), staleTime: 60_000, enabled: due.length > 0 });
  if (!due.length) return null;
  const ideas = (ideasQ.data ?? {}) as Record<string, string>;
  return (
    <div className="border-2 border-champagne sm:col-span-2 bg-champagne/10 p-4">
      <h2 className="mb-1 flex items-center gap-2 font-display text-xl text-champagne">
        <MessageCircleHeart size={20} /> Heute Vorbereitung schicken
      </h2>
      <p className="mb-3 text-xs text-vanilla/60">Der Knopf öffnet den fertigen Text; bitte dort noch auf Senden tippen.</p>
      <div className="space-y-4">
        {due.map((c) => {
          const kunde = prepIdeaKunde(c.bookingId).toLowerCase();
          const text = ideas[`${kunde}|${todayKey}`]?.trim() ?? "";
          const phone = whatsappNumber(c.phone || ideas[`__phone__|${kunde}`]);
          return (
            <div key={c.bookingId}>
              <div className="text-vanilla">{c.kunde} <span className="text-xs text-vanilla/60">· {c.paket} · Session am {c.sessionKey.split("-").reverse().join(".")}</span></div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {text ? (
                  <SendButton guest={c.kunde} phone={phone} text={text} />
                ) : (
                  <span className="text-xs text-vanilla/50">{ideasQ.isLoading ? "Text wird geladen…" : "Für heute steht noch kein Text da."}</span>
                )}
                <Link to="/admin/vorbereitung" className="text-xs text-champagne underline underline-offset-4">Text lesen oder ändern</Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
