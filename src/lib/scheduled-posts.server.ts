import type { JournalPost } from "./journal-posts";

/**
 * Vorgeplante Blogbeiträge. Sie liegen in der Datenbank (site_content, Zeile
 * "blog-geplant"), nicht im Code, weil das Repo öffentlich ist. Eine eigene
 * Leseregel sperrt die Zeile für Besucher, nur der Server kann sie lesen.
 */
export const SCHEDULED_POSTS_SLUG = "blog-geplant";

/** publishAt: Zeitpunkt mit Zeitzone, z. B. "2026-12-29T10:00:00+01:00" */
type ScheduledPost = JournalPost & { publishAt: string };

/** Nur Beiträge, deren Zeitpunkt schon erreicht ist. Bei Fehlern bleibt der übrige Blog erreichbar. */
export async function loadPublishedScheduledPosts(now = Date.now()): Promise<JournalPost[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("site_content")
      .select("body")
      .eq("slug", SCHEDULED_POSTS_SLUG)
      .maybeSingle();
    if (error) throw error;
    if (!data?.body) return [];
    const posts = JSON.parse(data.body) as ScheduledPost[];
    return posts
      .filter((post) => Date.parse(post.publishAt) <= now)
      .map(({ publishAt: _publishAt, ...post }) => post);
  } catch (cause) {
    console.error("Geplante Blogbeiträge konnten nicht geladen werden", cause);
    return [];
  }
}
