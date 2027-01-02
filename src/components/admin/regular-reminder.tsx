import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Mail, MessageCircle } from "lucide-react";
import { useContact } from "@/components/admin/customer-contact-field";
import { realEmail } from "@/lib/countdown-share";
import { messageApp, messageLink, phoneWay } from "@/lib/customer-contact";
import { getCustomerLanguage } from "@/lib/customer-language.functions";
import { comeBackText } from "@/lib/customer-texts";
import { markRegularReminded } from "@/lib/regulars.functions";
import type { RegularCustomer } from "@/lib/regulars";

const buttonClass = "flex min-h-11 items-center justify-center gap-2 border border-champagne/40 px-3 py-2.5 text-sm text-champagne hover:bg-champagne/10";

/** Fertige Erinnerung mit Knöpfen. Lädt erst, wenn sie gebraucht wird; verschickt nichts von selbst. */
export function RegularReminder({ customer }: { customer: RegularCustomer }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className={`${buttonClass} mt-3 w-full`}><MessageCircle size={16} /> Erinnerung schreiben</button>;
  }
  return <ReminderForm customer={customer} />;
}

function ReminderForm({ customer }: { customer: RegularCustomer }) {
  const key = customer.emails.find((email) => realEmail(email)) ?? customer.emails[0] ?? "";
  const contact = useContact({ email: key, phone: customer.number });
  const email = realEmail(key) ?? contact.email;
  const loadLanguage = useServerFn(getCustomerLanguage);
  const langQ = useQuery({ queryKey: ["customer-language", key], queryFn: () => loadLanguage({ data: { email: key } }), enabled: Boolean(key) });
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const qc = useQueryClient();
  const markFn = useServerFn(markRegularReminded);
  const mark = useMutation({
    mutationFn: (reminded: boolean) => markFn({ data: { emails: customer.emails, reminded } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-regulars"] }),
  });

  if (langQ.isLoading) return <p className="mt-3 text-xs text-vanilla/50">Nachricht wird vorbereitet…</p>;
  const lang = langQ.data?.lang ?? "de";
  const text = edited ?? comeBackText(customer.name, lang);
  const way = phoneWay(contact.way);
  const to = { number: customer.number, email };
  const remember = () => { if (customer.emails.length) mark.mutate(true); };
  const subject = lang === "en" ? "Your next visit" : "Dein nächster Besuch";

  return (
    <div className="mt-3 border-t border-champagne/10 pt-3">
      <label className="eyebrow mb-1.5 block" htmlFor={`erinnerung-${customer.key}`}>Erinnerung</label>
      <textarea
        id={`erinnerung-${customer.key}`}
        value={text}
        onChange={(e) => setEdited(e.target.value)}
        rows={11}
        className="w-full border border-champagne/25 bg-anthracite/40 p-3 text-base leading-relaxed text-vanilla focus:border-champagne focus:outline-none sm:text-sm"
      />
      <div className={`mt-2 grid gap-2 ${email ? "grid-cols-2" : ""}`}>
        <a {...messageLink(way, to, text)} onClick={remember} className={buttonClass}><MessageCircle size={16} /> {messageApp(way)}</a>
        {email && <a {...messageLink("email", to, text, subject)} onClick={remember} className={buttonClass}><Mail size={16} /> E-Mail</a>}
      </div>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); })}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 text-xs text-vanilla/60 hover:text-champagne"
      >
        <Copy size={14} /> {copied ? "Kopiert" : "Text kopieren (z. B. für Telegram)"}
      </button>
      {!customer.number && <p className="text-[0.65rem] text-vanilla/50">Keine Handynummer hinterlegt. Den Kontakt wählst du dann in {messageApp(way)} selbst aus.</p>}
      {customer.remindedOn && (
        <p className="mt-1 text-[0.65rem] text-vanilla/50">
          Als erinnert gemerkt.{" "}
          <button type="button" disabled={mark.isPending} onClick={() => mark.mutate(false)} className="p-1 underline underline-offset-4 hover:text-champagne">Doch nicht geschrieben</button>
        </p>
      )}
      {mark.error && <p role="alert" className="mt-1 text-xs text-red-300">{(mark.error as Error).message}</p>}
    </div>
  );
}
