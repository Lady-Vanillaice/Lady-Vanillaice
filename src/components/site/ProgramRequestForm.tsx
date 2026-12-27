import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { useLang, useTr } from "@/i18n";
import { PROGRAMS, type ProgramKind } from "@/lib/program-requests";
import { submitProgramRequest } from "@/lib/program-requests.functions";

/** Anfrageformular für Keyholding und Langzeiterziehung. Landet im Admin unter „Anfragen“. */
export function ProgramRequestForm({ kind }: { kind: ProgramKind }) {
  const tr = useTr();
  const { lang } = useLang();
  const submit = useServerFn(submitProgramRequest);
  const [paket, setPaket] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: (fd: FormData) => {
      const value = (key: string) => String(fd.get(key) ?? "");
      return submit({
        data: { kind, name: value("name"), email: value("email"), whatsapp: value("whatsapp"), message: value("message"), website: value("website"), paket, adult: true, lang },
      });
    },
  });

  if (mut.isSuccess) {
    return (
      <div id="anfragen" className="scroll-mt-28 border border-champagne/40 bg-card p-6 text-center md:p-10">
        <CheckCircle2 size={40} className="mx-auto mb-3 text-champagne" strokeWidth={1.2} />
        <h3 className="font-display text-2xl gold-text mb-2">{tr("Anfrage gesendet", "Request sent")}</h3>
        <p className="text-sm text-vanilla/70">{tr("Ich melde mich bei dir. Warte geduldig.", "I will get back to you. Wait patiently.")}</p>
      </div>
    );
  }

  return (
    <form
      id="anfragen"
      className="scroll-mt-28 space-y-4 border border-champagne/25 bg-card p-6 md:p-10"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!String(fd.get("email") ?? "").trim() && !String(fd.get("whatsapp") ?? "").trim()) {
          setLocalError(tr("Bitte gib deine E-Mail oder deine WhatsApp-Nummer an.", "Please enter your email or your WhatsApp number."));
          return;
        }
        setLocalError(null);
        mut.mutate(fd);
      }}
    >
      <div className="eyebrow">{tr("Deine Anfrage", "Your request")}</div>
      <label className="block">
        <span className="eyebrow block mb-1.5">{tr("Name oder Pseudonym", "Name or pseudonym")}</span>
        <input name="name" required minLength={2} maxLength={100} className="input-luxe" />
      </label>
      <div>
        <div className="eyebrow mb-1.5">
          {kind === "keyholding" ? tr("Wie lange willst du verschlossen sein?", "How long do you want to be locked?") : tr("Welche Stufe?", "Which level?")}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[...PROGRAMS[kind].packages, null].map((p) => {
            const active = paket === (p?.name ?? null);
            return (
              <button
                key={p?.name ?? "offen"}
                type="button"
                aria-pressed={active}
                onClick={() => setPaket(p?.name ?? null)}
                className={`border px-3 py-2 text-xs transition ${active ? "border-champagne bg-champagne/15 text-vanilla" : "border-champagne/25 text-vanilla/70 hover:border-champagne/50"}`}
              >
                {p ? tr(p.name, p.en) : tr("Weiß ich noch nicht", "Not sure yet")}
                {p?.price != null && <span className="block text-champagne">{tr(`${p.price} €`, `€ ${p.price}`)}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <label className="block">
        <span className="eyebrow block mb-1.5">{tr("Erzähl mir von dir", "Tell me about yourself")}</span>
        <textarea
          name="message"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          className="input-luxe resize-y"
          placeholder={
            kind === "keyholding"
              ? tr("Deine Erfahrung, deine Tabus und ob du schon einen Käfig hast …", "Your experience, your limits and whether you already have a cage …")
              : tr("Deine Erfahrung, deine Vorlieben und deine Tabus …", "Your experience, your preferences and your limits …")
          }
        />
      </label>
      <p className="text-xs leading-relaxed text-vanilla/60">
        {tr("Wie soll ich dir antworten? Gib mindestens eins an: WhatsApp oder E-Mail.", "How should I reply? Enter at least one: WhatsApp or email.")}
      </p>
      <label className="block">
        <span className="eyebrow block mb-1.5">WhatsApp</span>
        <input name="whatsapp" type="tel" maxLength={40} className="input-luxe" placeholder="+49 151 23456789" />
      </label>
      <label className="block">
        <span className="eyebrow block mb-1.5">{tr("E-Mail", "Email")}</span>
        <input name="email" type="email" maxLength={200} className="input-luxe" />
      </label>
      <label className="flex items-start gap-3 text-xs leading-relaxed text-vanilla/70">
        <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {tr(
            <>Ich bin volljährig (18+) und stimme der vertraulichen Verarbeitung meiner Daten zur Anfrageabwicklung gemäß <a href="/datenschutz" className="text-champagne hover:underline">Datenschutzerklärung</a> zu.</>,
            <>I am 18+ and consent to the confidential processing of my data for handling my request in accordance with the <a href="/datenschutz" className="text-champagne hover:underline">privacy policy</a>.</>,
          )}
        </span>
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {(localError || mut.error) && (
        <div role="alert" className="text-xs text-destructive bg-destructive/10 border border-destructive/30 p-3">{localError ?? (mut.error as Error).message}</div>
      )}
      <button type="submit" disabled={mut.isPending || !adult} className="btn-gold w-full justify-center disabled:opacity-40">
        {mut.isPending ? tr("Wird gesendet…", "Sending…") : tr("Anfrage senden", "Send request")}
      </button>
    </form>
  );
}
