import { useEffect, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, MessageSquare } from "lucide-react";
import { ContactWayField } from "@/components/admin/customer-contact-field";
import { CustomerLanguageField } from "@/components/admin/customer-language-field";
import { useMarkCountdownSent } from "@/components/admin/countdown-todo";
import { getAdminAppointment } from "@/lib/appointment-page.functions";
import { messageApp, messageLink } from "@/lib/customer-contact";

const EVENT = "countdown-offer";

/** Termin ist gerade fix geworden: Kunden ohne E-Mail den Countdown-Link per WhatsApp oder SMS anbieten. */
export function offerCountdown(ids: string | (string | null | undefined)[]) {
  const list = (Array.isArray(ids) ? ids : [ids]).filter((id): id is string => Boolean(id));
  if (list.length) window.dispatchEvent(new CustomEvent(EVENT, { detail: list }));
}

/** Sitzt einmal im Admin-Bereich und zeigt die fertige Nachricht. */
export function CountdownOfferHost() {
  const load = useServerFn(getAdminAppointment);
  const [ids, setIds] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const mark = useMarkCountdownSent();
  useEffect(() => {
    const open = (event: Event) => { setCopied(null); setIds((event as CustomEvent<string[]>).detail); };
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setIds([]); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["countdown-offer", id],
      queryFn: () => load({ data: { id } }),
      staleTime: 0,
      gcTime: 0,
    })),
  });
  // Kunden mit E-Mail haben den Link schon automatisch bekommen.
  const guests = results.flatMap((q, i) => (q.data && q.data.fixedUpcoming && !q.data.hasEmail && !q.data.linkSent ? [{ id: ids[i]!, ...q.data }] : []));
  if (!guests.length) return null;
  const close = () => setIds([]);
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-3 sm:items-center" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Countdown-Link schicken" onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-md overflow-y-auto border border-champagne/40 bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <h2 className="font-display text-2xl text-vanilla">Termin ist fix</h2>
        <p className="mt-1 text-sm text-vanilla/70">{guests.length > 1 ? "Hier sind keine E-Mails hinterlegt." : "Hier ist keine E-Mail hinterlegt."} Schick den Countdown selbst, die Nachricht ist schon fertig.</p>
        {guests.map((guest) => (
          <div key={guest.id} className="mt-4 border-t border-champagne/15 pt-4">
            <p className="mb-2 text-sm text-champagne">{guest.guestName}</p>
            <div className="space-y-3">
              <CustomerLanguageField bookingId={guest.id} />
              <ContactWayField bookingId={guest.id} />
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words border border-champagne/15 bg-background p-3 text-sm text-vanilla/85">{guest.shareText}</p>
            {!guest.phone && guest.way !== "email" && <p className="mt-2 text-xs text-vanilla/60">Keine Handynummer gespeichert. Du wählst den Kontakt dann in {messageApp(guest.way)} aus.</p>}
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <a {...messageLink(guest.way, { number: guest.phone, email: guest.email }, guest.shareText)} className="flex items-center justify-center gap-1.5 bg-green-700 px-2 py-3 text-white hover:bg-green-600">
                <MessageSquare size={15} className="shrink-0" /> {messageApp(guest.way)}
              </a>
              <button type="button" onClick={() => navigator.clipboard?.writeText(guest.shareText).then(() => setCopied(guest.id))} className="flex items-center justify-center gap-1.5 border border-champagne/40 px-2 py-3 text-champagne hover:bg-champagne/10">
                {copied === guest.id ? <Check size={15} className="shrink-0" /> : <Copy size={15} className="shrink-0" />} {copied === guest.id ? "Kopiert" : "Kopieren"}
              </button>
            </div>
            <button type="button" disabled={mark.isPending} onClick={() => mark.mutate({ id: guest.id, sent: true }, { onSuccess: () => setIds((list) => list.filter((id) => id !== guest.id)) })} className="mt-2 flex w-full items-center justify-center gap-1.5 border border-champagne/40 px-2 py-3 text-sm text-champagne hover:bg-champagne/10 disabled:opacity-40">
              <Check size={15} className="shrink-0" /> Ist geschickt
            </button>
          </div>
        ))}
        {mark.error && <p role="alert" className="mt-2 text-sm text-red-300">{(mark.error as Error).message}</p>}
        <button type="button" onClick={close} className="mt-4 w-full py-2.5 text-sm text-vanilla/70 underline underline-offset-4">Später (steht dann auf der Startseite)</button>
      </div>
    </div>
  );
}
