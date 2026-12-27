import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2 } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { useLang, useTr } from "@/i18n";
import { WORN_ITEM_OPTIONS } from "@/lib/worn-items";
import { submitWornItemsRequest } from "@/lib/worn-items.functions";

export const Route = createFileRoute("/getragene-waesche")({
  head: () => ({
    meta: [
      { title: "Getragene Wäsche — Lady Vanilla Ice" },
      { name: "description", content: "Getragene Wäsche von Lady Vanilla Ice: Schreib mir deine Wünsche – ich schicke dir einen persönlichen Preisvorschlag." },
      { property: "og:title", content: "Getragene Wäsche — Lady Vanilla Ice" },
      { property: "og:description", content: "Deine Wünsche, mein Preisvorschlag. Diskret und persönlich." },
      { property: "og:url", content: "https://lady-vanillaice.com/getragene-waesche" },
    ],
    links: [{ rel: "canonical", href: "https://lady-vanillaice.com/getragene-waesche" }],
  }),
  component: WornItemsPage,
});

function WornItemsPage() {
  const tr = useTr();
  const steps = [
    tr("Du schreibst mir unten, was du dir wünschst – Socken, Nylons, Höschen, Latex und mehr. Farbe und Material darfst du selbst wählen.", "Tell me below what you wish for – socks, nylons, panties, latex and more. You choose the colour and material."),
    tr("Ich schaue mir deine Wünsche an und schicke dir einen Preisvorschlag – und sage dir ehrlich, was machbar ist und was nicht.", "I look at your wishes and send you a price proposal – and tell you honestly what is possible and what isn't."),
    tr("Bist du einverstanden, bekommst du die Zahlungsinfos.", "If you agree, you get the payment details."),
    tr("Nach der Zahlung trage ich dein Stück, schweiße es luftdicht ein – damit mein Duft nicht verloren geht – und schicke es dir diskret zu.", "After payment I wear your item, seal it airtight – so my scent is not lost – and send it to you discreetly."),
  ];
  const rules = [
    tr("Nur ab 18 Jahren.", "Only 18+."),
    tr("Bezahlt wird im Voraus.", "Payment in advance."),
    tr("Luftdicht eingeschweißt, damit der Duft erhalten bleibt.", "Sealed airtight so the scent is preserved."),
    tr("Diskreter Versand in neutraler Verpackung.", "Discreet shipping in neutral packaging."),
    tr("Was ich trage und wie lange, entscheide am Ende ich.", "In the end, I decide what I wear and for how long."),
  ];
  return (
    <>
      <PageHeader
        eyebrow={tr("Ein Stück von mir", "A piece of me")}
        title={
          <>
            {tr("Getragene ", "Worn ")}
            <em className="font-script gold-text not-italic">{tr("Wäsche", "lingerie")}</em>
          </>
        }
        intro={tr(
          "Socken, Nylons, Höschen, Latex – getragen von mir, luftdicht eingeschweißt, damit mein Duft erhalten bleibt. Schreib mir deine Wünsche, ich schicke dir einen persönlichen Preisvorschlag.",
          "Socks, nylons, panties, latex – worn by me, sealed airtight so my scent is preserved. Tell me your wishes and I'll send you a personal price proposal.",
        )}
      />
      <section className="py-16 pb-24">
        <div className="container-luxe max-w-2xl">
          <div className="border border-champagne/25 bg-card p-6 md:p-10">
            <div className="eyebrow mb-2">{tr("So funktioniert es", "How it works")}</div>
            <ol className="space-y-3 mb-8">
              {steps.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm leading-relaxed text-vanilla/80">
                  <span className="font-display text-champagne w-4 shrink-0">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <div className="eyebrow mb-2">{tr("Meine Regeln", "My rules")}</div>
            <ul className="space-y-3">
              {rules.map((rule) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-vanilla/80">
                  <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
          <RequestForm />
        </div>
      </section>
    </>
  );
}

function RequestForm() {
  const tr = useTr();
  const { lang } = useLang();
  const submit = useServerFn(submitWornItemsRequest);
  const [items, setItems] = useState<string[]>([]);
  const [adult, setAdult] = useState(false);
  const [done, setDone] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: (fd: FormData) =>
      submit({
        data: {
          name: String(fd.get("name") ?? ""),
          email: String(fd.get("email") ?? ""),
          whatsapp: String(fd.get("whatsapp") ?? ""),
          color: String(fd.get("color") ?? ""),
          material: String(fd.get("material") ?? ""),
          wishes: String(fd.get("wishes") ?? ""),
          website: String(fd.get("website") ?? ""),
          items: items as any,
          adult: true,
          lang,
        },
      }),
    onSuccess: () => setDone(true),
  });

  if (done) {
    return (
      <div id="anfragen" className="mt-8 border border-champagne/40 bg-card p-6 text-center md:p-10">
        <CheckCircle2 size={40} className="mx-auto mb-3 text-champagne" strokeWidth={1.2} />
        <h3 className="font-display text-2xl gold-text mb-2">{tr("Anfrage gesendet", "Request sent")}</h3>
        <p className="text-sm text-vanilla/70">
          {tr("Ich melde mich bei dir mit meinem Preisvorschlag.", "I will get back to you with my price proposal.")}
        </p>
      </div>
    );
  }

  return (
    <form
      id="anfragen"
      className="mt-8 space-y-4 border border-champagne/25 bg-card p-6 md:p-10"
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
      <div>
        <label className="eyebrow block mb-1.5">{tr("Name oder Pseudonym", "Name or pseudonym")}</label>
        <input name="name" required minLength={2} maxLength={100} className="input-luxe" />
      </div>
      <div>
        <div className="eyebrow mb-1.5">{tr("Was interessiert dich? (optional)", "What are you interested in? (optional)")}</div>
        <div className="flex flex-wrap gap-2">
          {WORN_ITEM_OPTIONS.map((o) => {
            const active = items.includes(o.key);
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => setItems(active ? items.filter((i) => i !== o.key) : [...items, o.key])}
                className={`border px-3 py-1.5 text-xs transition ${active ? "border-champagne bg-champagne/15 text-vanilla" : "border-champagne/25 text-vanilla/70 hover:border-champagne/50"}`}
              >
                {lang === "en" ? o.en : o.key}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="eyebrow block mb-1.5">{tr("Farbe", "Colour")}</label>
          <input name="color" maxLength={100} list="worn-colors" className="input-luxe" placeholder={tr("z. B. Schwarz", "e.g. black")} />
          <datalist id="worn-colors">
            {["Schwarz", "Weiß", "Rot", "Hautfarben", "Rosa", "Bunt"].map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
        <div>
          <label className="eyebrow block mb-1.5">{tr("Material", "Material")}</label>
          <input name="material" maxLength={100} list="worn-materials" className="input-luxe" placeholder={tr("z. B. Spitze", "e.g. lace")} />
          <datalist id="worn-materials">
            {["Baumwolle", "Spitze", "Satin", "Seide", "Nylon", "Latex", "Lack", "Leder", "Mikrofaser"].map((m) => <option key={m} value={m} />)}
          </datalist>
        </div>
      </div>
      <div>
        <label className="eyebrow block mb-1.5">{tr("Deine Wünsche", "Your wishes")}</label>
        <textarea
          name="wishes"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          className="input-luxe resize-y"
          placeholder={tr("z. B. Nylons, 2 Tage getragen, nach dem Training …", "e.g. nylons, worn for 2 days, after a workout …")}
        />
      </div>
      <p className="text-xs leading-relaxed text-vanilla/60">
        {tr("Wie soll ich dir antworten? Gib mindestens eins an: E-Mail oder WhatsApp.", "How should I reply? Enter at least one: email or WhatsApp.")}
      </p>
      <div>
        <label className="eyebrow block mb-1.5">WhatsApp</label>
        <input name="whatsapp" type="tel" maxLength={40} className="input-luxe" placeholder="+49 151 23456789" />
      </div>
      <div>
        <label className="eyebrow block mb-1.5">{tr("E-Mail", "Email")}</label>
        <input name="email" type="email" maxLength={200} className="input-luxe" />
      </div>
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
        <div className="text-xs text-destructive bg-destructive/10 border border-destructive/30 p-3">{localError ?? (mut.error as Error).message}</div>
      )}
      <button type="submit" disabled={mut.isPending || !adult} className="btn-gold w-full justify-center disabled:opacity-40">
        {mut.isPending ? tr("Wird gesendet…", "Sending…") : tr("Anfrage senden", "Send request")}
      </button>
    </form>
  );
}
