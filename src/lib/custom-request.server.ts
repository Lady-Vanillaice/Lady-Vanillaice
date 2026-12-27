/** Zahlungsweg der Kolleginnen für Duo-Customs. Liegt im privaten Speicher, weil das Repo öffentlich ist. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentStore, readStoredJson } from "./appointment-page.server";

const PATH = "custom/partner-payments.json";

export async function readPartnerPayments(db: SupabaseClient): Promise<Record<string, string>> {
  const bucket = await appointmentStore(db, false);
  return (bucket && (await readStoredJson<Record<string, string>>(bucket, PATH))) || {};
}

export async function savePartnerPayment(db: SupabaseClient, partner: string, payment: string) {
  const all = await readPartnerPayments(db);
  if (payment) all[partner] = payment;
  else delete all[partner];
  const bucket = await appointmentStore(db, true);
  const { error } = await bucket!.upload(PATH, JSON.stringify(all), { contentType: "application/json", cacheControl: "0", upsert: true });
  if (error) throw new Error("Das konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
}
