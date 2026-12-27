import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://lady-vanillaice.com";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const entries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/ueber-mich", changefreq: "monthly", priority: "0.9" },
  { path: "/leistungen", changefreq: "monthly", priority: "0.9" },
  { path: "/preise", changefreq: "monthly", priority: "0.9" },
  { path: "/kalender", changefreq: "daily", priority: "0.9" },
  { path: "/online", changefreq: "monthly", priority: "0.7" },
  { path: "/cam", changefreq: "monthly", priority: "0.6" },
  { path: "/langzeiterziehung", changefreq: "monthly", priority: "0.6" },
  { path: "/keyholding", changefreq: "monthly", priority: "0.6" },
  { path: "/vorbereitung", changefreq: "monthly", priority: "0.6" },
  { path: "/duo-sessions", changefreq: "monthly", priority: "0.7" },
  { path: "/content-dreh", changefreq: "monthly", priority: "0.5" },
  { path: "/custom", changefreq: "monthly", priority: "0.6" },
  { path: "/fotoshooting", changefreq: "monthly", priority: "0.5" },
  { path: "/getragene-waesche", changefreq: "monthly", priority: "0.5" },
  { path: "/erfahrungsberichte", changefreq: "weekly", priority: "0.7" },
  { path: "/journal", changefreq: "weekly", priority: "0.8" },
  { path: "/journal/warum-die-anzahlung-so-wichtig-ist", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/domina-wuensche-ansprechen", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/vorbereitung-auf-deine-session", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/strapon-prostata-anfaenger", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/erstes-mal-domina-ablauf", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/unterschied-domina-vs-escort", changefreq: "monthly", priority: "0.7" },
  { path: "/journal/bdsm-lexikon-wichtige-begriffe", changefreq: "monthly", priority: "0.7" },
  
  
  { path: "/domina-muenchen", changefreq: "monthly", priority: "0.9" },
  { path: "/bdsm-muenchen", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-fuer-anfaenger", changefreq: "monthly", priority: "0.8" },
  { path: "/fetisch-domina-muenchen", changefreq: "monthly", priority: "0.8" },
  { path: "/femdom-erziehung", changefreq: "monthly", priority: "0.8" },
  { path: "/online-domina", changefreq: "monthly", priority: "0.8" },
  { path: "/themen", changefreq: "monthly", priority: "0.8" },
  { path: "/cam-domina", changefreq: "monthly", priority: "0.8" },
  { path: "/online-erziehung", changefreq: "monthly", priority: "0.8" },
  { path: "/custom-clips", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-clips", changefreq: "monthly", priority: "0.8" },
  { path: "/getragene-nylons", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-studio-muenchen", changefreq: "monthly", priority: "0.8" },
  { path: "/bizarrlady-muenchen", changefreq: "monthly", priority: "0.8" },
  { path: "/duo-domina-muenchen", changefreq: "monthly", priority: "0.8" },
  { path: "/feminisierung-domina", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-nuernberg", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-oesterreich", changefreq: "monthly", priority: "0.8" },
  { path: "/domina-augsburg", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-ingolstadt", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-regensburg", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-landshut", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-rosenheim", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-freising-erding", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-garmisch-oberland", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-allgaeu", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-ulm", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-stuttgart", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-wuerzburg", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-passau", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-salzburg", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-innsbruck", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-wien", changefreq: "monthly", priority: "0.7" },
  { path: "/domina-schweiz", changefreq: "monthly", priority: "0.7" },
  { path: "/kurzfristige-domina-termine", changefreq: "monthly", priority: "0.7" },
  { path: "/keuschhaltung-domina", changefreq: "monthly", priority: "0.7" },
  { path: "/buchung", changefreq: "monthly", priority: "0.9" },
  { path: "/kontakt", changefreq: "monthly", priority: "0.7" },
  { path: "/faq", changefreq: "monthly", priority: "0.7" },
  { path: "/agb", changefreq: "yearly", priority: "0.3" },
  { path: "/datenschutz", changefreq: "yearly", priority: "0.3" },
  { path: "/impressum", changefreq: "yearly", priority: "0.3" },
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { loadPublishedScheduledPosts } = await import("@/lib/scheduled-posts.server");
        const scheduled: SitemapEntry[] = (await loadPublishedScheduledPosts()).map((post) => ({
          path: `/journal/${post.slug}`,
          changefreq: "monthly",
          priority: "0.7",
        }));
        const urls = [...entries, ...scheduled].map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ].filter(Boolean).join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
