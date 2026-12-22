import { addDaysToKey, berlinDayKey } from "./berlin-day";

/** Haken und eigene Zusätze zu einem Termin oder Tag (privat gespeichert). */
export type PackingState = {
  packed: string[];
  hidden: string[];
  extra: string[];
};
export const emptyPackingState = (): PackingState => ({ packed: [], hidden: [], extra: [] });

/** Ein Termin, ein Tag oder „Immer dabei“: alles, wozu ein eigener Stand gespeichert wird. */
export type PackingPart = { id: string; name?: string; wishes: string[]; state: PackingState };
export type PackingEntry = PackingPart & { name: string; start: string; depositOpen: boolean };
export type PackingDay = { day: string; state: PackingState };
export type PackingList = {
  entries: PackingEntry[];
  /** Alle Tage ab heute mit Terminen oder freigegebenen Zeiten, aufsteigend. */
  days: PackingDay[];
  general: PackingState;
};
/** Ein Tag oder mehrere Arbeitstage direkt hintereinander, für die zusammen gepackt wird. */
export type PackingTrip = { days: string[]; guests: PackingEntry[]; parts: PackingPart[] };
export type PackingItem = { key: string; text: string; names: string[]; packed: boolean };
export type PackingChange = { id: string; state: PackingState };

/** Kennung für „Immer dabei“ statt einer Buchungs-ID. */
export const GENERAL_PACKING_ID = "allgemein";
export const dayPackingId = (day: string) => `tag-${day}`;

export const packingKey = (text: string) => text.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

export const generalParts = (list: PackingList): PackingPart[] => [{ id: GENERAL_PACKING_ID, wishes: [], state: list.general }];

/** Tage direkt hintereinander zusammenfassen; Blöcke ohne Termin und ohne eigene Einträge fallen weg. */
export function packingTrips(list: PackingList): PackingTrip[] {
  const blocks: PackingDay[][] = [];
  for (const day of list.days) {
    const block = blocks[blocks.length - 1];
    if (block && addDaysToKey(block[block.length - 1].day, 1) === day.day) block.push(day);
    else blocks.push([day]);
  }
  return blocks
    .map((block) => {
      const days = block.map(({ day }) => day);
      const guests = list.entries.filter((entry) => days.includes(berlinDayKey(entry.start)));
      return { days, guests, parts: [...guests, ...block.map(({ day, state }) => ({ id: dayPackingId(day), wishes: [], state }))] };
    })
    .filter((trip) => trip.guests.length > 0 || trip.parts.some((part) => part.state.extra.length > 0));
}

/** Alles zusammen, jedes Teil nur einmal und mit den Gästen, für die es ist. */
export function packingItems(parts: PackingPart[]): PackingItem[] {
  const items = new Map<string, PackingItem>();
  for (const part of parts) {
    const wishes = part.wishes.filter((text) => !part.state.hidden.includes(packingKey(text)));
    for (const text of [...wishes, ...part.state.extra]) {
      const key = packingKey(text);
      const item = items.get(key) ?? { key, text, names: [], packed: false };
      if (part.name && !item.names.includes(part.name)) item.names.push(part.name);
      // Einmal eingepackt reicht, auch wenn später ein weiterer Gast dasselbe wünscht.
      item.packed ||= part.state.packed.includes(key);
      items.set(key, item);
    }
  }
  return [...items.values()];
}

const hasItem = (part: PackingPart, key: string) => [...part.wishes, ...part.state.extra].some((text) => packingKey(text) === key);

/** Haken bei allen Gästen setzen oder entfernen, die das Teil haben. */
export function togglePacked(parts: PackingPart[], key: string, packed: boolean): PackingChange[] {
  return parts.filter((part) => hasItem(part, key)).map(({ id, state }) => ({
    id,
    state: { ...state, packed: [...state.packed.filter((entry) => entry !== key), ...(packed ? [key] : [])] },
  }));
}

/** Teil von dieser Liste nehmen. Die dauerhaften Wünsche beim Kunden bleiben. */
export function removeItem(parts: PackingPart[], key: string): PackingChange[] {
  return parts.filter((part) => hasItem(part, key)).map(({ id, wishes, state }) => ({
    id,
    state: {
      packed: state.packed.filter((entry) => entry !== key),
      extra: state.extra.filter((entry) => packingKey(entry) !== key),
      hidden: wishes.some((text) => packingKey(text) === key) ? [...new Set([...state.hidden, key])] : state.hidden,
    },
  }));
}

/** Eigenen Zusatz beim letzten Tag speichern, damit er bis zum Ende des Blocks stehen bleibt. */
export function addItem(parts: PackingPart[], text: string): PackingChange[] {
  const value = text.trim();
  const last = parts[parts.length - 1];
  if (!value || !last || packingItems(parts).some((item) => item.key === packingKey(value))) return [];
  return [{ id: last.id, state: { ...last.state, extra: [...last.state.extra, value] } }];
}

export function applyPackingChanges(list: PackingList, changes: PackingChange[]): PackingList {
  const states = new Map(changes.map(({ id, state }) => [id, state]));
  return {
    general: states.get(GENERAL_PACKING_ID) ?? list.general,
    days: list.days.map((day) => ({ ...day, state: states.get(dayPackingId(day.day)) ?? day.state })),
    entries: list.entries.map((entry) => ({ ...entry, state: states.get(entry.id) ?? entry.state })),
  };
}

/** Noch nicht abgehakte Teile der Blöcke, die in den nächsten 7 Tagen beginnen (Zahl auf der Kachel im Terminplan). */
export function openPackingCount(list: PackingList, now = new Date()) {
  const last = addDaysToKey(berlinDayKey(now), 7);
  return packingTrips(list)
    .filter((trip) => trip.days[0] <= last)
    .reduce((sum, trip) => sum + packingItems(trip.parts).filter((item) => !item.packed).length, 0);
}
