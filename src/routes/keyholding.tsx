import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { ProgramRequestForm } from "@/components/site/ProgramRequestForm";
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

  const yourPart = [
    tr("Du kaufst dir einen passenden Käfig oder Keuschheitsgürtel und trägst ihn für mich.", "You buy a well-fitting cage or chastity belt and wear it for me."),
    tr("Du gibst mir den Schlüssel, persönlich oder per Post. Oder du legst ihn in eine Box mit Code, den nur ich kenne.", "You give me the key, in person or by post. Or you put it in a box with a code only I know."),
    tr("Du schickst mir regelmäßig ein Kontrollfoto, auf Wunsch mit einer Tageszahl von mir. So weiß ich, dass du nicht schummelst.", "You regularly send me a control photo, with a number of the day from me if I ask for it. That way I know you are not cheating."),
  ];

  const myPart = [
    tr("Ich lege fest, wie lange du verschlossen bleibst.", "I decide how long you stay locked."),
    tr("Ich prüfe deine Fotos und schreibe dir ein- bis zweimal pro Woche.", "I check your photos and write to you once or twice a week."),
    tr("Ich entscheide, ob du öffnen darfst, ob ich verlängere oder ob du Strafzeit bekommst.", "I decide whether you may open it, whether I extend it or whether you get penalty time."),
  ];

  const rules = [
    tr("Bevor es losgeht, besprechen wir deine Erfahrung, deine Tabus und deine Grenzen.", "Before we start, we discuss your experience, your limits and your boundaries."),
    tr("Bezahlt wird immer im Voraus. Ohne Zahlung kein Keyholding.", "Payment is always in advance. No payment, no keyholding."),
    tr("Dein Käfig muss gut sitzen. Zum Reinigen darfst du ihn regelmäßig öffnen.", "Your cage has to fit well. You may open it regularly for cleaning."),
    tr("Bei Schmerzen, Taubheit, Schwellung oder Verfärbung nimmst du ihn sofort ab und sagst mir Bescheid. Dafür brauchst du keine Erlaubnis.", "In case of pain, numbness, swelling or discolouration you take it off immediately and let me know. You don't need permission for that."),
    tr("Du hast immer einen Notschlüssel bei dir, zum Beispiel versiegelt. Im Notfall kommst du damit jederzeit selbst heraus.", "You always keep an emergency key with you, for example sealed. In an emergency you can get out by yourself at any time."),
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
                "„Chastity“ bedeutet Keuschhaltung: Du trägst einen Keuschheitsgürtel oder Käfig, der verhindert, dass du dich selbst befriedigst. „Keyholding“ bedeutet, dass nicht du den Schlüssel verwaltest, sondern ich als deine Keyholderin. Ich bestimme, wann du öffnen darfst.",
                "“Chastity” means that you wear a chastity belt or cage that keeps you from pleasuring yourself. “Keyholding” means that you don't manage the key yourself: I do, as your keyholder. I decide when you may open it.",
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
          <div className="grid gap-6 md:grid-cols-2">
            {[
              { title: tr("Das machst du", "Your part"), items: yourPart },
              { title: tr("Das mache ich", "My part"), items: myPart },
            ].map((part) => (
              <div key={part.title} className="border border-champagne/20 bg-card p-8">
                <h3 className="font-display text-2xl text-vanilla mb-5">{part.title}</h3>
                <ul className="space-y-3">
                  {part.items.map((item) => (
                    <li key={item} className="flex gap-3 text-sm leading-relaxed text-vanilla/75">
                      <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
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
            <ul className="space-y-3">
              {rules.map((rule) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-vanilla/80">
                  <Check size={16} className="mt-0.5 shrink-0 text-champagne" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="my-8 text-center text-sm leading-relaxed text-vanilla/70">
            {tr(
              "Bereit, den Schlüssel abzugeben? Dann schreib mir, wie lange du verschlossen sein willst.",
              "Ready to hand over the key? Then write to me and tell me how long you want to be locked.",
            )}
          </p>
          <ProgramRequestForm kind="keyholding" />
          <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="btn-outline-gold mt-4 w-full justify-center">
            {tr("Oder per WhatsApp anfragen", "Or request via WhatsApp")}
          </a>
        </div>
      </section>
    </>
  );
}
