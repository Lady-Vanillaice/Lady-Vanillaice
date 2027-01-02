import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { whatsappNumber } from "@/lib/countdown-share";
import { studioShortName } from "@/lib/customer-texts";
import { parseSessionType, sessionTypeFromMessage } from "@/lib/session-type";
import { realLocation } from "@/lib/slot-location";
import { buildRegularsReport, type RegularsReport, type RegularVisitInput } from "@/lib/regulars";

const berlinDay = (value: string | Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));

const REMINDED_PATH = "regulars/reminded.json";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (error || !data) throw new Error("Forbidden");
}

/** Wann sie wem zuletzt geschrieben hat: privater Speicher, Kennung → Tag. */
async function remindedStore(create: boolean) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { appointmentStore, readStoredJson } = await import("./appointment-page.server");
  const bucket = await appointmentStore(supabaseAdmin as any, create);
  const saved = bucket ? await readStoredJson<Record<string, string>>(bucket, REMINDED_PATH) : null;
  return { bucket, saved: saved ?? {} };
}

function visitDetail(b: any) {
  const slot = Array.isArray(b.availability_slots) ? b.availability_slots[0] : b.availability_slots;
  const type = parseSessionType(b.admin_note) ?? sessionTypeFromMessage(b.message);
  const minutes = Number(b.duration_minutes ?? 0);
  return [
    studioShortName(String(b.studio_override || realLocation(slot?.location) || "").trim()),
    minutes > 0 ? (minutes % 60 === 0 ? `${minutes / 60} Std.` : `${minutes} Min.`) : "",
    type?.isDuo ? `Duo${type.partner ? ` mit ${type.partner}` : ""}` : "",
  ].filter(Boolean).join(" · ");
}

/** Nur lesen: Besuchsrhythmus aller Kunden, die schon mindestens zweimal da waren. */
export const getRegularsReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RegularsReport> => {
    const db = context.supabase as any;
    await assertAdmin(context);

    const rows: RegularVisitInput[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("bookings")
        .select("guest_name, guest_email, guest_phone, requested_start, created_at, duration, duration_minutes, message, admin_note, studio_override, availability_slots(location)")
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
          detail: visitDetail(b),
          number: whatsappNumber(b.guest_phone, b.message),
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

    const { data: notes, error: notesError } = await db.from("customer_notes").select("email, pseudonym, phone");
    if (notesError) throw new Error(notesError.message);
    const pseudonyms = new Map<string, string>();
    for (const note of notes ?? []) {
      if (note.email && note.pseudonym?.trim()) pseudonyms.set(String(note.email).trim().toLowerCase(), note.pseudonym.trim());
    }

    const { saved } = await remindedStore(false);
    const report = buildRegularsReport(rows, berlinDay(new Date()), pseudonyms, saved);
    // Die Nummer aus dem Kundenprofil geht vor, falls dort eine steht.
    for (const customer of report.customers) {
      const note = (notes ?? []).find((n: any) => n.phone && customer.emails.includes(String(n.email).trim().toLowerCase()));
      customer.number = whatsappNumber(note?.phone) || customer.number;
    }
    return report;
  });

/** Merkt sich, dass sie diesem Kunden heute geschrieben hat (oder nimmt es zurück). Verschickt nichts. */
export const markRegularReminded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ emails: z.array(z.string().trim().toLowerCase().min(3).max(320)).min(1).max(20), reminded: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { bucket, saved } = await remindedStore(true);
    for (const email of data.emails) {
      if (data.reminded) saved[email] = berlinDay(new Date());
      else delete saved[email];
    }
    const { error } = await bucket!.upload(REMINDED_PATH, JSON.stringify(saved), { contentType: "application/json", cacheControl: "0", upsert: true });
    if (error) throw new Error("Konnte nicht gespeichert werden. Bitte versuch es noch einmal.");
    return { ok: true };
  });
