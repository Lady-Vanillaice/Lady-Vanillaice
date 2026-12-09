/**
 * Anfragen für getragene Wäsche (Seite /getragene-waesche).
 * Gespeichert im privaten Speicher (keine neuen Datenbank-Spalten).
 */
const FILE = "worn-items-requests.json";

export type WornItemsStatus = "open" | "offered" | "paid" | "declined";

export type WornItemsRequest = {
  id: string;
  name: string;
  email: string | null;
  whatsapp: string | null;
  items: string[];
  color?: string | null;
  material?: string | null;
  wishes: string;
  status: WornItemsStatus;
  created_at: string;
  /** Mein Preisvorschlag (immer volle 5 €) */
  offerPrice: number | null;
  /** Was machbar ist und was nicht */
  offerText: string | null;
  offeredAt: string | null;
  offeredVia: "whatsapp" | "email" | null;
  paidAt: string | null;
  paidAmount: number | null;
};

async function bucket(db: any, create = false) {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  return privateLocationBucket(db, create);
}

export async function loadWornItemsRequests(db: any): Promise<WornItemsRequest[]> {
  const store = await bucket(db);
  if (!store) return [];
  const { data, error } = await store.download(FILE);
  if (error || !data) return [];
  try {
    const parsed = JSON.parse(await data.text());
    return Array.isArray(parsed) ? (parsed as WornItemsRequest[]) : [];
  } catch {
    return [];
  }
}

export async function saveWornItemsRequests(db: any, entries: WornItemsRequest[]) {
  const store = await bucket(db, true);
  if (!store) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await store.upload(FILE, JSON.stringify(entries), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Anfrage konnte nicht gespeichert werden.");
}
