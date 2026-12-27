import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CheckCircle2 } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { useTr, useLang } from "@/i18n";
import { getSiteContent } from "@/lib/site-content.functions";
import { PREP_MIN_DAYS, PREP_PACKAGES, PREP_PRICES_SLUG, berlinDateKey, daysBetween, parsePrepPrices, prepDates, prepMessagesLabel, prepPrice, type PrepPaket } from "@/lib/preparation";
import { submitPreparationRequest } from "@/lib/preparation.functions";

export const Route = createFileRoute("/vorbereitung")({
  head: () => ({
    meta: [
      { title: "Vorbereitung — Lady Vanilla Ice" },
      { name: "description", content: "Vorbereitung auf deine Session bei Lady Vanilla Ice: Bilder und Sprachnachrichten per WhatsApp bis zum Termin. Basis, Plus oder Intensiv." },
      { property: "og:title", content: "Vorbereitung — Lady Vanilla Ice" },
      { property: "og:description", content: "Bis zur Session gehörst du schon mir: Bilder und Sprachnachrichten per WhatsApp." },
      { property: "og:url", content: "https://lady-vanillaice.com/vorbereitung" },
    ],
    links: [{ rel: "canonical", href: "https://lady-vanillaice.com/vorbereitung" }],
  }),
  component: VorbereitungPage,
});

function VorbereitungPage() {
  const tr = useTr();
  const { lang } = useLang();
  const getContent = useServerFn(getSiteContent);
  const pricesQ = useQuery({
    queryKey: ["site-content", PREP_PRICES_SLUG],
    queryFn: () => getContent({ data: { slug: PREP_PRICES_SLUG } }),
    staleTime: 5 * 60_000,
  });
  const prices = parsePrepPrices(pricesQ.data?.body);

  const steps = [
    tr("Du wählst im Kalender deinen Termin.", "You pick your appointment in the calendar."),
    tr("Bei der Buchung kreuzt du ein Vorbereitungs-Paket an. Der Preis wird automatisch berechnet – je nachdem, wie viele Tage es noch bis zu deinem Termin sind.", "When booking, you tick a preparation package. The price is calculated automatically, depending on how many days are left until your appointment."),
    tr("Sobald ich deinen Termin bestätigt habe, beginnt die Vorbereitung.", "As soon as I have confirmed your appointment, the preparation begins."),
    tr("Bis zur Session bekommst du von mir Bilder oder Sprachnachrichten per WhatsApp – damit du schon vorher weißt, wem du gehörst.", "Until the session you get pictures or voice messages from me via WhatsApp, so you know beforehand who you belong to."),
  ];

  const rules = [
    tr("Bezahlt wird im Voraus, zusammen mit deinem Termin.", "Payment is in advance, together with your appointment."),
    tr("Für die Vorbereitung brauche ich deine WhatsApp-Nummer.", "For the preparation I need your WhatsApp number."),
    tr(`Buchbar, wenn dein Termin mindestens ${PREP_MIN_DAYS} Tage entfernt ist.`, `Available if your appointment is at least ${PREP_MIN_DAYS} days away.`),
    tr("Wann genau ich schreibe, bestimme ich.", "I decide exactly when I write."),
  ];

  return (
    <>
      <PageHeader
        eyebrow={tr("Zusatz zu deiner Session", "Add-on to your session")}
        title={
          <>
            {tr("Vor", "Pre")}
            <em className="font-script gold-text not-italic">{tr("bereitung", "paration")}</em>
          </>
        }
        intro={tr(
          "Deine Session beginnt nicht erst an der Tür. Mit der Vorbereitung gehörst du mir schon in den Tagen davor: Ich schicke dir Bilder und Sprachnachrichten, und du denkst an nichts anderes mehr.",
          "Your session doesn't start at the door. With the preparation you belong to me in the days before: I send you pictures and voice messages, and you think of nothing else.",
        )}
      />

      <section className="py-16">
        <div className="container-luxe max-w-5xl">
          <div className="grid gap-6 md:grid-cols-3">
            {PREP_PACKAGES.map((pkg) => (
              <div key={pkg.key} className={`flex flex-col border bg-card p-8 ${pkg.key === "Intensiv" ? "border-champagne/60" : "border-champagne/20"}`}>
                <div className="eyebrow mb-3">{tr("Paket", "Package")}</div>
                <h2 className="font-display text-3xl text-vanilla">{pkg.key}</h2>
                <div className="mt-3 mb-4">
                  <span className="font-display text-4xl gold-text">{prices[pkg.key]} €</span>
                  <span className="text-sm text-vanilla/60"> {tr("pro Woche", "per week")}</span>
                </div>
                <p className="flex gap-3 text-sm leading-relaxed text-vanilla/75">
                  <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                  <span>{prepMessagesLabel(pkg.perWeek, lang === "en" ? "en" : "de")} {tr("bis zu deinem Termin", "until your appointment")}</span>
                </p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-sm text-vanilla/70">
            {tr(
              "Der Preis wird nach den Tagen bis zu deinem Termin berechnet (mindestens eine Woche) und auf volle 5 € gerundet.",
              "The price is based on the days until your appointment (at least one week) and rounded to full €5.",
            )}
          </p>
        </div>
      </section>

      <section className="pb-24">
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
            <ul className="space-y-3 mb-8">
              {rules.map((rule) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-vanilla/80">
                  <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            <Link to="/kalender" className="btn-gold w-full justify-center">
              {tr("Zum Kalender", "Go to calendar")}
            </Link>
          </div>
          <LaterRequestForm pricesBody={pricesQ.data?.body ?? ""} />
        </div>
      </section>
    </>
  );
}

/** Session schon gebucht? Vorbereitung später anfragen – Zahlung erst nach meiner Antwort. */
function LaterRequestForm({ pricesBody }: { pricesBody: string }) {
  const tr = useTr();
  const { lang } = useLang();
  const submit = useServerFn(submitPreparationRequest);
  const [sessionDate, setSessionDate] = useState("");
  const [paket, setPaket] = useState<PrepPaket | "">("");
  const [done, setDone] = useState<number | null>(null);
  const todayKey = berlinDateKey(new Date());
  const days = sessionDate ? daysBetween(todayKey, sessionDate) : 0;
  const prices = parsePrepPrices(pricesBody);
  const tooShort = Boolean(sessionDate) && days < PREP_MIN_DAYS;
  const mut = useMutation({
    mutationFn: (fd: FormData) =>
      submit({
        data: {
          name: String(fd.get("name") ?? ""),
          phone: String(fd.get("phone") ?? ""),
          email: String(fd.get("email") ?? ""),
          message: String(fd.get("message") ?? ""),
          website: String(fd.get("website") ?? ""),
          sessionDate,
          paket: paket as PrepPaket,
          lang,
        },
      }),
    onSuccess: (res) => setDone(res.preis),
  });

  if (done != null) {
    return (
      <div id="anfragen" className="mt-8 border border-champagne/40 bg-card p-6 text-center md:p-10">
        <CheckCircle2 size={40} className="mx-auto mb-3 text-champagne" strokeWidth={1.2} />
        <h3 className="font-display text-2xl gold-text mb-2">{tr("Anfrage gesendet", "Request sent")}</h3>
        <p className="text-sm text-vanilla/70">
          {tr(
            "Ich melde mich bei dir per WhatsApp mit den Zahlungsinfos. Sobald die Zahlung da ist, geht deine Vorbereitung los.",
            "I will contact you via WhatsApp with the payment details. As soon as the payment has arrived, your preparation begins.",
          )}
        </p>
      </div>
    );
  }

  return (
    <details id="anfragen" className="mt-8 border border-champagne/25 bg-card">
      <summary className="cursor-pointer px-6 py-4 text-sm text-champagne hover:text-vanilla md:px-10">
        {tr("Session schon gebucht? Vorbereitung später dazubuchen", "Session already booked? Add the preparation later")}
      </summary>
      <form
        className="space-y-4 border-t border-champagne/15 p-6 md:p-10"
        onSubmit={(e) => {
          e.preventDefault();
          if (!sessionDate || !paket || tooShort) return;
          mut.mutate(new FormData(e.currentTarget));
        }}
      >
        <p className="text-xs leading-relaxed text-vanilla/60">
          {tr(
            "Gib das Datum deiner Session ein und wähle ein Paket. Du bekommst von mir die Zahlungsinfos – erst nach der Zahlung startet die Vorbereitung. So zahlst du nur für die Zeit, die du wirklich willst.",
            "Enter the date of your session and choose a package. I will send you the payment details – the preparation only starts after payment. So you only pay for the time you really want.",
          )}
        </p>
        <div>
          <label className="eyebrow block mb-1.5">{tr("Datum deiner Session", "Date of your session")}</label>
          <input type="date" required min={todayKey} value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} className="input-luxe" />
          {tooShort && (
            <p className="mt-1 text-[0.7rem] text-vanilla/50">{tr(`Buchbar ab ${PREP_MIN_DAYS} Tagen vor der Session.`, `Available from ${PREP_MIN_DAYS} days before the session.`)}</p>
          )}
        </div>
        {sessionDate && !tooShort && (
          <div className="grid gap-2">
            <div className="text-[0.7rem] text-vanilla/55">{tr(`Noch ${days} Tage bis zu deiner Session.`, `${days} days until your session.`)}</div>
            {PREP_PACKAGES.map((p) => {
              const active = paket === p.key;
              const count = prepDates(p.key, todayKey, sessionDate).length;
              return (
                <label
                  key={p.key}
                  className={`flex cursor-pointer items-center gap-3 border p-3 text-xs transition ${
                    active ? "border-champagne bg-champagne/15 text-vanilla" : "border-champagne/25 text-vanilla/70 hover:border-champagne/50"
                  }`}
                >
                  <input type="radio" name="paket" checked={active} onChange={() => setPaket(p.key)} className="h-4 w-4 shrink-0" />
                  <span className="flex-1">
                    <span className="font-medium text-vanilla">{p.key}</span>
                    <span className="text-vanilla/60"> · {prepMessagesLabel(p.perWeek, lang === "en" ? "en" : "de")}</span>
                    <span className="block text-[0.65rem] text-vanilla/45">
                      {tr(`ca. ${count} Nachricht${count === 1 ? "" : "en"} bis zur Session`, `approx. ${count} message${count === 1 ? "" : "s"} until the session`)}
                    </span>
                  </span>
                  <span className="font-display text-lg gold-text whitespace-nowrap">{prepPrice(prices[p.key], days)} €</span>
                </label>
              );
            })}
            <p className="text-[0.65rem] text-vanilla/45">
              {tr("Der Preis gilt, wenn du heute bezahlst. Zahlst du später, wird er kleiner – es zählen die Tage ab der Zahlung.", "The price applies if you pay today. If you pay later, it gets lower – the days from payment count.")}
            </p>
          </div>
        )}
        <div>
          <label className="eyebrow block mb-1.5">{tr("Name oder Pseudonym", "Name or pseudonym")}</label>
          <input name="name" required minLength={2} maxLength={100} className="input-luxe" />
        </div>
        <div>
          <label className="eyebrow block mb-1.5">WhatsApp</label>
          <input name="phone" type="tel" required maxLength={40} className="input-luxe" placeholder="+49 151 23456789" />
        </div>
        <div>
          <label className="eyebrow block mb-1.5">{tr("E-Mail (optional)", "Email (optional)")}</label>
          <input name="email" type="email" maxLength={200} className="input-luxe" />
        </div>
        <div>
          <label className="eyebrow block mb-1.5">{tr("Nachricht (optional)", "Message (optional)")}</label>
          <textarea name="message" rows={2} maxLength={500} className="input-luxe resize-y" />
        </div>
        <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        {mut.error && <div className="text-xs text-destructive bg-destructive/10 border border-destructive/30 p-3">{(mut.error as Error).message}</div>}
        <button type="submit" disabled={mut.isPending || !sessionDate || !paket || tooShort} className="btn-gold w-full justify-center disabled:opacity-40">
          {mut.isPending ? tr("Wird gesendet…", "Sending…") : tr("Vorbereitung anfragen", "Request preparation")}
        </button>
      </form>
    </details>
  );
}
