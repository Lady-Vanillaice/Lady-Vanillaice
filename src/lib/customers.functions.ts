import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { combineCustomerAdminNote, combineCustomerProfileExtras, customerAliasList, splitCustomerAdminNote, splitCustomerProfileExtras } from "@/lib/customer-special-rules";

async function assertAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("Forbidden");
}

async function syncCustomerName(
  supabase: any,
  email: string,
  newName: string | null | undefined,
  previousName?: string | null,
) {
  const cleanName = newName?.trim();
  if (!cleanName) return;

  const normalizedEmail = email.trim().toLowerCase();

  // Cashbook-only customers use a synthetic address that contains the
  // original cash_book_entries id. Update that exact archived row.
  const cashbookOnlyMatch = normalizedEmail.match(/^cashbook\+([0-9a-f-]{36})@intern\.local$/i);
  if (cashbookOnlyMatch?.[1]) {
    const { error } = await supabase
      .from("cash_book_entries")
      .update({ kunde: cleanName })
      .eq("id", cashbookOnlyMatch[1]);
    if (error) throw new Error(error.message);
    return;
  }

  if (normalizedEmail.endsWith("@intern.local")) return;

  const { data: bookings, error: bookingLookupError } = await supabase
    .from("bookings")
    .select("id")
    .ilike("guest_email", normalizedEmail);
  if (bookingLookupError) throw new Error(bookingLookupError.message);

  const bookingIds = (bookings ?? []).map((booking: { id: string }) => booking.id);

  const { error: bookingNameError } = await supabase
    .from("bookings")
    .update({ guest_name: cleanName })
    .ilike("guest_email", normalizedEmail);
  if (bookingNameError) throw new Error(bookingNameError.message);

  if (bookingIds.length > 0) {
    const { error: cashbookIdError } = await supabase
      .from("cash_book_entries")
      .update({ kunde: cleanName })
      .in("id", bookingIds);
    if (cashbookIdError) throw new Error(cashbookIdError.message);
  }

  // Older archived rows may predate the id-based archive link. If the old
  // pseudonym is known, keep those historical rows in sync as well.
  const oldName = previousName?.trim();
  if (oldName && oldName !== cleanName) {
    const { error: legacyCashbookError } = await supabase
      .from("cash_book_entries")
      .update({ kunde: cleanName })
      .eq("kunde", oldName);
    if (legacyCashbookError) throw new Error(legacyCashbookError.message);
  }
}

export type CustomerRow = {
  email: string;
  names: string[];
  phones: string[];
  bookings_count: number;
  visits_count: number;
  last_booking_at: string | null;
  testimonial: {
    id: string;
    status: "pending" | "approved" | "rejected";
    created_at: string;
  } | null;
  /** Laufende/letzte Langzeiterziehung aus dem Kassenbuch. */
  longterm?: { paket: string | null; bis: string | null } | null;
  booking_profile: {
    vorlieben: string | null;
    tabus: string | null;
    gesundheit: string | null;
    safeword: string | null;
  };
  note: {
    id: string;
    pseudonym: string | null;
    phone: string | null;
    vorlieben: string | null;
    tabus: string | null;
    gesundheit: string | null;
    safeword: string | null;
    /** Was der Kunde zu Hause an Utensilien hat (v. a. Langzeiterziehung). */
    utensilien?: string | null;
    /** Kleidung, Schuhe und Dinge zum Einpacken (eine Zeile = ein Teil). */
    wuensche?: string | null;
    admin_note: string | null;
    special_rules: string | null;
    /** Pseudonyme, unter denen der Kunde früher gebucht hat. */
    aliases?: string[];
    updated_at: string;
  } | null;
};

export const listCustomers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CustomerRow[]> => {
    await assertAdmin(context);

    const { data: bookings, error: bErr } = await context.supabase
      .from("bookings")
      .select("guest_name, guest_email, guest_phone, requested_start, created_at, status, message, completed_at, fully_paid, cash_received_at")
      .eq("status", "confirmed")
      .order("created_at", { ascending: false });
    if (bErr) throw new Error(bErr.message);

    const map = new Map<string, CustomerRow>();
    const now = Date.now();
    const normalizeName = (value: string) => value.trim().toLocaleLowerCase("de-DE");
    const extractSection = (message: string | null, labels: string[]) => {
      if (!message) return null;
      const escaped = labels.map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      const match = message.match(
        new RegExp(`(?:^|\\n)(?:${escaped.join("|")}):\\s*\\n([^]*?)(?=\\n\\n(?:[^\\n]+):\\s*\\n|\\n\\n—|$)`, "i"),
      );
      // Technische Buchungsdaten (Start, Dauer, WhatsApp …) gehören nicht dazu.
      return match?.[1]?.split(/\s*[—-]+\s*Technische Buchungsdaten/i)[0]?.trim() || null;
    };
    for (const b of bookings ?? []) {
      // Die Kundenliste enthält ausschließlich tatsächlich abgeschlossene
      // Sessions – dieselbe Grundlage, auf der das Kassenbuch den Termin als
      // erledigt behandelt.
      if (!b.completed_at && !b.fully_paid && !b.cash_received_at) continue;
      const rawEmail = (b.guest_email ?? "").trim();
      if (!rawEmail) continue;
      const key = rawEmail.toLowerCase();
      const existing = map.get(key);
      const when = b.requested_start ?? b.created_at ?? null;
      const isLiegezeitOnly = b.duration?.startsWith("Nur Liegezeit") || b.message?.includes("Nur Liegezeit");
      const isPastVisit = !isLiegezeitOnly && !!when && new Date(when).getTime() <= now;
      const profile = {
        vorlieben: extractSection(b.message, ["Vorlieben & Wünsche", "Vorlieben"]),
        tabus: extractSection(b.message, ["Tabus & Grenzen", "Tabus"]),
        gesundheit: extractSection(b.message, ["Gesundheitliche Hinweise"]),
        safeword: extractSection(b.message, ["Safeword"]),
      };
      if (existing) {
        if (b.guest_name && !existing.names.includes(b.guest_name)) existing.names.push(b.guest_name);
        if (b.guest_phone && !existing.phones.includes(b.guest_phone)) existing.phones.push(b.guest_phone);
        existing.bookings_count += 1;
        if (isPastVisit) existing.visits_count += 1;
        for (const key of Object.keys(profile) as Array<keyof typeof profile>) {
          if (!existing.booking_profile[key] && profile[key]) existing.booking_profile[key] = profile[key];
        }
        if (when && (!existing.last_booking_at || when > existing.last_booking_at)) {
          existing.last_booking_at = when;
        }
      } else {
        map.set(key, {
          email: rawEmail,
          names: b.guest_name ? [b.guest_name] : [],
          phones: b.guest_phone ? [b.guest_phone] : [],
          bookings_count: 1,
          visits_count: isPastVisit ? 1 : 0,
          last_booking_at: when,
          testimonial: null,
          booking_profile: profile,
          note: null,
        });
      }
    }

    // Manuelle bzw. beim Löschen archivierte Kassenbucheinträge besitzen
    // keine Buchungszeile mehr. Ihre Kundennamen bleiben trotzdem dauerhaft
    // für die Kundensuche verfügbar.
    const { data: cashbookRows, error: cErr } = await context.supabase
      .from("cash_book_entries")
      .select("id, kunde, datum, notiz, studio, created_at")
      .neq("kunde", "Studiomiete")
      .order("datum", { ascending: false });
    if (cErr) throw new Error(cErr.message);

    // Kunden, die nur im Kassenbuch stehen (z. B. Langzeiterziehung), bekommen
    // einen festen Schlüssel cashbook+<id>@intern.local. Damit gespeicherte
    // Vorlieben/Tabus nicht verloren gehen, wenn später weitere Zahlungen
    // (Upgrade, Verlängerung) dazukommen, wird bevorzugt die Zeile genommen,
    // zu der es schon einen Kunden-Eintrag gibt, sonst die älteste Zeile.
    const { data: cashbookNoteRows } = await context.supabase
      .from("customer_notes")
      .select("email")
      .ilike("email", "cashbook+%@intern.local");
    const cashbookIdsWithNote = new Set(
      (cashbookNoteRows ?? [])
        .map((row: { email: string | null }) => String(row.email ?? "").toLowerCase().match(/^cashbook\+([0-9a-f-]{36})@intern\.local$/)?.[1])
        .filter(Boolean) as string[],
    );
    const cashbookKeyByName = new Map<string, string>();
    for (const row of [...(cashbookRows ?? [])].reverse()) {
      const name = normalizeName(String(row.kunde ?? ""));
      if (!name) continue;
      const current = cashbookKeyByName.get(name);
      if (!current || (cashbookIdsWithNote.has(row.id) && !cashbookIdsWithNote.has(current))) {
        cashbookKeyByName.set(name, row.id);
      }
    }
    const isLongtermRow = (row: { studio?: string | null }) => /langzeit/i.test(String(row.studio ?? ""));
    const longtermInfo = (notiz: string | null) => {
      const text = String(notiz ?? "");
      return {
        paket: text.match(/Paket\s+([^·\n]+)/)?.[1]?.trim() ?? null,
        bis: text.match(/Laufzeit bis\s+([0-9.]+)/)?.[1]?.trim() ?? null,
      };
    };
    const cleanCashbookNote = (notiz: string | null) =>
      String(notiz ?? "")
        .split("\n")
        .filter((line) => !/^\s*\[\[[A-Z_]+:/.test(line))
        .join("\n")
        .trim() || null;

    for (const row of cashbookRows ?? []) {
      const name = String(row.kunde ?? "").trim();
      if (!name) continue;
      const longterm = isLongtermRow(row);
      const existing = Array.from(map.values()).find((customer) =>
        [customer.note?.pseudonym, ...customer.names]
          .filter(Boolean)
          .some((candidate) => normalizeName(String(candidate)) === normalizeName(name)),
      );
      const when = row.datum ?? row.created_at ?? null;
      if (existing) {
        if (!existing.names.includes(name)) existing.names.push(name);
        // Rows are sorted newest first: the first Langzeiterziehung row is the current package.
        if (longterm && !existing.longterm) existing.longterm = longtermInfo(row.notiz);
        if (!longterm) {
          existing.bookings_count += 1;
          existing.visits_count += 1;
        }
        if (!longterm && when && (!existing.last_booking_at || when > existing.last_booking_at)) existing.last_booking_at = when;
        continue;
      }
      const keyId = cashbookKeyByName.get(normalizeName(name)) ?? row.id;
      const cleanedNote = longterm ? null : cleanCashbookNote(row.notiz);
      map.set(`cashbook+${keyId}@intern.local`, {
        email: `cashbook+${keyId}@intern.local`,
        names: [name],
        phones: [],
        bookings_count: longterm ? 0 : 1,
        visits_count: longterm ? 0 : 1,
        last_booking_at: when,
        testimonial: null,
        longterm: longterm ? longtermInfo(row.notiz) : null,
        booking_profile: { vorlieben: null, tabus: null, gesundheit: null, safeword: null },
        note: cleanedNote ? {
          id: row.id,
          pseudonym: name,
          phone: null,
          vorlieben: null,
          tabus: null,
          gesundheit: null,
          safeword: null,
          admin_note: cleanedNote,
          special_rules: null,
          updated_at: row.created_at,
        } : null,
      });
    }

    let notesResult = await context.supabase
      .from("customer_notes")
      .select("id, email, pseudonym, phone, vorlieben, tabus, gesundheit, safeword, admin_note, updated_at");
    // Ältere Live-Datenbanken hatten die Felder gesundheit/safeword noch
    // nicht. Die Kundenliste muss trotzdem laden, bis die Migration greift.
    if (notesResult.error?.message?.includes("does not exist")) {
      notesResult = await context.supabase
        .from("customer_notes")
        .select("id, email, pseudonym, phone, vorlieben, tabus, admin_note, updated_at");
    }
    if (notesResult.error) throw new Error(notesResult.error.message);
    const notes = (notesResult.data ?? []).map((note: any) => ({
      ...note,
      gesundheit: note.gesundheit ?? null,
      safeword: note.safeword ?? null,
    }));

    for (const n of notes) {
      const key = (n.email ?? "").toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      const { adminNote: rawAdminNote, specialRules } = splitCustomerAdminNote(n.admin_note);
      const extras = splitCustomerProfileExtras(rawAdminNote);
      const adminNote = extras.note;
      const noteData = {
        id: n.id,
        pseudonym: n.pseudonym,
        phone: n.phone,
        vorlieben: n.vorlieben,
        tabus: n.tabus,
        gesundheit: n.gesundheit || extras.gesundheit,
        safeword: n.safeword || extras.safeword,
        utensilien: extras.utensilien,
        wuensche: extras.wuensche,
        admin_note: adminNote || null,
        special_rules: specialRules || null,
        aliases: customerAliasList(extras.pseudonyme),
        updated_at: n.updated_at,
      };
      const aliases = customerAliasList(extras.pseudonyme);
      if (existing) {
        existing.note = noteData;
        for (const alias of aliases) if (!existing.names.includes(alias)) existing.names.push(alias);
      } else {
        map.set(key, {
          email: n.email,
          names: aliases,
          phones: n.phone ? [n.phone] : [],
          bookings_count: 0,
          visits_count: 0,
          last_booking_at: null,
          testimonial: null,
          booking_profile: { vorlieben: null, tabus: null, gesundheit: null, safeword: null },
          note: noteData,
        });
      }
    }

    const { data: testimonials, error: tErr } = await context.supabase
      .from("testimonials")
      .select("id, pseudonym, status, created_at")
      .order("created_at", { ascending: false });
    if (tErr) throw new Error(tErr.message);

    const normalize = (value: string) => value.trim().toLocaleLowerCase("de-DE");
    for (const customer of map.values()) {
      const identities = new Set(
        [customer.note?.pseudonym, ...customer.names].filter(Boolean).map((value) => normalize(String(value))),
      );
      const match = (testimonials ?? []).find((item) => item.pseudonym && identities.has(normalize(item.pseudonym)));
      if (match) {
        customer.testimonial = {
          id: match.id,
          status: match.status as "pending" | "approved" | "rejected",
          created_at: match.created_at,
        };
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const aT = a.last_booking_at ?? "";
      const bT = b.last_booking_at ?? "";
      return bT.localeCompare(aT);
    });
  });


export type CustomerVisitRecord = {
  occurredAt: string;
  displayName: string;
};

export const listCustomerVisitRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CustomerVisitRecord[]> => {
    await assertAdmin(context);

    const { data: bookings, error: bookingError } = await context.supabase
      .from("bookings")
      .select("id, guest_name, guest_email, requested_start, created_at, status, completed_at, fully_paid, cash_received_at, message")
      .eq("status", "confirmed")
      .order("requested_start", { ascending: false });
    if (bookingError) throw new Error(bookingError.message);

    const now = Date.now();
    const completedVisits = (bookings ?? []).filter((booking: any) => {
      if (!booking.completed_at && !booking.fully_paid && !booking.cash_received_at) return false;
      const occurredAt = booking.requested_start ?? booking.created_at;
      if (!occurredAt || new Date(occurredAt).getTime() > now) return false;
      const isLiegezeitOnly =
        String(booking.message ?? "").includes("Nur Liegezeit");
      return !isLiegezeitOnly;
    });

    const notesResult = await context.supabase
      .from("customer_notes")
      .select("email, pseudonym");
    if (notesResult.error) throw new Error(notesResult.error.message);
    const pseudonyms = new Map<string, string>();
    for (const note of notesResult.data ?? []) {
      if (note.email && note.pseudonym?.trim()) {
        pseudonyms.set(String(note.email).toLowerCase(), String(note.pseudonym).trim());
      }
    }

    const records: Array<CustomerVisitRecord & { sortAt: number }> = [];
    const exportedBookingIds = new Set<string>();
    for (const booking of completedVisits) {
      const occurredAt = booking.requested_start ?? booking.created_at;
      if (!occurredAt) continue;
      const email = String(booking.guest_email ?? "").trim();
      const displayName =
        (email && pseudonyms.get(email.toLowerCase())) ||
        String(booking.guest_name ?? "").trim() ||
        "Unbekannt";
      records.push({ occurredAt, displayName, sortAt: new Date(occurredAt).getTime() });
      exportedBookingIds.add(String(booking.id));
    }

    // Manual or archived cashbook entries can outlive their booking row. Include
    // those visits too, while avoiding a duplicate for bookings already listed.
    const { data: cashbookRows, error: cashbookError } = await context.supabase
      .from("cash_book_entries")
      .select("id, kunde, datum, created_at")
      .neq("kunde", "Studiomiete")
      .order("datum", { ascending: false });
    if (cashbookError) throw new Error(cashbookError.message);

    for (const row of cashbookRows ?? []) {
      const name = String(row.kunde ?? "").trim();
      const occurredAt = String(row.datum ?? row.created_at ?? "").trim();
      if (!name || !occurredAt || exportedBookingIds.has(String(row.id))) continue;
      const sortAt = new Date(occurredAt).getTime();
      if (!Number.isFinite(sortAt)) continue;
      records.push({ occurredAt, displayName: name, sortAt });
    }

    return records
      .sort((a, b) => b.sortAt - a.sortAt)
      .map(({ occurredAt, displayName }) => ({ occurredAt, displayName }));
  });

export const upsertCustomerNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        email: z.string().trim().email().max(255),
        pseudonym: z.string().trim().max(200).optional().nullable(),
        phone: z.string().trim().max(50).optional().nullable(),
        vorlieben: z.string().trim().max(4000).optional().nullable(),
        tabus: z.string().trim().max(4000).optional().nullable(),
        gesundheit: z.string().trim().max(4000).optional().nullable(),
        safeword: z.string().trim().max(200).optional().nullable(),
        utensilien: z.string().trim().max(4000).optional().nullable(),
        wuensche: z.string().trim().max(4000).optional().nullable(),
        admin_note: z.string().trim().max(4000).optional().nullable(),
        special_rules: z.string().trim().max(4000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const emailLower = data.email.toLowerCase();

    const { data: existing } = await context.supabase
      .from("customer_notes")
      .select("id, pseudonym, admin_note")
      .ilike("email", emailLower)
      .maybeSingle();

    const existingNote = splitCustomerAdminNote(existing?.admin_note);
    const specialRules = Object.prototype.hasOwnProperty.call(data, "special_rules")
      ? data.special_rules
      : existingNote.specialRules;
    const existingExtras = splitCustomerProfileExtras(existingNote.adminNote);
    const utensilien = Object.prototype.hasOwnProperty.call(data, "utensilien") ? data.utensilien ?? null : existingExtras.utensilien;
    const wuensche = Object.prototype.hasOwnProperty.call(data, "wuensche") ? data.wuensche ?? null : existingExtras.wuensche;
    const savedAdminNote = combineCustomerAdminNote(
      combineCustomerProfileExtras(data.admin_note ?? null, null, null, existingExtras.pseudonyme, utensilien, wuensche),
      specialRules,
    );

    const payload = {
      email: emailLower,
      pseudonym: data.pseudonym ?? null,
      phone: data.phone ?? null,
      vorlieben: data.vorlieben ?? null,
      tabus: data.tabus ?? null,
      gesundheit: data.gesundheit ?? null,
      safeword: data.safeword ?? null,
      admin_note: savedAdminNote,
    };
    const existingAliases = splitCustomerProfileExtras(existingNote.adminNote).pseudonyme;
    const legacyAdminNote = combineCustomerProfileExtras(data.admin_note ?? null, data.gesundheit ?? null, data.safeword ?? null, existingAliases, utensilien, wuensche);
    const legacyPayload = {
      email: emailLower,
      pseudonym: data.pseudonym ?? null,
      phone: data.phone ?? null,
      vorlieben: data.vorlieben ?? null,
      tabus: data.tabus ?? null,
      admin_note: combineCustomerAdminNote(legacyAdminNote, specialRules),
    };

    if (existing?.id) {
      let { error } = await context.supabase
        .from("customer_notes")
        .update(payload)
        .eq("id", existing.id);
      if (/does not exist|could not find|schema cache/i.test(error?.message ?? "")) {
        const retry = await context.supabase.from("customer_notes").update(legacyPayload).eq("id", existing.id);
        error = retry.error;
      }
      if (error) throw new Error(error.message);
      await syncCustomerName(context.supabase, emailLower, data.pseudonym, existing.pseudonym ?? null);
      return { ok: true, id: existing.id };
    }

    let { data: inserted, error } = await context.supabase
      .from("customer_notes")
      .insert(payload)
      .select("id")
      .single();
    if (/does not exist|could not find|schema cache/i.test(error?.message ?? "")) {
      const retry = await context.supabase.from("customer_notes").insert(legacyPayload).select("id").single();
      inserted = retry.data;
      error = retry.error;
    }
    if (error) throw new Error(error.message);
    await syncCustomerName(context.supabase, emailLower, data.pseudonym, null);
    return { ok: true, id: inserted.id };
  });

export const deleteCustomerNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("customer_notes")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
