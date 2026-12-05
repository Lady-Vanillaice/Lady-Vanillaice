// Privater Speicher für versteckte Duo-Namen (Tag → Name). Eigener privater
// Bucket ohne öffentliche Links; nur Admin-geprüfte Server-Funktionen lesen
// oder schreiben hier.
const BUCKET = "private-calendar-notes";
const FILE = "hidden-duo-names.json";

const missing = (error: { statusCode?: string | number; code?: string; message?: string } | null) =>
  error && (String(error.statusCode) === "404" ||
    ["NoSuchBucket", "NoSuchKey"].includes(error.code ?? "") ||
    ["Bucket not found", "Object not found"].includes(error.message ?? ""));

async function bucket(create: boolean) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let result = await supabaseAdmin.storage.getBucket(BUCKET);
  if (missing(result.error)) {
    if (!create) return null;
    const created = await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
    if (created.error && !["409", "400"].includes(String((created.error as { statusCode?: string | number }).statusCode))) {
      throw new Error("Der private Speicher konnte nicht angelegt werden.");
    }
    result = await supabaseAdmin.storage.getBucket(BUCKET);
  }
  if (result.error || !result.data || result.data.public !== false) {
    throw new Error("Der geschützte private Speicher ist nicht verfügbar.");
  }
  return supabaseAdmin.storage.from(BUCKET);
}

export async function loadHiddenDuoNames(): Promise<Record<string, string>> {
  const store = await bucket(false);
  if (!store) return {};
  const { data, error } = await store.download(FILE);
  if (missing(error)) return {};
  if (error || !data) throw new Error("Versteckte Duo-Namen konnten nicht geladen werden.");
  try {
    const parsed = JSON.parse(await data.text());
    const out: Record<string, string> = {};
    if (parsed && typeof parsed === "object") {
      for (const [key, value] of Object.entries(parsed)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof value === "string" && value.trim()) out[key] = value.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** Setzt (oder löscht mit null) den versteckten Namen für einen Tag. */
export async function saveHiddenDuoName(dayKey: string, name: string | null) {
  const current = await loadHiddenDuoNames();
  const trimmed = name?.trim() || "";
  if (!trimmed && !(dayKey in current)) return;
  if (trimmed) current[dayKey] = trimmed;
  else delete current[dayKey];
  // Alte Tage aufräumen (älter als 60 Tage).
  const cutoff = new Date(Date.now() - 60 * 24 * 3600_000).toISOString().slice(0, 10);
  for (const key of Object.keys(current)) if (key < cutoff) delete current[key];
  const store = await bucket(true);
  if (!store) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await store.upload(FILE, JSON.stringify(current), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Der versteckte Duo-Name konnte nicht gespeichert werden.");
}
