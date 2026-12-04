/**
 * Spätere Vorbereitungs-Anfragen (Seite /vorbereitung): Gast hat seine Session
 * schon gebucht und möchte die Vorbereitung erst später dazubuchen.
 * Gespeichert im privaten Speicher (keine neuen Datenbank-Spalten).
 */
import type { PrepClient, PrepPaket } from "./preparation";

const FILE = "preparation-requests.json";

export type PrepRequest = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  sessionDate: string; // YYYY-MM-DD
  paket: PrepPaket;
  preis: number;
  message: string | null;
  status: "open" | "paid" | "declined";
  created_at: string;
  /** Tag der Zahlung = Start der Vorbereitung */
  paidAt: string | null;
};

async function bucket(db: any, create = false) {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  return privateLocationBucket(db, create);
}

export async function loadPrepRequests(db: any): Promise<PrepRequest[]> {
  const store = await bucket(db);
  if (!store) return [];
  const { data, error } = await store.download(FILE);
  if (error || !data) return [];
  try {
    const parsed = JSON.parse(await data.text());
    return Array.isArray(parsed) ? (parsed as PrepRequest[]) : [];
  } catch {
    return [];
  }
}

export async function savePrepRequests(db: any, entries: PrepRequest[]) {
  const store = await bucket(db, true);
  if (!store) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await store.upload(FILE, JSON.stringify(entries), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Anfrage konnte nicht gespeichert werden.");
}

/** Bezahlte Anfragen als laufende Vorbereitung (Start = Zahlungstag). */
export function paidRequestsAsClients(entries: PrepRequest[]): PrepClient[] {
  return entries
    .filter((r) => r.status === "paid" && r.paidAt)
    .map((r) => ({
      bookingId: `anfrage-${r.id}`,
      kunde: r.name,
      phone: r.phone,
      paket: r.paket,
      ab: r.paidAt!,
      sessionKey: r.sessionDate,
      preis: r.preis,
      source: "anfrage" as const,
    }));
}
