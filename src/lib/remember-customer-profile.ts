import { addCustomerAlias, combineCustomerAdminNote, combineCustomerProfileExtras, splitCustomerAdminNote, splitCustomerProfileExtras } from "@/lib/customer-special-rules";
import { AUTO_NAME } from "@/lib/partner-sync";
import { addDetectedWishes, wishList } from "@/lib/special-wishes";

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
  /** Zuerst den Kunden mit diesem Namen suchen (z. B. nach Umbenennen auf den echten Namen). */
  preferName?: boolean;
  /** Nur über die E-Mail/Kennung zuordnen, nie über den Namen (Kunde wurde bereits ausgewählt). */
  emailOnly?: boolean;
  /** Telefonnummer: füllt nur ein leeres Feld. */
  phone?: string | null;
  /** Weiterer Name, unter dem der Kunde geschrieben hat (wird als Pseudonym gemerkt). */
  alias?: string | null;
  /** Bisher nur aus früheren Buchungen bekannte Angaben; bleiben erhalten, wenn beim Kunden noch nichts steht. */
  known?: Partial<Record<"vorlieben" | "tabus" | "gesundheit" | "safeword", string | null>>;
  /** Woher Ergänzungen kommen, z. B. „Buchung“ (Standard) oder „Chat“. */
  sourceLabel?: string;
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
    await saveCustomerProfile(supabase, input);
  } catch (error) {
    console.error("[rememberCustomerProfile]", error instanceof Error ? error.message : error);
  }
}

/** Wie rememberCustomerProfile, meldet Fehler aber weiter (z. B. beim Anlegen aus dem Chat). */
export async function saveCustomerProfile(supabase: any, input: RememberProfileInput) {
  const email = (input.email ?? "").trim().toLowerCase();
  if (!email) return;
  const incoming = {
    vorlieben: clean(input.vorlieben),
    tabus: clean(input.tabus),
    gesundheit: clean(input.gesundheit),
    safeword: clean(input.safeword),
  };
  const phone = input.phone?.trim() || null;
  // Aus dem Chat darf ein Kunde auch nur mit Namen angelegt werden.
  if (!input.emailOnly && !incoming.vorlieben && !incoming.tabus && !incoming.gesundheit && !incoming.safeword) return;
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
  // Kein Eintrag zur E-Mail (z. B. manueller Termin oder neue Adresse) oder
  // ausdrücklich gewünscht: über den Namen dem bestehenden Kunden zuordnen,
  // statt einen zweiten Eintrag anzulegen.
  // Ohne Treffer zur E-Mail nur bei manuellen Terminen oder vollem Namen
  // (Vor- und Nachname), damit Fantasienamen wie „Sklave“ nicht beim
  // falschen Kunden landen.
  const looksLikeFullName = !!name && name.trim().split(/\s+/).length >= 2;
  const allowNameFallback = /@intern\.local$/i.test(email) || looksLikeFullName;
  if (!input.emailOnly && ((!found.row && allowNameFallback) || input.preferName) && name && name.length >= 2) {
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
    return `${old}\n\nNeu aus ${input.sourceLabel ?? "Buchung"}${input.dateLabel ? ` (${input.dateLabel})` : ""}:\n${newValue}`;
  };

  // Safeword bleibt einzeilig (Termin-Formular liest nur eine Zeile), das neueste steht vorn.
  const mergeSafeword = (oldValue: string | null | undefined, newValue: string | null) => {
    const old = oldValue?.trim() || null;
    if (!input.sourceLabel || !old || !newValue || input.mode === "replace") return merge(old, newValue);
    return norm(old).includes(norm(newValue)) ? old : `${newValue} (neu aus ${input.sourceLabel}, vorher: ${old.replace(/\s*\n+\s*/g, " ")})`;
  };

  const payload: Record<string, string | null> = {
    vorlieben: merge(existing?.vorlieben || input.known?.vorlieben, incoming.vorlieben),
    tabus: merge(existing?.tabus || input.known?.tabus, incoming.tabus),
  };
  if (!existing?.pseudonym && name) payload.pseudonym = name;

  const { adminNote, specialRules } = splitCustomerAdminNote(existing?.admin_note);
  const extras = splitCustomerProfileExtras(adminNote);
  // Sachen zum Anziehen/Mitbringen automatisch unter „Spezielle Wünsche“ (Packliste) ergänzen.
  const wuensche = addDetectedWishes(extras.wuensche, incoming.vorlieben, existing?.vorlieben, payload.tabus);
  const wishesChanged = wuensche !== extras.wuensche;

  if (found.extraColumns) {
    payload.gesundheit = merge(existing?.gesundheit || extras.gesundheit || input.known?.gesundheit, incoming.gesundheit);
    payload.safeword = mergeSafeword(existing?.safeword || extras.safeword || input.known?.safeword, incoming.safeword);
    if (wishesChanged) {
      payload.admin_note = combineCustomerAdminNote(
        combineCustomerProfileExtras(extras.note, extras.gesundheit, extras.safeword, extras.pseudonyme, extras.utensilien, wuensche),
        specialRules,
      );
    }
  } else if (incoming.gesundheit || incoming.safeword || wishesChanged) {
    // Ältere Datenbank ohne eigene Spalten: in festen Blöcken in der Notiz.
    payload.admin_note = combineCustomerAdminNote(
      combineCustomerProfileExtras(extras.note, merge(extras.gesundheit || input.known?.gesundheit, incoming.gesundheit), mergeSafeword(extras.safeword || input.known?.safeword, incoming.safeword), extras.pseudonyme, extras.utensilien, wuensche),
      specialRules,
    );
  }

  let noteId = existing?.id ?? null;
  if (noteId) {
    const { error } = await supabase.from("customer_notes").update(payload).eq("id", noteId);
    if (error) throw new Error(error.message);
  } else {
    const { data: inserted, error } = await supabase.from("customer_notes").insert({ email, pseudonym: name, ...payload }).select("id").single();
    if (error) throw new Error(error.message);
    noteId = inserted?.id ?? null;
  }
  if (noteId && phone) {
    const { error } = await supabase.from("customer_notes").update({ phone }).eq("id", noteId).or("phone.is.null,phone.eq.");
    if (error) throw new Error(error.message);
  }
  if (noteId && input.alias?.trim()) await addAliasToNote(supabase, noteId, input.alias, existing?.pseudonym || name || "");
}

/**
 * Nach dem Umbenennen eines Termins (Fantasiename → echter Name): Vorlieben,
 * Tabus usw. aus dem Termin beim bestehenden Kunden mit dem echten Namen
 * ergänzen. Ein automatisch unter dem Fantasienamen angelegter Doppel-Eintrag
 * wird in den echten Kunden übernommen und entfernt.
 */
export async function rememberProfileAfterRename(supabase: any, bookingId: string, oldName: string | null) {
  try {
    const { data: booking, error } = await supabase
      .from("bookings")
      .select("guest_name, guest_email, message, requested_start, created_at")
      .eq("id", bookingId)
      .maybeSingle();
    if (error || !booking) return;
    const newName = String(booking.guest_name ?? "").trim();
    const email = String(booking.guest_email ?? "").trim().toLowerCase();
    const previous = (oldName ?? "").trim();
    if (!newName || newName.toLocaleLowerCase("de-DE") === previous.toLocaleLowerCase("de-DE")) return;
    const escapeLike = (value: string) => value.replace(/[%_\\]/g, "\\$&");

    const { data: realRows } = await supabase
      .from("customer_notes")
      .select("id, email")
      .ilike("pseudonym", escapeLike(newName))
      .limit(1);
    const real = realRows?.[0] ?? null;

    // Automatisch angelegter Eintrag unter dem Fantasienamen (gleiche E-Mail).
    let duplicate: Record<string, string | null> | null = null;
    if (email && previous) {
      const { data: dupRows } = await supabase
        .from("customer_notes")
        .select("id, email, pseudonym, vorlieben, tabus, admin_note")
        .ilike("email", escapeLike(email))
        .ilike("pseudonym", escapeLike(previous))
        .limit(1);
      duplicate = dupRows?.[0] ?? null;
    }

    if (!real && duplicate) {
      // Noch kein Kunde mit echtem Namen: den Eintrag einfach umbenennen.
      await supabase.from("customer_notes").update({ pseudonym: newName }).eq("id", duplicate.id);
      await addAliasToNote(supabase, duplicate.id, previous, newName);
      duplicate = null;
    }

    const when = booking.requested_start ?? booking.created_at ?? null;
    const dateLabel = when ? new Date(when).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : null;

    if (real && duplicate && duplicate.id !== real.id) {
      const { adminNote } = splitCustomerAdminNote(duplicate.admin_note);
      const extras = splitCustomerProfileExtras(adminNote);
      await rememberCustomerProfile(supabase, {
        email: real.email,
        name: newName,
        vorlieben: duplicate.vorlieben,
        tabus: duplicate.tabus,
        gesundheit: extras.gesundheit,
        safeword: extras.safeword,
        mode: "merge",
        dateLabel,
        preferName: true,
      });
      if (extras.note || extras.wuensche) {
        const { data: target } = await supabase.from("customer_notes").select("admin_note").eq("id", real.id).maybeSingle();
        const split = splitCustomerAdminNote(target?.admin_note);
        const targetExtras = splitCustomerProfileExtras(split.adminNote);
        // Wünsche beider Einträge zusammenführen, ohne Doppelte.
        const known = wishList(targetExtras.wuensche);
        const extraWishes = wishList(extras.wuensche).filter((wish) => !known.some((entry) => entry.toLocaleLowerCase("de-DE") === wish.toLocaleLowerCase("de-DE")));
        const wuensche = [...known, ...extraWishes].join("\n") || null;
        const newNote = !!extras.note && !targetExtras.note.includes(extras.note);
        if (newNote || extraWishes.length) {
          const joined = newNote ? [targetExtras.note, extras.note].filter(Boolean).join("\n\n") : targetExtras.note;
          await supabase
            .from("customer_notes")
            .update({ admin_note: combineCustomerAdminNote(combineCustomerProfileExtras(joined, targetExtras.gesundheit, targetExtras.safeword, targetExtras.pseudonyme, targetExtras.utensilien || extras.utensilien, wuensche), split.specialRules) })
            .eq("id", real.id);
        }
      }
      for (const alias of (extras.pseudonyme ?? "").split("\n")) await addAliasToNote(supabase, real.id, alias, newName);
      await supabase.from("customer_notes").delete().eq("id", duplicate.id);
    }

    await rememberCustomerProfile(supabase, {
      email: real?.email ?? email,
      name: newName,
      ...profileFromMessage(booking.message),
      mode: "merge",
      dateLabel,
      preferName: true,
    });

    // Das Pseudonym aus der Anfrage beim Kunden behalten (zusätzlich zum echten Namen).
    if (previous) {
      const { data: finalRows } = await supabase
        .from("customer_notes")
        .select("id")
        .ilike("pseudonym", escapeLike(newName))
        .limit(1);
      if (finalRows?.[0]?.id) await addAliasToNote(supabase, finalRows[0].id, previous, newName);
    }
  } catch (error) {
    console.error("[rememberProfileAfterRename]", error instanceof Error ? error.message : error);
  }
}

async function addAliasToNote(supabase: any, noteId: string, alias: string | null | undefined, realName: string) {
  // Der Platzhalter für Kunden ohne Namen ist kein Pseudonym.
  if (!alias?.trim() || alias.trim() === AUTO_NAME) return;
  const { data: row } = await supabase.from("customer_notes").select("admin_note").eq("id", noteId).maybeSingle();
  if (!row) return;
  const split = splitCustomerAdminNote(row.admin_note);
  const extras = splitCustomerProfileExtras(split.adminNote);
  const nextAliases = addCustomerAlias(extras.pseudonyme, alias, realName);
  if ((nextAliases ?? null) === (extras.pseudonyme ?? null)) return;
  await supabase
    .from("customer_notes")
    .update({ admin_note: combineCustomerAdminNote(combineCustomerProfileExtras(extras.note, extras.gesundheit, extras.safeword, nextAliases, extras.utensilien, extras.wuensche), split.specialRules) })
    .eq("id", noteId);
}
