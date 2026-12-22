// Web-Push an die Chefin (Admin als App auf dem Handy).
// Wiederverwendbar: jede Funktion, die die Chefin informieren soll (neue Buchung,
// Anfrage, Chat-Nachricht …), ruft einfach `sendAdminPush({...})` auf. Wirft nie.
//
// Schlüssel (VAPID): wenn auf dem Server VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY gesetzt
// sind, werden diese benutzt. Sonst werden – wie bei Herzblutmadls – beim ersten Mal
// eigene Schlüssel erzeugt und im privaten Speicher abgelegt. So funktioniert Push
// auf jedem Hosting ohne extra Einstellungen.
import webpush from "web-push";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type AdminPushMessage = {
  title: string;
  body: string;
  /** Seite, die beim Antippen geöffnet wird, z. B. "/admin/termine". */
  url?: string;
  /** Gleicher tag = ersetzt die alte Mitteilung. Leer lassen = jede Mitteilung bleibt einzeln. */
  tag?: string;
};

type VapidKeys = { publicKey: string; privateKey: string };

const BUCKET = "private-app-settings";
const FILE = "vapid-keys.json";
const TABLE = "admin_push_subscriptions";

const missing = (error: { statusCode?: string | number; code?: string; message?: string } | null) =>
  error && (String(error.statusCode) === "404" ||
    ["NoSuchBucket", "NoSuchKey"].includes(error.code ?? "") ||
    ["Bucket not found", "Object not found"].includes(error.message ?? ""));

async function privateBucket(create: boolean) {
  let result = await supabaseAdmin.storage.getBucket(BUCKET);
  if (missing(result.error as any)) {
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

let cachedKeys: VapidKeys | null = null;

/** Liefert die Push-Schlüssel. Erzeugt sie beim ersten Mal, falls keine gesetzt sind. */
export async function getVapidKeys(): Promise<VapidKeys> {
  if (cachedKeys) return cachedKeys;
  const envPublic = process.env.VAPID_PUBLIC_KEY;
  const envPrivate = process.env.VAPID_PRIVATE_KEY;
  if (envPublic && envPrivate) return (cachedKeys = { publicKey: envPublic, privateKey: envPrivate });

  const existing = await privateBucket(false);
  if (existing) {
    const { data, error } = await existing.download(FILE);
    if (!error && data) {
      try {
        const parsed = JSON.parse(await data.text());
        if (parsed?.publicKey && parsed?.privateKey) return (cachedKeys = { publicKey: parsed.publicKey, privateKey: parsed.privateKey });
      } catch {
        // kaputte Datei → unten neu erzeugen
      }
    } else if (error && !missing(error as any)) {
      throw new Error("Push-Schlüssel konnten nicht geladen werden.");
    }
  }

  const keys = webpush.generateVAPIDKeys();
  const store = await privateBucket(true);
  if (!store) throw new Error("Der private Speicher ist nicht verfügbar.");
  // upsert: false → falls gleichzeitig schon jemand Schlüssel angelegt hat, gewinnen dessen Schlüssel.
  const { error: uploadError } = await store.upload(FILE, JSON.stringify(keys), { contentType: "application/json", upsert: false, cacheControl: "0" });
  if (uploadError) {
    const { data } = await store.download(FILE);
    if (data) {
      const parsed = JSON.parse(await data.text());
      if (parsed?.publicKey && parsed?.privateKey) return (cachedKeys = parsed);
    }
    throw new Error("Push-Schlüssel konnten nicht gespeichert werden.");
  }
  return (cachedKeys = keys);
}

export async function countPushDevices(): Promise<number> {
  const { count } = await (supabaseAdmin as any).from(TABLE).select("endpoint", { count: "exact", head: true });
  return count ?? 0;
}

/** Push an alle Geräte der Chefin. Gibt zurück, wie viele Geräte erreicht wurden. Wirft nie. */
export async function sendAdminPush(message: AdminPushMessage): Promise<number> {
  try {
    const { data: subscriptions, error } = await (supabaseAdmin as any).from(TABLE).select("endpoint, p256dh, auth");
    if (error) throw error;
    if (!subscriptions?.length) return 0;

    const keys = await getVapidKeys();
    const options = {
      vapidDetails: {
        subject: process.env.VAPID_SUBJECT ?? "mailto:info@herzblutmadl.com",
        publicKey: keys.publicKey,
        privateKey: keys.privateKey,
      },
      // Wie bei Herzblutmadls: hohe Dringlichkeit, damit das Handy auch im
      // Ruhe-/Sparmodus sofort zustellt, und 24 Std. Zustellversuche.
      TTL: 86400,
      urgency: "high" as const,
    };
    const payload = JSON.stringify({
      title: message.title,
      body: message.body.slice(0, 300),
      url: message.url ?? "/admin",
      tag: message.tag ?? null,
    });

    let ok = 0;
    for (const row of subscriptions) {
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload, options);
        ok++;
      } catch (err: any) {
        const code = err?.statusCode;
        // 404/410 = Gerät abgemeldet. 403 = Anmeldung gehört zu alten Schlüsseln → muss neu eingeschaltet werden.
        if (code === 404 || code === 410 || code === 403) {
          await (supabaseAdmin as any).from(TABLE).delete().eq("endpoint", row.endpoint);
        } else {
          console.error("[push]", code, err?.body ?? err?.message);
        }
      }
    }
    return ok;
  } catch (err) {
    console.error("[push] Senden fehlgeschlagen", err);
    return 0;
  }
}

type NewBookingPush = {
  bookingId: string;
  guestName: string;
  requestedStart?: string | null;
  /** z. B. "Duo Session", "Custom Content". Standard: Buchungsanfrage */
  kind?: string;
  /** Gebuchtes Vorbereitungs-Paket, z. B. "Basis". */
  preparation?: string | null;
};

function formatWhen(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 80); // Freitext-Wunschtermin
  return date.toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
}

export async function sendNewBookingPush(data: NewBookingPush) {
  const when = formatWhen(data.requestedStart);
  return sendAdminPush({
    title: data.kind ? `Neue Anfrage: ${data.kind}` : "Neue Buchungsanfrage",
    body: `${data.guestName}${when ? ` · ${when}` : ""}${data.preparation ? ` · mit Vorbereitung ${data.preparation}` : ""}`,
    url: `/admin/buchung/${data.bookingId}`,
    tag: `booking-${data.bookingId}`,
  });
}
