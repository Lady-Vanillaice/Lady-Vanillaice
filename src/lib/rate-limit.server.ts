/**
 * Schutz gegen Spam und Angriffe: begrenzt, wie oft dieselbe Internet-Adresse (IP)
 * ein öffentliches Formular / den Chat benutzen darf.
 * Die IP wird nur als nicht umkehrbarer Hash gespeichert (Datenschutz), im
 * privaten Speicher "private-ratelimit". Fällt der Speicher aus, läuft die Seite
 * normal weiter (lieber eine Anfrage zu viel als eine echte verlieren).
 */
import { getRequest } from "@tanstack/react-start/server";

const BUCKET = "private-ratelimit";

export class RateLimitError extends Error {}

function clientIp(): string {
  try {
    const h = getRequest().headers;
    const raw =
      h.get("x-vercel-forwarded-for") ||
      h.get("x-real-ip") ||
      h.get("cf-connecting-ip") ||
      h.get("x-forwarded-for") ||
      "";
    return raw.split(",")[0].trim() || "unknown";
  } catch {
    return "unknown";
  }
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function bucket(db: any) {
  let res = await db.storage.getBucket(BUCKET);
  if (res.error) {
    await db.storage.createBucket(BUCKET, { public: false });
    res = await db.storage.getBucket(BUCKET);
  }
  if (res.error || !res.data || res.data.public !== false) return null;
  return db.storage.from(BUCKET);
}

/**
 * Wirft einen Fehler, wenn diese IP in `windowMinutes` schon `max` Mal `scope` benutzt hat.
 * Beispiel: await enforceRateLimit("booking", 5, 60)
 */
export async function enforceRateLimit(scope: string, max: number, windowMinutes: number, lang: "de" | "en" = "de") {
  const ip = clientIp();
  if (ip === "unknown") return;
  let store: any = null;
  let path = "";
  let hits: number[] = [];
  const now = Date.now();
  const windowMs = windowMinutes * 60_000;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    store = await bucket(supabaseAdmin as any);
    if (!store) return;
    const salt = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(-16) ?? "lvi";
    path = `${scope}/${(await sha256(`${salt}:${ip}`)).slice(0, 40)}.json`;
    const { data } = await store.download(path);
    if (data) {
      const parsed = JSON.parse(await data.text());
      if (Array.isArray(parsed)) hits = parsed.filter((t) => typeof t === "number" && now - t < windowMs);
    }
  } catch {
    return; // Speicher nicht erreichbar → nicht blockieren
  }
  if (hits.length >= max) {
    throw new RateLimitError(
      lang === "en"
        ? "Too many requests from your connection. Please try again later."
        : "Zu viele Anfragen von deiner Verbindung. Bitte versuch es später noch einmal.",
    );
  }
  hits.push(now);
  try {
    await store.upload(path, JSON.stringify(hits.slice(-200)), { contentType: "application/json", upsert: true, cacheControl: "0" });
  } catch {
    /* egal */
  }
}
