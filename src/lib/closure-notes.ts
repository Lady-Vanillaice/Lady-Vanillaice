/**
 * Abschluss-Notizen, die direkt in der Datenbank stehen (ohne eigenen Eintrag
 * im privaten Speicher), können mit einer Zeile „Raum: …“ beginnen.
 */
export function parseClosureNotes(notes: string | null | undefined) {
  const text = (notes ?? "").trim();
  const match = text.match(/^Raum:[ \t]*([^\n]+)(?:\n|$)/i);
  return {
    room: match?.[1].trim().slice(0, 200) ?? "",
    activities: match ? text.slice(match[0].length).trim() : text,
  };
}
