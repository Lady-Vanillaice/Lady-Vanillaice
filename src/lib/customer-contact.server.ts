/**
 * Kontaktweg pro Kunde (Feld „Schreibt über“ im Admin). Liegt im privaten Speicher
 * "private-appointments" unter contact/<Kennung>.json (keine neuen Datenbank-Spalten).
 * Gespeichert wird nur, was sie selbst gewählt hat. Alles andere wird bei jedem Lesen aus den Angaben erkannt.
 * Gemerkt wird er unter der Handynummer und der E-Mail (beide verschlüsselt): Von Hand
 * eingetragene Termine haben jedes Mal eine neue @intern.local-Kennung, die Nummer bleibt gleich.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, readStoredJson } from "./appointment-page.server";
import { realEmail, whatsappNumber } from "./countdown-share";
import { CONTACT_WAYS, guessContactWay, type ContactWay } from "./customer-contact";

/** message = Buchungstext, falls die Nummer nur dort unter „Kontakt:“ steht. */
export type ContactKeys = { phone?: string | null; message?: string | null; email?: string | null };

async function pathsFor({ phone, message, email }: ContactKeys) {
  const keys = [whatsappNumber(phone, message), email?.trim().toLowerCase()].filter((k): k is string => Boolean(k));
  return Promise.all(keys.map(async (key) => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return `contact/${Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("")}.json`;
  }));
}

/** auto = nicht von Hand gewählt, sondern aus den Angaben erkannt. email = Adresse für den E-Mail-Knopf. */
export type CustomerContact = { way: ContactWay; auto: boolean; email: string | null };

/** Wirft nie, damit keine Liste am Kontaktweg scheitert. */
export async function customerContact(db: SupabaseClient, customer: ContactKeys): Promise<CustomerContact> {
  const email = realEmail(customer.email);
  try {
    const paths = await pathsFor(customer);
    const bucket = paths.length ? await appointmentStore(db, false) : null;
    if (bucket) {
      const files = await Promise.all(paths.map((path) => readStoredJson<{ way: ContactWay; email?: string | null }>(bucket, path)));
      const saved = files.find((f) => f && CONTACT_WAYS.includes(f.way));
      if (saved) return { way: saved.way, auto: false, email: email ?? realEmail(saved.email) };
    }
    let message = customer.message;
    if (message == null && customer.email?.trim()) {
      const like = customer.email.trim().replace(/[%_\\]/g, "\\$&");
      const { data } = await db.from("bookings").select("message").ilike("guest_email", like).order("created_at", { ascending: false }).limit(1);
      message = data?.[0]?.message;
    }
    return { way: guessContactWay({ ...customer, message }), auto: true, email };
  } catch (error) {
    console.error("Kontaktweg des Kunden nicht lesbar", error);
    return { way: guessContactWay(customer), auto: true, email };
  }
}

export async function saveContactWay(db: SupabaseClient, customer: ContactKeys, way: ContactWay) {
  const paths = await pathsFor(customer);
  if (!paths.length) throw new Error("Bitte zuerst eine Handynummer oder E-Mail eintragen.");
  const bucket = await appointmentStore(db, true);
  const body = JSON.stringify({ way, email: realEmail(customer.email) });
  const results = await Promise.all(paths.map((path) =>
    bucket!.upload(path, body, { contentType: "application/json", cacheControl: "0", upsert: true })));
  if (results.some((r) => r.error)) throw new Error("Der Kontaktweg konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
