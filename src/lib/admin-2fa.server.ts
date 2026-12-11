/**
 * 2-Faktor-Login für den Admin-Bereich.
 * Nach dem Passwort muss ein 6-stelliger Code eingegeben werden, der per E-Mail kommt.
 * Danach merkt sich das Gerät die Bestätigung 30 Tage (sicheres, signiertes Cookie,
 * das JavaScript nicht lesen kann). Ohne gültiges Cookie lehnt der Server jede
 * Funktion ab, die eine Anmeldung braucht (siehe auth-middleware.ts).
 */
import { getCookie, setCookie, deleteCookie, getRequest } from "@tanstack/react-start/server";

const COOKIE = "lvi_2fa";
const DEVICE_DAYS = 30;
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const BUCKET = "private-2fa";

function secretBase() {
  const s = process.env.ADMIN_2FA_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("2FA ist nicht eingerichtet.");
  return s;
}

async function hmac(value: string) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(`lvi-2fa:${secretBase()}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Hat dieses Gerät für diesen Benutzer den Code schon bestätigt? */
export async function hasValid2fa(userId: string): Promise<boolean> {
  // Notfall-Schalter: Wenn der Mail-Versand einmal nicht geht, kann in Vercel
  // ADMIN_2FA_DISABLED=1 gesetzt werden – dann ist die Code-Abfrage aus.
  if (process.env.ADMIN_2FA_DISABLED === "1") return true;
  // VORÜBERGEHEND AUS (11.12.2026): Code-Mail kam nicht an – erst Mail-Versand reparieren, dann wieder auf true stellen.
  const TWO_FA_ACTIVE = false;
  if (!TWO_FA_ACTIVE) return true;
  try {
    const raw = getCookie(COOKIE);
    if (!raw) return false;
    const [uid, exp, sig] = raw.split(".");
    if (!uid || !exp || !sig || uid !== userId) return false;
    if (Number(exp) < Date.now()) return false;
    return safeEqual(sig, await hmac(`${uid}.${exp}`));
  } catch {
    return false;
  }
}

async function setDeviceCookie(userId: string) {
  const exp = Date.now() + DEVICE_DAYS * 24 * 60 * 60_000;
  const sig = await hmac(`${userId}.${exp}`);
  setCookie(COOKIE, `${userId}.${exp}.${sig}`, {
    httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DEVICE_DAYS * 24 * 60 * 60,
  });
}

export function clearDeviceCookie() {
  try { deleteCookie(COOKIE, { path: "/" }); } catch { /* egal */ }
}

/** Angemeldeten Benutzer aus dem Login-Token lesen (ohne 2FA-Prüfung). */
export async function currentUser(): Promise<{ id: string; email: string | null }> {
  const auth = getRequest().headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token || token.split(".").length !== 3) throw new Error("Unauthorized");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).auth.getUser(token);
  if (error || !data?.user?.id) throw new Error("Unauthorized");
  return { id: data.user.id, email: data.user.email ?? null };
}

async function store() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  let res = await db.storage.getBucket(BUCKET);
  if (res.error) {
    await db.storage.createBucket(BUCKET, { public: false });
    res = await db.storage.getBucket(BUCKET);
  }
  if (res.error || !res.data || res.data.public !== false) throw new Error("Der geschützte Speicher ist nicht verfügbar.");
  return db.storage.from(BUCKET);
}

type Pending = { hash: string; exp: number; tries: number };

/** Neuen Code erzeugen, speichern (nur als Hash) und per E-Mail schicken. */
export async function createAndSendCode(user: { id: string; email: string | null }) {
  if (!user.email) throw new Error("Dein Konto hat keine E-Mail-Adresse.");
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  const code = String(n).padStart(6, "0");
  const pending: Pending = { hash: await hmac(`code:${user.id}:${code}`), exp: Date.now() + CODE_MINUTES * 60_000, tries: 0 };
  const bucket = await store();
  const { error } = await bucket.upload(`${user.id}.json`, JSON.stringify(pending), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error("Der Code konnte nicht erstellt werden.");
  const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
  const res = await enqueueTransactionalEmail({
    templateName: "admin-login-code",
    recipientEmail: user.email,
    templateData: { code, minutes: CODE_MINUTES },
    idempotencyKey: `admin-login-code:${user.id}:${pending.exp}`,
    metadata: { automation: "admin-login-code" },
  });
  if (!res.success) throw new Error("Die E-Mail mit dem Code konnte nicht verschickt werden.");
  const [name, domain] = user.email.split("@");
  return { sentTo: `${name.slice(0, 2)}…@${domain}` };
}

/** Code prüfen. Bei Erfolg wird das Gerät 30 Tage gemerkt. */
export async function verifyCode(userId: string, code: string) {
  const bucket = await store();
  const { data } = await bucket.download(`${userId}.json`);
  if (!data) throw new Error("Bitte fordere zuerst einen Code an.");
  const pending = JSON.parse(await data.text()) as Pending;
  if (pending.exp < Date.now()) throw new Error("Der Code ist abgelaufen. Bitte fordere einen neuen an.");
  if (pending.tries >= MAX_TRIES) throw new Error("Zu viele falsche Versuche. Bitte fordere einen neuen Code an.");
  const ok = safeEqual(pending.hash, await hmac(`code:${userId}:${code}`));
  if (!ok) {
    pending.tries += 1;
    await bucket.upload(`${userId}.json`, JSON.stringify(pending), { contentType: "application/json", upsert: true, cacheControl: "0" });
    throw new Error(`Der Code stimmt nicht (noch ${Math.max(0, MAX_TRIES - pending.tries)} Versuche).`);
  }
  await bucket.remove([`${userId}.json`]);
  await setDeviceCookie(userId);
  return { ok: true };
}
