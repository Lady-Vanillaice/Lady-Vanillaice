import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { PageHeader } from "../components/site/PageHeader";
import { filterPosts, getSortedPosts, journalTopics, type JournalTopic } from "../lib/journal-posts";
import { useTr, useLang } from "@/i18n";
import { getPublishedScheduledPosts } from "@/lib/scheduled-posts.functions";

export const Route = createFileRoute("/journal/")({
  // Thema und Suchwort stehen in der Adresse, damit sie nach "Zurück" noch da sind.
  validateSearch: (search: Record<string, unknown>): { thema?: JournalTopic; suche?: string } => {
    const thema = journalTopics.find((topic) => topic.id === search.thema)?.id;
    const suche = ["string", "number"].includes(typeof search.suche) ? String(search.suche).slice(0, 80) : "";
    // Immer beide setzen, sonst bleiben ungültige Werte aus der Adresse stehen.
    return { thema, suche: suche.trim() ? suche : undefined };
  },
  staleTime: 60_000,
  loader: async () => ({ scheduled: await getPublishedScheduledPosts() }),
  head: () => ({
    meta: [
      { title: "Blog – Domina-Ratgeber & Session-Reports | Lady Vanilla Ice" },
      {
        name: "description",
        content:
          "Ratgeber, Perspektiven und anonymisierte Session-Reports rund um BDSM, Domina-Sessions und Fetisch — aus erster Hand.",
      },
      { property: "og:title", content: "Blog — Lady Vanilla Ice" },
      {
        property: "og:description",
        content:
          "Ratgeber und Session-Reports: Wie eine Domina-Session wirklich abläuft, was BDSM von Escort unterscheidet, und mehr.",
      },
      { property: "og:url", content: "https://lady-vanillaice.com/journal" },
    ],
    links: [{ rel: "canonical", href: "https://lady-vanillaice.com/journal" }],
  }),
  component: JournalIndex,
});

function useFormatDate() {
  const { lang } = useLang();
  return (iso: string) =>
    new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "de-DE", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
}

function JournalIndex() {
  const { scheduled } = Route.useLoaderData();
  const { thema, suche } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(suche ?? "");
  const allPosts = getSortedPosts(scheduled);
  const posts = filterPosts(allPosts, query, thema);
  const filtered = Boolean(thema || query.trim());

  // Suchwort erst in die Adresse schreiben, wenn kurz nicht mehr getippt wird.
  useEffect(() => {
    const next = query.trim() || undefined;
    if (next === suche) return;
    const timer = window.setTimeout(() => {
      void navigate({ search: (prev) => ({ ...prev, suche: next }), replace: true, resetScroll: false });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query, suche, navigate]);

  function chooseTopic(topic?: JournalTopic) {
    void navigate({
      search: { thema: topic, suche: query.trim() || undefined },
      replace: true,
      resetScroll: false,
    });
  }

  function resetFilter() {
    setQuery("");
    void navigate({ search: {}, replace: true, resetScroll: false });
  }

  const tr = useTr();
  const formatDate = useFormatDate();
  const { lang } = useLang();
  return (
    <>
      <PageHeader
        eyebrow="Blog"
        title={
          <>
            {tr("Gedanken, Ratgeber & ", "Thoughts, guides & ")}
            <span className="gold-text">{tr("Session-Reports", "session reports")}</span>
          </>
        }
        intro={tr(
          "Ehrliche Einblicke in Ablauf, Haltung und Handwerk einer Domina — für Neugierige, First-Timer und Kenner.",
          "Honest insights into process, attitude and craft of a domina — for the curious, first-timers and connoisseurs."
        )}
      />
      <section className="py-20">
        <div className="container-luxe max-w-4xl">
          {lang === "en" && (
            <p className="mb-8 text-xs text-vanilla/50 border border-champagne/20 bg-champagne/[0.03] p-4 leading-relaxed">
              The blog posts are only available in German.
            </p>
          )}
          <div className="mb-10">
            <div className="relative">
              <Search size={18} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-champagne/70" />
              <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                maxLength={80}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={tr("Blog durchsuchen", "Search the blog")}
                placeholder={tr("Wonach suchst du?", "What are you looking for?")}
                className="w-full rounded-lg border border-champagne/25 bg-anthracite/40 py-4 pl-12 pr-12 text-base text-vanilla placeholder:text-vanilla/40 focus:border-champagne focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={tr("Suche leeren", "Clear search")}
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-3 text-vanilla/60 hover:text-champagne"
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={tr("Themen", "Topics")}>
              {[{ id: undefined, de: "Alle", en: "All" }, ...journalTopics].map((topic) => (
                <button
                  key={topic.id ?? "alle"}
                  type="button"
                  aria-pressed={thema === topic.id}
                  onClick={() => chooseTopic(topic.id)}
                  className={`rounded-full border px-4 py-2.5 text-sm transition-colors ${
                    thema === topic.id
                      ? "border-champagne bg-champagne text-anthracite"
                      : "border-champagne/25 text-vanilla/75 hover:border-champagne/60 hover:text-champagne"
                  }`}
                >
                  {tr(topic.de, topic.en)}
                </button>
              ))}
            </div>
            <p role="status" className="mt-4 text-sm text-vanilla/50">
              {filtered &&
                posts.length > 0 &&
                (posts.length === 1
                  ? tr("1 Beitrag gefunden", "1 post found")
                  : tr(`${posts.length} Beiträge gefunden`, `${posts.length} posts found`))}
            </p>
          </div>
          {posts.length === 0 && (
            <div className="border border-champagne/15 bg-anthracite/40 rounded-lg p-8 text-center">
              <p className="text-vanilla/70">
                {tr("Dazu gibt es noch keinen Beitrag.", "There is no post on this yet.")}
              </p>
              <button type="button" onClick={resetFilter} className="btn-outline-gold mt-6">
                {tr("Alle Beiträge zeigen", "Show all posts")}
              </button>
            </div>
          )}
          <div className="grid gap-8">
            {posts.map((post) => (
              <article
                key={post.slug}
                className="group border border-champagne/15 bg-anthracite/40 rounded-lg p-8 hover:border-champagne/40 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-3 text-[0.65rem] uppercase tracking-[0.24em] text-champagne/70">
                  <span>{post.category}</span>
                  <span className="text-vanilla/30">•</span>
                  <time dateTime={post.date} className="text-vanilla/50">
                    {formatDate(post.date)}
                  </time>
                  <span className="text-vanilla/30">•</span>
                  <span className="text-vanilla/50">{post.readingMinutes} {tr("min Lesezeit", "min read")}</span>
                </div>
                <h2 className="mt-4 font-display text-2xl md:text-3xl text-vanilla leading-tight">
                  <Link
                    to="/journal/$slug"
                    params={{ slug: post.slug }}
                    className="hover:text-champagne transition-colors"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-4 text-vanilla/65 leading-relaxed">{post.excerpt}</p>
                <div className="mt-6">
                  <Link
                    to="/journal/$slug"
                    params={{ slug: post.slug }}
                    className="text-[0.7rem] uppercase tracking-[0.24em] text-champagne hover:text-vanilla transition-colors"
                  >
                    {tr("Weiterlesen →", "Read more →")}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
