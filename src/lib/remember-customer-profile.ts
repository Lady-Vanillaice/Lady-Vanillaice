import { combineCustomerAdminNote, splitCustomerAdminNote } from "@/lib/customer-special-rules";

/**
 * Vorlieben, Tabus, Gesundheit und Safeword aus einem Termin dauerhaft beim
 * Kunden (customer_notes) merken, damit sie beim nächsten Termin automatisch
 * unter „Kunden-Info“ erscheinen.
 *
 * mode "replace": Admin hat die Angaben selbst eingetragen/bearbeitet → die
 *   neuen Angaben ersetzen die alten (leere Felder lassen das Alte stehen).
 * mode "merge": Angaben kommen vom Kunden (Buchungsanfrage) → leere Felder
 *   werden gefüllt, Neues wird unten angehängt, nichts wird überschrieben.
 *
 * Fehler werden nur geloggt – ein Termin darf daran nie scheitern.
 */
export type RememberProfileInput = {
  email?: string | null;
  name?: string | null;
  vorlieben?: string | null;
  tabus?: string | null;
  gesundheit?: string | null;
  safeword?: string | null;
  mode: "replace" | "merge";
  dateLabel?: string | null;
};

const SECTION_HEADINGS = ["Vorlieben & Wünsche", "Vorlieben", "Tabus & Grenzen", "Tabus", "Gesundheitliche Hinweise", "Safeword"];

/** Einen Abschnitt („Tabus & Grenzen:“ …) aus einer Buchungsnachricht lesen. */
export function readProfileSection(message: string | null | undefined, labels: string[]) {
  if (!message) return null;
  const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const next = SECTION_HEADINGS.map(esc).join("|");
  const match = message.match(
    new RegExp(`(?:^|\\n)(?:${labels.map(esc).join("|")}):\\s*\\n([^]*?)(?=\\n\\n(?:${next}|[^\\n]+):\\s*\\n|\\n\\n—|$)`, "i"),
  );
  return match?.[1]?.split(/\s*[—-]+\s*Technische Buchungsdaten/i)[0]?.trim() || null;
}

export function profileFromMessage(message: string | null | undefined) {
  return {
    vorlieben: readProfileSection(message, ["Vorlieben & Wünsche", "Vorlieben"]),
    tabus: readProfileSection(message, ["Tabus & Grenzen", "Tabus"]),
    gesundheit: readProfileSection(message, ["Gesundheitliche Hinweise"]),
    safeword: readProfileSection(message, ["Safeword"]),
  };
}

const isMissingColumn = (message?: string | null) =>
  !!message && /does not exist|could not find|schema cache/i.test(message);

const clean = (value: string | null | undefined) =>
  (value ?? "").split(/\s*[—-]+\s*Technische Buchungsdaten/i)[0].trim() || null;

const norm = (value: string) => value.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

export async function rememberCustomerProfile(supabase: any, input: RememberProfileInput) {
  try {
    const email = (input.email ?? "").trim().toLowerCase();
    if (!email) return;
    const incoming = {
      vorlieben: clean(input.vorlieben),
      tabus: clean(input.tabus),
      gesundheit: clean(input.gesundheit),
      safeword: clean(input.safeword),
    };
    if (!incoming.vorlieben && !incoming.tabus && !incoming.gesundheit && !incoming.safeword) return;
    const name = input.name?.trim() || null;
    const escapeLike = (value: string) => value.replace(/[%_\\]/g, "\\$&");

    const load = async (column: "email" | "pseudonym", value: string) => {
      const full = await supabase
        .from("customer_notes")
        .select("id, email, pseudonym, vorlieben, tabus, gesundheit, safeword, admin_note")
        .ilike(column, escapeLike(value))
        .limit(1);
      if (!full.error) return { row: full.data?.[0] ?? null, extraColumns: true };
      if (!isMissingColumn(full.error.message)) throw new Error(full.error.message);
      const legacy = await supabase
        .from("customer_notes")
        .select("id, email, pseudonym, vorlieben, tabus, admin_note")
        .ilike(column, escapeLike(value))
        .limit(1);
      if (legacy.error) throw new Error(legacy.error.message);
      return { row: legacy.data?.[0] ?? null, extraColumns: false };
    };

    let found = await load("email", email);
    // Manuell eingetragene Termine ohne echte E-Mail: über den Namen dem
    // bestehenden Kunden zuordnen, statt einen zweiten Eintrag anzulegen.
    if (!found.row && /@intern\.local$/i.test(email) && name && name.length >= 2) {
      const byName = await load("pseudonym", name);
      if (byName.row) found = byName;
    }
    const existing = found.row as Record<string, string | null> | null;

    const merge = (oldValue: string | null | undefined, newValue: string | null) => {
      const old = oldValue?.trim() || null;
      if (!newValue) return old;
      if (!old || input.mode === "replace") return newValue;
      if (norm(old).includes(norm(newValue))) return old;
      if (norm(newValue).includes(norm(old))) return newValue;
      return `${old}\n\nNeu aus Buchung${input.dateLabel ? ` (${input.dateLabel})` : ""}:\n${newValue}`;
    };

    const payload: Record<string, string | null> = {
      vorlieben: merge(existing?.vorlieben, incoming.vorlieben),
      tabus: merge(existing?.tabus, incoming.tabus),
    };
    if (!existing?.pseudonym && name) payload.pseudonym = name;

    if (found.extraColumns) {
      payload.gesundheit = merge(existing?.gesundheit, incoming.gesundheit);
      payload.safeword = merge(existing?.safeword, incoming.safeword);
    } else if (incoming.gesundheit || incoming.safeword) {
      // Ältere Datenbank ohne eigene Spalten: als Zeile in die Notiz.
      const { adminNote, specialRules } = splitCustomerAdminNote(existing?.admin_note);
      let note = adminNote;
      const upsertLine = (label: string, value: string | null) => {
        if (!value) return;
        const lineRe = new RegExp(`^${label}:.*$`, "im");
        const line = `${label}: ${value}`;
        if (lineRe.test(note)) {
          if (input.mode === "replace") note = note.replace(lineRe, line);
          else if (!norm(note).includes(norm(value))) note = `${note}\n${line}`;
        } else {
          note = [note, line].filter(Boolean).join("\n");
        }
      };
      upsertLine("Safeword", incoming.safeword);
      upsertLine("Gesundheit", incoming.gesundheit);
      payload.admin_note = combineCustomerAdminNote(note, specialRules);
    }

    if (existing?.id) {
      const { error } = await supabase.from("customer_notes").update(payload).eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("customer_notes").insert({ email, pseudonym: name, ...payload });
      if (error) throw new Error(error.message);
    }
  } catch (error) {
    console.error("[rememberCustomerProfile]", error instanceof Error ? error.message : error);
  }
}
