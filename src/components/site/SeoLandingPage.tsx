import { Link } from "@tanstack/react-router";
import { PageHeader } from "./PageHeader";
import type { SeoLandingPage as SeoLandingPageData } from "@/lib/seo-landing-pages";

export function SeoLandingPage({ page }: { page: SeoLandingPageData }) {
  return (
    <>
      <PageHeader eyebrow={page.eyebrow} title={page.h1} intro={page.intro} />

      <nav aria-label="Brotkrumen" className="container-luxe max-w-3xl pt-8 text-xs text-vanilla/45">
        <Link to="/" className="hover:text-champagne transition">Startseite</Link>
        <span className="mx-2">/</span>
        <span className="text-vanilla/70">{page.shortName}</span>
      </nav>

      <section className="py-16">
        <div className="container-luxe max-w-3xl space-y-14">
          {page.sections.map((section) => (
            <article key={section.h2}>
              <h2 className="font-display text-3xl md:text-4xl text-vanilla mb-5">{section.h2}</h2>
              {section.paragraphs.map((p) => (
                <p key={p} className="text-vanilla/70 leading-relaxed mb-4">{p}</p>
              ))}
              {section.bullets && (
                <ul className="mt-2 space-y-2">
                  {section.bullets.map((b) => (
                    <li key={b} className="flex gap-3 text-vanilla/80">
                      <span className="text-champagne">✦</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a href="/kalender" className="btn-gold min-w-[10rem] text-center">Freie Termine</a>
            <a href="/buchung" className="btn-outline-gold min-w-[10rem] text-center">Termin anfragen</a>
          </div>
        </div>
      </section>

      <section className="py-16 border-t border-champagne/10">
        <div className="container-luxe max-w-3xl">
          <div className="eyebrow mb-4 text-center">Häufige Fragen</div>
          <h2 className="font-display text-3xl md:text-4xl text-vanilla mb-8 text-center">Kurz beantwortet</h2>
          <div className="space-y-px bg-champagne/15 border border-champagne/15">
            {page.faq.map((item) => (
              <div key={item.q} className="bg-background p-6">
                <h3 className="font-display text-xl text-vanilla mb-2">{item.q}</h3>
                <p className="text-vanilla/65 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 border-t border-champagne/10">
        <div className="container-luxe max-w-4xl">
          <div className="eyebrow mb-4 text-center">Weiterlesen</div>
          <h2 className="font-display text-3xl md:text-4xl text-vanilla mb-8 text-center">Passend dazu</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-champagne/15 border border-champagne/15">
            {page.related.map((link) => (
              <a key={link.to} href={link.to} className="bg-background p-6 hover:bg-card transition-colors">
                <div className="font-display text-xl text-vanilla mb-1">{link.label}</div>
                <p className="text-sm text-vanilla/55 leading-relaxed">{link.text}</p>
              </a>
            ))}
          </div>
          <div className="mt-8 text-center">
            <a href="/themen" className="btn-outline-gold">Alle Themen ansehen</a>
          </div>
        </div>
      </section>
    </>
  );
}
