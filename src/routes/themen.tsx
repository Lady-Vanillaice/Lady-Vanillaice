import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "../components/site/PageHeader";
import { SEO_GROUP_LABELS, SITE_URL, seoLandingList, type SeoGroup } from "@/lib/seo-landing-pages";

const TITLE = "Alle Themen – Sessions in München & online | Lady Vanilla Ice";
const DESCRIPTION =
  "Alle Themen von Lady Vanilla Ice auf einen Blick: Sessions im Studio in München, Online-Angebote von überall und Infos für Gäste aus Nürnberg und Österreich.";

export const Route = createFileRoute("/themen")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: `${SITE_URL}/themen` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/themen` }],
  }),
  component: ThemenPage,
});

const GROUPS: SeoGroup[] = ["studio", "online", "anreise"];

function ThemenPage() {
  return (
    <>
      <PageHeader
        eyebrow="Themen"
        title="Alles von Lady Vanilla Ice auf einen Blick"
        intro="Sessions finden in meinem Studio in München statt. Viele Angebote kannst du aber auch online nutzen, egal wo du wohnst."
      />
      <section className="py-16">
        <div className="container-luxe max-w-5xl space-y-16">
          {GROUPS.map((group) => (
            <div key={group}>
              <h2 className="font-display text-3xl md:text-4xl text-vanilla mb-2 text-center">{SEO_GROUP_LABELS[group].title}</h2>
              <p className="text-vanilla/60 text-center mb-8">{SEO_GROUP_LABELS[group].text}</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-champagne/15 border border-champagne/15">
                {seoLandingList
                  .filter((page) => page.group === group)
                  .map((page) => (
                    <a key={page.path} href={page.path} className="bg-background p-6 hover:bg-card transition-colors">
                      <div className="font-display text-xl text-vanilla mb-1">{page.shortName}</div>
                      <p className="text-sm text-vanilla/55 leading-relaxed">{page.description}</p>
                    </a>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
