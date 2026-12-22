import { addDaysToKey, berlinDayKey } from "./berlin-day";
import { wishList } from "./special-wishes";

/** Haken und eigene Zusätze zu einem Termin (privat gespeichert). */
export type PackingState = {
  packed: string[];
  hidden: string[];
  extra: string[];
};
export const emptyPackingState = (): PackingState => ({ packed: [], hidden: [], extra: [] });

export type PackingItem = { text: string; source: "kunde" | "buchung" | "eigen" };
export type PackingEntry = {
  bookingId: string;
  name: string;
  start: string;
  depositOpen: boolean;
  /** Aus dem Kundenprofil und der Buchung, ohne eigene Zusätze. */
  wishes: PackingItem[];
  state: PackingState;
};
export type PackingList = { entries: PackingEntry[]; general: PackingState };

/** Kennung für „Immer dabei“ statt einer Buchungs-ID. */
export const GENERAL_PACKING_ID = "allgemein";

export const packingKey = (text: string) => text.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

/** Alle Teile eines Termins in der Reihenfolge der Anzeige. */
export function packingItems(entry: Pick<PackingEntry, "wishes" | "state">): PackingItem[] {
  const hidden = new Set(entry.state.hidden);
  const wishes = entry.wishes.filter((item) => !hidden.has(packingKey(item.text)));
  const known = new Set(wishes.map((item) => packingKey(item.text)));
  const extra = wishList(entry.state.extra.join("\n"))
    .filter((text) => !known.has(packingKey(text)))
    .map((text) => ({ text, source: "eigen" as const }));
  return [...wishes, ...extra];
}

/** Noch nicht abgehakte Teile der nächsten 7 Tage (Zahl auf der Kachel im Terminplan). */
export function openPackingCount(list: PackingList, now = new Date()) {
  const last = addDaysToKey(berlinDayKey(now), 7);
  return list.entries
    .filter((entry) => berlinDayKey(entry.start) <= last)
    .reduce((sum, entry) => sum + packingItems(entry).filter((item) => !entry.state.packed.includes(packingKey(item.text))).length, 0);
}
