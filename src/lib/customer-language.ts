/** Sprache eines Kunden: normal Deutsch, auf Wunsch Englisch. */
export type CustomerLanguage = "de" | "en";

/** „Spricht Englisch“ in den Notizen zählt, solange das Feld „Sprache“ nicht von Hand gesetzt wurde. */
export const notesSayEnglish = (...notes: Array<string | null | undefined>) =>
  notes.some((note) => /\b(?:spricht|versteht|redet|schreibt)\s+(?:nur\s+)?englisch\b|\bnur\s+englisch\b|\bsprache:\s*englisch\b/i.test(note ?? ""));
