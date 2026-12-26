import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { useTr } from "@/i18n";
import { KEYHOLDING_PACKAGES } from "@/lib/keyholding";

const WHATSAPP_LINK = "https://wa.me/4915170568230";

export const Route = createFileRoute("/keyholding")({
  head: () => ({
    meta: [
      { title: "Chastity Keyholding — Lady Vanilla Ice" },
      { name: "description", content: "Chastity Keyholding bei Lady Vanilla Ice: Du trägst den Käfig, ich verwalte den Schlüssel. Was Keyholding ist, wie es abläuft und welche Regeln gelten." },
      { property: "og:title", content: "Chastity Keyholding — Lady Vanilla Ice" },
      { property: "og:description", content: "Du trägst den Käfig, ich verwalte den Schlüssel. Ablauf, Regeln und Laufzeiten." },
      { property: "og:url", content: "https://lady-vanillaice.com/keyholding" },
    ],
    links: [{ rel: "canonical", href: "https://lady-vanillaice.com/keyholding" }],
  }),
  component: KeyholdingPage,
});

function KeyholdingPage() {
  const tr = useTr();

  const steps = [
    {
      title: tr("Wir reden", "We talk"),
      text: tr(
        "Du schreibst mir, welche Erfahrung du hast und welchen Käfig du trägst. Wir klären Tabus, Grenzen und deinen Alltag.",
        "You tell me about your experience and which cage you wear. We discuss your limits, your boundaries and your daily life.",
      ),
    },
    {
      title: tr("Du verschließt dich", "You lock yourself"),
      text: tr(
        "Ab jetzt gehört der Schlüssel mir. Ob du ihn mir persönlich übergibst oder wir es aus der Ferne lösen, besprechen wir vorher.",
        "From now on the key is mine. Whether you hand it over in person or we arrange it remotely is agreed beforehand.",
      ),
    },
    {
      title: tr("Ich kontrolliere", "I control"),
      text: tr(
        "Du meldest dich bei mir und beweist mir, dass du verschlossen bist, wenn ich es verlange.",
        "You report to me and prove that you are locked whenever I ask for it.",
      ),
    },
    {
      title: tr("Ich entscheide", "I decide"),
      text: tr(
        "Du darfst bitten. Ob und wann du aufgeschlossen wirst, bestimme ich.",
        "You may beg. Whether and when you are unlocked is up to me.",
      ),
    },
  ];

  const rules = [
    tr("Bezahlt wird immer im Voraus. Ohne Zahlung kein Keyholding.", "Payment is always in advance. No payment, no keyholding."),
    tr("Dein Käfig muss gut sitzen. Zum Reinigen darfst du ihn nach Absprache abnehmen.", "Your cage has to fit well. You may take it off for cleaning as agreed."),
    tr("Bei Schmerzen, Taubheit, Schwellung oder Verfärbung nimmst du ihn sofort ab und sagst mir Bescheid. Dafür brauchst du keine Erlaubnis.", "In case of pain, numbness, swelling or discolouration you take it off immediately and let me know. You don't need permission for that."),
    tr("Für den Notfall kommst du immer selbst aus dem Käfig heraus, zum Beispiel mit einem versiegelten Ersatzschlüssel.", "In an emergency you can always get out of the cage yourself, for example with a sealed spare key."),
    tr("Nur ab 18 Jahren.", "18+ only."),
  ];

  return (
    <>
      <PageHeader
        eyebrow={tr("Du trägst den Käfig, ich habe den Schlüssel", "You wear the cage, I hold the key")}
        title={
          <>
            Chastity <em className="font-script gold-text not-italic">Keyholding</em>
          </>
        }
        intro={tr(
          "Deine Lust gehört dir nicht mehr. Du gibst mir den Schlüssel, und ich entscheide, wann du ihn wiedersiehst.",
          "Your lust no longer belongs to you. You give me the key, and I decide when you see it again.",
        )}
      />

      <section className="py-16">
        <div className="container-luxe max-w-3xl">
          <div className="eyebrow mb-3">{tr("Was ist das genau?", "What exactly is it?")}</div>
          <h2 className="font-display text-3xl md:text-4xl text-vanilla mb-6">
            {tr("Keuschhaltung mit einer Herrin", "Chastity with a mistress")}
          </h2>
          <div className="space-y-4 text-vanilla/75 leading-relaxed">
            <p>
              {tr(
                "„Chastity“ bedeutet Keuschhaltung: Du trägst einen Keuschheitskäfig, der verhindert, dass du dich selbst befriedigst. „Keyholding“ bedeutet, dass nicht du den Schlüssel verwaltest, sondern ich als deine Keyholderin.",
                "“Chastity” means that you wear a chastity cage that keeps you from pleasuring yourself. “Keyholding” means that you don't manage the key yourself: I do, as your keyholder.",
              )}
            </p>
            <p>
              {tr(
                "Der Reiz liegt im Kopf. Du spürst den ganzen Tag, dass jemand anderes über dich bestimmt: bei der Arbeit, unterwegs, nachts im Bett. Du wartest, du bittest, und du lernst Geduld.",
                "The thrill is in your mind. All day long you feel that someone else is in charge of you: at work, on the go, at night in bed. You wait, you beg, and you learn patience.",
              )}
            </p>
            <p>
              {tr(
                "Das geht auch, wenn du nicht in München wohnst. Einen passenden Käfig brauchst du selbst.",
                "This also works if you don't live in Munich. You need your own well-fitting cage.",
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="pb-16">
        <div className="container-luxe max-w-5xl">
          <div className="eyebrow mb-6 text-center">{tr("So läuft es ab", "How it works")}</div>
          <ol className="grid gap-px border border-champagne/15 bg-champagne/15 sm:grid-cols-2">
            {steps.map((step, i) => (
              <li key={step.title} className="bg-background p-8">
                <div className="font-display text-3xl gold-text mb-2">{i + 1}</div>
                <h3 className="font-display text-2xl text-vanilla mb-2">{step.title}</h3>
                <p className="text-sm leading-relaxed text-vanilla/70">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="preise" className="scroll-mt-28 pb-16">
        <div className="container-luxe max-w-5xl">
          <div className="eyebrow mb-6 text-center">{tr("Laufzeit & Preis", "Duration & price")}</div>
          <div className="grid gap-6 md:grid-cols-3">
            {KEYHOLDING_PACKAGES.map((pkg) => (
              <div key={pkg.name} className="border border-champagne/25 bg-card p-8 text-center">
                <h2 className="font-display text-3xl text-vanilla">{tr(pkg.name, pkg.en)}</h2>
                <div className={`mt-3 font-display gold-text ${pkg.price != null ? "text-4xl" : "text-2xl"}`}>
                  {pkg.price != null ? tr(`${pkg.price} €`, `€ ${pkg.price}`) : tr("Preis auf Anfrage", "Price on request")}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-sm text-vanilla/70">
            {tr("Du willst zusätzlich Aufgaben und tägliche Meldungen? Dann passt die ", "Would you like tasks and daily reports as well? Then have a look at my ")}
            <Link to="/langzeiterziehung" className="text-champagne underline underline-offset-4">
              {tr("Langzeiterziehung", "long-term training")}
            </Link>
            {tr(" besser zu dir.", ".")}
          </p>
        </div>
      </section>

      <section className="pb-24">
        <div className="container-luxe max-w-2xl">
          <div className="border border-champagne/25 bg-card p-6 md:p-10">
            <div className="eyebrow mb-4">{tr("Meine Regeln", "My rules")}</div>
            <ul className="space-y-3 mb-8">
              {rules.map((rule) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-vanilla/80">
                  <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm leading-relaxed text-vanilla/65 mb-6">
              {tr(
                "Bereit, den Schlüssel abzugeben? Dann schreib mir, wie lange du verschlossen sein willst.",
                "Ready to hand over the key? Then write to me and tell me how long you want to be locked.",
              )}
            </p>
            <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="btn-gold w-full justify-center">
              {tr("Per WhatsApp anfragen", "Request via WhatsApp")}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
