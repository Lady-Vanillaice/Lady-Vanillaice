/**
 * Tägliche Datensicherung: alle wichtigen Tabellen + alle Text-/JSON-Dateien aus den
 * privaten Speichern landen als eine Datei im privaten Speicher "private-backups".
 * Es werden die letzten 30 Tage aufbewahrt. Die Admin-Seite /admin/sicherung zeigt
 * die Sicherungen und erlaubt den Download.
 */
const BUCKET = "private-backups";
const KEEP_DAYS = 30;

const TABLES = [
  "bookings", "availability_slots", "availability_slot_admin_meta", "cash_book_entries", "customer_notes",
  "site_content", "testimonials", "photoshoot_requests", "admin_access_requests", "user_roles",
  "newsletter_subscribers", "booking_session_closures", "admin_studios", "admin_push_subscriptions",
  "homepage_visitor_stats", "suppressed_emails",
];
// Diese Speicher werden nicht gesichert (nur technische Daten / die Sicherungen selbst).
const SKIP_BUCKETS = new Set([BUCKET, "private-ratelimit", "private-2fa"]);
const MAX_FILE_BYTES = 2 * 1024 * 1024;

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function backupBucket(create = false) {
  const d = await db();
  let res = await d.storage.getBucket(BUCKET);
  if (res.error) {
    if (!create) return null;
    await d.storage.createBucket(BUCKET, { public: false });
    res = await d.storage.getBucket(BUCKET);
  }
  if (res.error || !res.data || res.data.public !== false) throw new Error("Der Sicherungs-Speicher ist nicht verfügbar.");
  return d.storage.from(BUCKET);
}

async function dumpTable(d: any, table: string) {
  const rows: unknown[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await d.from(table).select("*").range(from, from + 999);
    if (error) return { error: error.message, rows };
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return { rows };
}

async function listAll(store: any, prefix = "", depth = 0): Promise<{ path: string; size: number }[]> {
  if (depth > 4) return [];
  const out: { path: string; size: number }[] = [];
  for (let offset = 0; offset < 20_000; offset += 1000) {
    const { data, error } = await store.list(prefix, { limit: 1000, offset });
    if (error || !data) break;
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (!item.id) out.push(...(await listAll(store, path, depth + 1))); // Ordner
      else out.push({ path, size: Number(item.metadata?.size ?? 0) });
    }
    if (data.length < 1000) break;
  }
  return out;
}

export async function createBackup(day = new Date().toISOString().slice(0, 10), force = false) {
  const store = await backupBucket(true);
  if (!store) throw new Error("Kein Sicherungs-Speicher.");
  const name = `${day}.json`;
  if (!force) {
    const existing = await store.list("", { search: name });
    if ((existing.data ?? []).some((f: any) => f.name === name)) return { name, skipped: true };
  }
  const d = await db();
  const tables: Record<string, unknown> = {};
  for (const t of TABLES) tables[t] = await dumpTable(d, t);

  const files: Record<string, Record<string, unknown>> = {};
  const otherFiles: Record<string, string[]> = {};
  const { data: buckets } = await d.storage.listBuckets();
  for (const b of buckets ?? []) {
    if (SKIP_BUCKETS.has(b.name)) continue;
    const bs = d.storage.from(b.name);
    const all = await listAll(bs);
    files[b.name] = {};
    otherFiles[b.name] = [];
    for (const f of all) {
      if (/\.(json|txt|md|csv)$/i.test(f.path) && f.size <= MAX_FILE_BYTES) {
        const { data } = await bs.download(f.path);
        if (data) files[b.name][f.path] = await data.text();
      } else {
        otherFiles[b.name].push(f.path); // Fotos usw.: nur der Name (bleiben im Speicher)
      }
    }
  }

  const payload = JSON.stringify({ createdAt: new Date().toISOString(), tables, files, otherFiles });
  const { error } = await store.upload(name, payload, { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error("Die Sicherung konnte nicht gespeichert werden.");

  // Alte Sicherungen aufräumen
  const cutoff = new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60_000).toISOString().slice(0, 10);
  const { data: list } = await store.list("", { limit: 1000 });
  const old = (list ?? []).filter((f: any) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name) && f.name.slice(0, 10) < cutoff).map((f: any) => f.name);
  if (old.length) await store.remove(old);
  return { name, skipped: false, bytes: payload.length };
}

export async function listBackups() {
  const store = await backupBucket();
  if (!store) return [];
  const { data } = await store.list("", { limit: 1000, sortBy: { column: "name", order: "desc" } });
  return (data ?? [])
    .filter((f: any) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name))
    .map((f: any) => ({ name: f.name as string, size: Number(f.metadata?.size ?? 0), createdAt: (f.updated_at ?? f.created_at ?? null) as string | null }));
}

export async function backupDownloadUrl(name: string) {
  if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(name)) throw new Error("Ungültige Sicherung.");
  const store = await backupBucket();
  if (!store) throw new Error("Keine Sicherungen vorhanden.");
  const { data, error } = await store.createSignedUrl(name, 300, { download: `sicherung-lady-vanillaice-${name}` });
  if (error || !data) throw new Error("Der Download-Link konnte nicht erstellt werden.");
  return data.signedUrl as string;
}
