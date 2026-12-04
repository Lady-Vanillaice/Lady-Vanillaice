import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { useTr, useLang } from "@/i18n";
import { getSiteContent } from "@/lib/site-content.functions";
import { PREP_MIN_DAYS, PREP_PACKAGES, PREP_PRICES_SLUG, parsePrepPrices, prepMessagesLabel } from "@/lib/preparation";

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
        </div>
      </section>
    </>
  );
}
