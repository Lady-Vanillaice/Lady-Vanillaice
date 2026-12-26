/**
 * Anfragen für Keyholding und Langzeiterziehung.
 * Gespeichert im privaten Speicher (keine neuen Datenbank-Spalten).
 */
import type { ProgramKind } from "./program-requests";

const FILE = "program-requests.json";

export type ProgramRequestStatus = "open" | "answered" | "paid" | "declined";

export type ProgramRequest = {
  id: string;
  kind: ProgramKind;
  name: string;
  email: string | null;
  whatsapp: string | null;
  /** Gewünschtes Paket bzw. Laufzeit, null = noch unentschieden */
  paket: string | null;
  message: string;
  status: ProgramRequestStatus;
  created_at: string;
  answeredAt: string | null;
  paidAt: string | null;
  paidAmount: number | null;
};

async function bucket(db: any, create = false) {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  return privateLocationBucket(db, create);
}

export async function loadProgramRequests(db: any): Promise<ProgramRequest[]> {
  const store = await bucket(db);
  if (!store) return [];
  const { data, error } = await store.download(FILE);
  if (error || !data) {
    // Nur wenn es die Datei wirklich noch nicht gibt, mit leerer Liste starten.
    // Bei einer Störung abbrechen, sonst würde das nächste Speichern alte Anfragen löschen.
    const { data: files, error: listError } = await store.list("", { search: FILE });
    if (listError || files?.some((f: { name: string }) => f.name === FILE)) {
      throw new Error("Die Anfragen konnten nicht geladen werden. Bitte versuch es gleich noch einmal.");
    }
    return [];
  }
  const parsed = JSON.parse(await data.text());
  if (!Array.isArray(parsed)) throw new Error("Die Anfragen konnten nicht gelesen werden.");
  return parsed as ProgramRequest[];
}

export async function saveProgramRequests(db: any, entries: ProgramRequest[]) {
  const store = await bucket(db, true);
  if (!store) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await store.upload(FILE, JSON.stringify(entries), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Anfrage konnte nicht gespeichert werden.");
}
