import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const visitorSchema = z.object({
  visitor_id: z.string().uuid(),
  referrer: z.string().max(500).optional(),
  utm_source: z.string().max(100).optional(),
});

// Herkunft eines Besuchs als kurzer, lesbarer Name (z. B. "Google", "studio60.de").
function visitSource(referrer?: string, utmSource?: string) {
  const utm = (utmSource ?? "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 60);
  if (utm) return utm;
  if (!referrer) return "direkt";
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, ""); } catch { return "direkt"; }
  if (!host) return "direkt";
  if (host.endsWith("lady-vanillaice.com") || host.endsWith(".vercel.app") || host === "localhost") return "intern";
  if (/(^|\.)google\./.test(host)) return "google";
  if (host.includes("instagram")) return "instagram";
  if (host.includes("facebook") || host === "fb.com" || host === "l.facebook.com") return "facebook";
  if (host === "t.co" || host.includes("twitter") || host === "x.com") return "x";
  if (host.includes("bing.")) return "bing";
  if (host.includes("duckduckgo")) return "duckduckgo";
  if (host.includes("telegram") || host === "t.me") return "telegram";
  if (host.includes("whatsapp")) return "whatsapp";
  return host.slice(0, 80);
}

const SOURCE_LABELS: Record<string, string> = {
  direkt: "Direkt",
  google: "Google",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  tiktok: "TikTok",
  youtube: "YouTube",
  studio60: "Studio60 München",
  "royal-empire": "Royal Empire",
  dominaforum: "Dominaforum",
  "ruby-june": "Ruby June",
};

// Verschiedene Schreibweisen derselben Quelle (Kürzel, Link-Adressen) zusammenfassen.
const SOURCE_ALIASES: Record<string, string> = {
  ig: "instagram",
  "instagram.com": "instagram",
  fb: "facebook",
  "facebook.com": "facebook",
  twitter: "x",
  "l.wl.co": "whatsapp", // Link-Weiterleitung von WhatsApp
  "wl.co": "whatsapp",
  "wa.me": "whatsapp",
  "tiktok.com": "tiktok",
  "youtube.com": "youtube",
  "m.youtube.com": "youtube",
  "youtu.be": "youtube",
  "studio60-muenchen.de": "studio60",
  "studio60.de": "studio60",
  "royal-empire.de": "royal-empire",
  "dominaforum.net": "dominaforum",
  "ruby-june.de": "ruby-june",
};

function canonicalSource(source: string) {
  const key = source.trim().toLowerCase().replace(/^www\./, "");
  return SOURCE_ALIASES[key] ?? key;
}

// Unbekannte Webseiten behalten ihre Adresse, nur mit großem Anfangsbuchstaben.
function sourceLabel(key: string) {
  return SOURCE_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

function berlinDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return date.toISOString().slice(0, 10);
}

function shiftMonthKey(monthKey: string, months: number) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, 15, 12));
  return date.toISOString().slice(0, 7);
}

function visitSlug(dateKey: string, visitorId: string) {
  return `hv-${dateKey}-${visitorId}`;
}

export const recordHomepageVisit = createServerFn({ method: "POST" })
  .inputValidator((data) => visitorSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const visitDate = berlinDateKey();

    // Nutzt die bereits vorhandene site_content-Tabelle.
    // Pro Browser und Kalendertag existiert maximal eine Zeile.
    const { error } = await supabaseAdmin
      .from("site_content")
      .upsert(
        {
          slug: visitSlug(visitDate, data.visitor_id),
          body: `homepage-visit|${visitSource(data.referrer, data.utm_source)}`,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug", ignoreDuplicates: true },
      );

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getHomepageVisitStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();

    if (roleError) throw new Error(roleError.message);
    if (!role) throw new Error("Forbidden");

    const today = berlinDateKey();
    const currentMonth = today.slice(0, 7);
    const firstMonth = shiftMonthKey(currentMonth, -5);
    const firstDate = `${firstMonth}-01`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Supabase liefert pro Abfrage höchstens 1000 Zeilen. Deshalb seitenweise
    // laden und nur den benötigten Zeitraum abfragen – sonst fehlen neue Besuche.
    const data: { slug: string; body: string | null }[] = [];
    const PAGE_SIZE = 1000;
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data: page, error } = await supabaseAdmin
        .from("site_content")
        .select("slug, body")
        .gte("slug", `hv-${firstDate}`)
        .lte("slug", `hv-${today}-zzzz`)
        .order("slug", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      data.push(...(page ?? []));
      if (!page || page.length < PAGE_SIZE) break;
    }

    const rows = data
      .map((row) => {
        const match = row.slug.match(/^hv-(\d{4}-\d{2}-\d{2})-([0-9a-f-]{36})$/i);
        const source = (row.body ?? "").startsWith("homepage-visit|") ? (row.body ?? "").slice("homepage-visit|".length) : "";
        return match ? { date: match[1], visitorId: match[2], source } : null;
      })
      .filter((row): row is { date: string; visitorId: string; source: string } => Boolean(row))
      .filter((row) => row.date >= firstDate && row.date <= today);

    const daily = Array.from({ length: 30 }, (_, index) => {
      const date = shiftDateKey(today, index - 29);
      return {
        date,
        visitors: new Set(rows.filter((row) => row.date === date).map((row) => row.visitorId)).size,
      };
    });

    const monthly = Array.from({ length: 6 }, (_, index) => {
      const month = shiftMonthKey(currentMonth, index - 5);
      return {
        month,
        visitors: new Set(
          rows.filter((row) => row.date.startsWith(month)).map((row) => row.visitorId),
        ).size,
      };
    });

    // Herkunft: dieser Monat und letzte 6 Monate (nur Besuche, seit die Herkunft gespeichert wird).
    const countSources = (list: typeof rows) => {
      const counts = new Map<string, number>();
      for (const row of list) {
        if (!row.source) continue;
        const key = canonicalSource(row.source);
        // Wechsel innerhalb der eigenen Homepage ist keine Herkunft.
        if (key === "intern") continue;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts.entries()]
        .map(([key, visitors]) => ({ key, label: sourceLabel(key), visitors }))
        .sort((a, b) => b.visitors - a.visitors);
    };
    const sourcesThisMonth = countSources(rows.filter((row) => row.date.startsWith(currentMonth)));
    const sourcesSixMonths = countSources(rows);

    return {
      sourcesThisMonth,
      sourcesSixMonths,
      today: daily[daily.length - 1]?.visitors ?? 0,
      thisMonth: monthly[monthly.length - 1]?.visitors ?? 0,
      daily,
      monthly,
    };
  });
