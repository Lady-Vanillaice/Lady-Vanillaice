/**
 * Sprache pro Kunde (Feld „Sprache“ im Admin). Liegt im privaten Speicher
 * "private-appointments" unter language/<Kennung>.json (keine neuen Datenbank-Spalten).
 * Kennung = verschlüsselte E-Mail des Kunden, auch bei @intern.local-Kennungen.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, readStoredJson } from "./appointment-page.server";
import { notesSayEnglish, type CustomerLanguage } from "./customer-language";

async function pathFor(email: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  return `language/${Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("")}.json`;
}

/** Von Hand (oder über das englische Formular) gesetzte Sprache. */
async function savedLanguage(db: SupabaseClient, email: string): Promise<CustomerLanguage | null> {
  const bucket = await appointmentStore(db, false);
  const saved = bucket ? await readStoredJson<{ lang: CustomerLanguage }>(bucket, await pathFor(email)) : null;
  return saved?.lang === "en" || saved?.lang === "de" ? saved.lang : null;
}

/** null = nichts bekannt, also Deutsch. Wirft nie, damit keine Nachricht an der Sprache scheitert. */
export async function customerLanguage(db: SupabaseClient, email: string | null | undefined): Promise<CustomerLanguage | null> {
  const key = email?.trim();
  if (!key) return null;
  try {
    const saved = await savedLanguage(db, key);
    if (saved) return saved;
    const like = key.replace(/[%_\\]/g, "\\$&");
    const [bookings, notes] = await Promise.all([
      db.from("bookings").select("admin_note").ilike("guest_email", like).order("created_at", { ascending: false }).limit(5),
      db.from("customer_notes").select("admin_note").ilike("email", like).limit(3),
    ]);
    const all = [...(bookings.data ?? []), ...(notes.data ?? [])] as Array<{ admin_note: string | null }>;
    return notesSayEnglish(...all.map((row) => row.admin_note)) ? "en" : null;
  } catch (error) {
    console.error("Sprache des Kunden nicht lesbar", error);
    return null;
  }
}

export async function saveCustomerLanguage(db: SupabaseClient, email: string, lang: CustomerLanguage) {
  const bucket = await appointmentStore(db, true);
  const { error } = await bucket!.upload(await pathFor(email), JSON.stringify({ lang }), { contentType: "application/json", cacheControl: "0", upsert: true });
  if (error) throw new Error("Die Sprache konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}

/** Anfrage über die englische Homepage: Englisch merken, eine Einstellung aus dem Admin aber nie überschreiben. */
export async function rememberFormLanguage(db: SupabaseClient, email: string | null | undefined, lang: CustomerLanguage | undefined) {
  if (lang !== "en" || !email?.trim()) return;
  try {
    if (!(await savedLanguage(db, email))) await saveCustomerLanguage(db, email, "en");
  } catch (error) {
    console.error("Sprache aus dem Formular nicht gemerkt", error);
  }
}
