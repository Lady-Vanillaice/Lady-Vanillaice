/**
 * Kontaktweg pro Kunde (Feld „Schreibt über“ im Admin). Liegt im privaten Speicher
 * "private-appointments" unter contact/<Kennung>.json (keine neuen Datenbank-Spalten).
 * Gemerkt wird er unter der Handynummer und der E-Mail (beide verschlüsselt): Von Hand
 * eingetragene Termine haben jedes Mal eine neue @intern.local-Kennung, die Nummer bleibt gleich.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, readStoredJson } from "./appointment-page.server";
import { whatsappNumber } from "./countdown-share";
import type { ContactWay } from "./customer-contact";

/** message = Buchungstext, falls die Nummer nur dort unter „Kontakt:“ steht. */
export type ContactKeys = { phone?: string | null; message?: string | null; email?: string | null };

async function pathsFor({ phone, message, email }: ContactKeys) {
  const keys = [whatsappNumber(phone, message), email?.trim().toLowerCase()].filter((k): k is string => Boolean(k));
  return Promise.all(keys.map(async (key) => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return `contact/${Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("")}.json`;
  }));
}

/** Ohne Einstellung WhatsApp. Wirft nie, damit keine Liste am Kontaktweg scheitert. */
export async function contactWay(db: SupabaseClient, customer: ContactKeys): Promise<ContactWay> {
  try {
    const paths = await pathsFor(customer);
    const bucket = paths.length ? await appointmentStore(db, false) : null;
    if (!bucket) return "whatsapp";
    const saved = await Promise.all(paths.map((path) => readStoredJson<{ way: ContactWay }>(bucket, path)));
    return saved.find((s) => s?.way === "sms" || s?.way === "whatsapp")?.way ?? "whatsapp";
  } catch (error) {
    console.error("Kontaktweg des Kunden nicht lesbar", error);
    return "whatsapp";
  }
}

export async function saveContactWay(db: SupabaseClient, customer: ContactKeys, way: ContactWay) {
  const paths = await pathsFor(customer);
  if (!paths.length) throw new Error("Bitte zuerst eine Handynummer oder E-Mail eintragen.");
  const bucket = await appointmentStore(db, true);
  const results = await Promise.all(paths.map((path) =>
    bucket!.upload(path, JSON.stringify({ way }), { contentType: "application/json", cacheControl: "0", upsert: true })));
  if (results.some((r) => r.error)) throw new Error("Der Kontaktweg konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
