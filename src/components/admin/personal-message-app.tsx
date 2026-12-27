import { useState } from "react";
import { Check, Copy, MessageSquare } from "lucide-react";
import { messageApp, messageLink, type ContactWay } from "@/lib/customer-contact";

/** Knopf, der WhatsApp oder die Nachrichten-App mit der fertigen Nachricht öffnet. */
export function MessageAppButton({ way, number, text, disabled, onOpen }: { way: ContactWay; number: string; text: string; disabled: boolean; onOpen: () => void }) {
  const look = "flex w-full items-center justify-center gap-2 bg-green-700 px-4 py-3 text-base font-medium text-white";
  const label = <><MessageSquare size={16} className="shrink-0" /> In {messageApp(way)} öffnen</>;
  if (disabled || !text) return <button type="button" disabled className={`${look} opacity-40`}>{label}</button>;
  return <a {...messageLink(way, { number }, text)} onClick={onOpen} className={`${look} hover:bg-green-600`}>{label}</a>;
}

/** Vorschau des Textes, genau wie er in der App steht. */
export function MessageAppPreview({ way, number, text, error }: { way: ContactWay; number: string; text: string; error: string }) {
  const [copied, setCopied] = useState(false);
  if (error) return <p role="alert" className="text-sm text-red-300">Vorschau-Fehler: {error}</p>;
  if (!text) return <div className="border border-dashed border-champagne/20 p-6 text-center text-xs text-vanilla/60">Sobald oben Text steht, erscheint hier die fertige Nachricht.</div>;
  // *fett* so zeigen, wie WhatsApp es macht.
  const shown = way === "whatsapp" ? text.split(/(^\*[^*\n]+\*$)/m).map((part, i) => (i % 2 ? <strong key={i}>{part.slice(1, -1)}</strong> : part)) : text;
  return (
    <div>
      <p className="whitespace-pre-wrap break-words rounded-lg bg-green-950 p-3 text-sm leading-relaxed text-vanilla">{shown}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-vanilla/60">{number ? "Du tippst dort nur noch auf Senden." : `Keine Handynummer gespeichert. Du wählst den Kontakt in ${messageApp(way)} aus.`}</span>
        <button type="button" onClick={() => navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); })} className="inline-flex items-center gap-1.5 py-2 text-xs text-champagne underline underline-offset-4">
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Kopiert" : "Text kopieren"}
        </button>
      </div>
    </div>
  );
}
