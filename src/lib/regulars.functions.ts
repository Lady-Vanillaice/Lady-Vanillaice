import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildRegularsReport, type RegularsReport, type RegularVisitInput } from "@/lib/regulars";

const berlinDay = (value: string | Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));

/** Nur lesen: Besuchsrhythmus aller Kunden, die schon mindestens zweimal da waren. */
export const getRegularsReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RegularsReport> => {
    const db = context.supabase as any;
    const { data: role } = await db.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
    if (!role) throw new Error("Forbidden");

    const rows: RegularVisitInput[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("bookings")
        .select("guest_name, guest_email, guest_phone, requested_start, created_at, duration, message")
        .eq("status", "confirmed")
        .not("requested_start", "is", null)
        .order("id")
        .range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const b of data ?? []) {
        // Reine Liegezeit ist kein Besuch (wie in der Kundenliste).
        if (String(b.duration ?? "").startsWith("Nur Liegezeit") || String(b.message ?? "").includes("Nur Liegezeit")) continue;
        if (!b.guest_name?.trim()) continue;
        rows.push({
          name: b.guest_name,
          email: b.guest_email,
          phone: b.guest_phone,
          day: berlinDay(b.requested_start),
          createdDay: b.created_at ? berlinDay(b.created_at) : null,
        });
      }
      if (!data || data.length < 1000) break;
    }

    // Gelöschte Termine leben im Kassenbuch weiter. Andere Kassenbuch-Zahlungen
    // (Langzeiterziehung, Custom, Zahlsklave …) sind keine Besuche.
    const { data: archived, error: archiveError } = await db
      .from("cash_book_entries")
      .select("kunde, datum")
      .ilike("notiz", "%Archivierter Kassenbucheintrag%");
    if (archiveError) throw new Error(archiveError.message);
    for (const row of archived ?? []) {
      const name = String(row.kunde ?? "").trim();
      if (!name || !row.datum) continue;
      // Ein einzelner Name gehört nur dann zu einem Kunden, wenn er eindeutig ist.
      const sameName = rows.filter((r) => r.email && r.name.trim().toLocaleLowerCase("de-DE") === name.toLocaleLowerCase("de-DE"));
      const emails = new Set(sameName.map((r) => r.email!.trim().toLowerCase()));
      rows.push({ name, email: emails.size === 1 ? [...emails][0] : null, phone: null, day: String(row.datum).slice(0, 10), createdDay: null });
    }

    const { data: notes, error: notesError } = await db.from("customer_notes").select("email, pseudonym");
    if (notesError) throw new Error(notesError.message);
    const pseudonyms = new Map<string, string>();
    for (const note of notes ?? []) {
      if (note.email && note.pseudonym?.trim()) pseudonyms.set(String(note.email).trim().toLowerCase(), note.pseudonym.trim());
    }

    return buildRegularsReport(rows, berlinDay(new Date()), pseudonyms);
  });
