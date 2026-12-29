import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { biSessionLine } from "@/lib/bi-session";

/**
 * Bi-Session: ein Termin (ein Zeitfenster) mit zwei Kunden gleichzeitig.
 * Es wird EIN verstecktes, gebuchtes Zeitfenster angelegt und daran ZWEI
 * eigene Buchungen gehängt – jede mit eigenem Preis, eigener Anzahlung und
 * eigener Restzahlung. Dadurch erscheinen beide Kunden einzeln im Terminplan
 * und einzeln im Kassenbuch (das Kassenbuch liest jede Buchung separat).
 */

const guestInput = z.object({
  guest_name: z.string().trim().min(1).max(120),
  guest_contact: z.string().trim().max(200).nullable(),
  guest_email: z.string().trim().email().max(200).nullable(),
  language: z.enum(["de", "en"]).nullable().optional(),
  contact_way: z.enum(["whatsapp", "sms", "email"]).nullable().optional(),
  total_amount: z.number().positive().max(100_000),
  deposit_amount: z.number().min(0).max(100_000),
  deposit_method: z.string().trim().max(100).nullable(),
  deposit_paid_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  deposit_exemption_reason: z.enum(["regular_customer", "trust", "exception", "colleague_guarantees"]).nullable(),
  onsite_method: z.string().trim().max(100).nullable(),
  note: z.string().trim().max(2000).nullable(),
});

const biSessionInput = z.object({
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  location: z.string().trim().min(1).max(300),
  source: z.string().trim().max(100).nullable(),
  guests: z.array(guestInput).length(2),
});

async function ensureAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

export const createBiSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => biSessionInput.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);

    const startsAt = new Date(data.starts_at);
    const endsAt = new Date(data.ends_at);
    if (!(endsAt > startsAt)) throw new Error("Endzeit muss nach Startzeit liegen.");
    const durationMinutes = Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000);
    if (durationMinutes < 15) throw new Error("Termin muss mindestens 15 Minuten dauern.");

    const [g1, g2] = data.guests;
    if (g1.guest_name.toLocaleLowerCase("de") === g2.guest_name.toLocaleLowerCase("de")) {
      throw new Error("Bitte zwei verschiedene Namen eintragen.");
    }
    for (const g of data.guests) {
      if (g.deposit_amount > g.total_amount) {
        throw new Error(`${g.guest_name}: Die Anzahlung darf nicht höher als der Preis sein.`);
      }
      if (!g.deposit_exemption_reason) {
        if (!(g.deposit_amount > 0)) throw new Error(`${g.guest_name}: Bitte die erhaltene Anzahlung eintragen.`);
        if (!g.deposit_paid_at) throw new Error(`${g.guest_name}: Bitte das Eingangsdatum der Anzahlung eintragen.`);
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Nur echte (gebuchte/reservierte) normale Termine blockieren.
    const { data: blocking, error: blockingErr } = await supabaseAdmin
      .from("availability_slots")
      .select("id, is_content_shoot")
      .neq("status", "open")
      .lt("starts_at", endsAt.toISOString())
      .gt("ends_at", startsAt.toISOString());
    if (blockingErr) throw new Error(blockingErr.message);
    if ((blocking ?? []).some((slot) => !slot.is_content_shoot)) {
      throw new Error("In diesem Zeitraum existiert bereits ein anderer normaler Termin.");
    }

    // Offene Zeitfenster an der Stelle kürzen bzw. teilen (wie bei „Termin eintragen“).
    const { data: openOverlaps, error: openErr } = await supabaseAdmin
      .from("availability_slots")
      .select("id, starts_at, ends_at, location, buffer_minutes, is_duo, is_content_shoot, duo_partner, is_hidden")
      .eq("status", "open")
      .lt("starts_at", endsAt.toISOString())
      .gt("ends_at", startsAt.toISOString());
    if (openErr) throw new Error(openErr.message);
    for (const s of openOverlaps ?? []) {
      const leftKeep = new Date(s.starts_at) < startsAt;
      const rightKeep = new Date(s.ends_at) > endsAt;
      if (leftKeep && rightKeep) {
        const { error: updErr } = await supabaseAdmin.from("availability_slots").update({ ends_at: startsAt.toISOString() }).eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
        const { error: insErr } = await supabaseAdmin.from("availability_slots").insert({
          starts_at: endsAt.toISOString(),
          ends_at: s.ends_at,
          location: s.location,
          status: "open",
          buffer_minutes: s.buffer_minutes ?? 30,
          is_duo: s.is_duo ?? false,
          is_content_shoot: s.is_content_shoot ?? false,
          duo_partner: s.is_duo ? s.duo_partner ?? null : null,
          is_hidden: s.is_hidden ?? false,
        });
        if (insErr) throw new Error(insErr.message);
        const { carryManualBooked } = await import("./slot-manual-booked.functions");
        await carryManualBooked(s.id, endsAt.toISOString(), s.ends_at);
      } else if (leftKeep) {
        const { error: updErr } = await supabaseAdmin.from("availability_slots").update({ ends_at: startsAt.toISOString() }).eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
      } else if (rightKeep) {
        const { error: updErr } = await supabaseAdmin.from("availability_slots").update({ starts_at: endsAt.toISOString() }).eq("id", s.id);
        if (updErr) throw new Error(updErr.message);
      } else {
        const { error: delErr } = await supabaseAdmin.from("availability_slots").delete().eq("id", s.id);
        if (delErr) throw new Error(delErr.message);
      }
    }

    // Ein gemeinsames, verstecktes und gebuchtes Zeitfenster.
    const { data: slot, error: slotErr } = await supabaseAdmin
      .from("availability_slots")
      .insert({
        starts_at: data.starts_at,
        ends_at: data.ends_at,
        location: data.location,
        status: "booked",
        is_hidden: true,
        is_duo: false,
        is_content_shoot: false,
        duo_partner: null,
      })
      .select("id")
      .single();
    if (slotErr || !slot) throw new Error(slotErr?.message ?? "Termin konnte nicht angelegt werden.");

    await supabaseAdmin.from("availability_slot_admin_meta").insert({
      slot_id: slot.id,
      internal_note: `Bi-Session: ${g1.guest_name} + ${g2.guest_name}`,
      created_by: context.userId,
    });

    const rows = data.guests.map((g, index) => {
      const other = data.guests[1 - index];
      const exempt = g.deposit_exemption_reason;
      const deposit = exempt ? 0 : g.deposit_amount;
      const contact = g.guest_contact?.trim() ?? "";
      const message = [
        data.source ? `Quelle: ${data.source}` : null,
        contact ? `Kontakt: ${contact}` : null,
        `—\nBi-Session zusammen mit ${other.guest_name}. Manuell durch Admin eingetragen.`,
      ].filter(Boolean).join("\n\n").slice(0, 2000);
      const adminNote = [
        biSessionLine(other.guest_name),
        g.note ? `Weitere Notiz:\n${g.note}` : null,
        g.onsite_method ? `Vor Ort Zahlungsmethode: ${g.onsite_method}` : null,
      ].filter(Boolean).join("\n\n");
      return {
        slot_id: slot.id,
        guest_name: g.guest_name,
        guest_email: g.guest_email?.trim() || `manuell+${crypto.randomUUID().slice(0, 8)}@intern.local`,
        duration: `${durationMinutes} Minuten`,
        duration_minutes: durationMinutes,
        requested_start: data.starts_at,
        message,
        status: "confirmed",
        admin_note: adminNote,
        anzahlung: deposit,
        anzahlung_method: exempt ? g.onsite_method : g.deposit_method,
        anzahlung_paid: !exempt && deposit > 0,
        anzahlung_paid_at: !exempt && deposit > 0 && g.deposit_paid_at ? `${g.deposit_paid_at}T12:00:00.000Z` : null,
        deposit_exemption_reason: exempt,
        bar: g.total_amount - deposit,
        cash_received_at: null,
        fully_paid: !exempt && g.total_amount === deposit,
      };
    });

    const { data: created, error: bookingErr } = await supabaseAdmin.from("bookings").insert(rows as any).select("id");
    if (bookingErr) {
      await supabaseAdmin.from("availability_slots").delete().eq("id", slot.id);
      throw new Error(bookingErr.message);
    }
    const bookingIds = (created ?? []).map((row) => row.id);
    const { saveCustomerLanguage } = await import("./customer-language.server");
    const { saveContactWay } = await import("./customer-contact.server");
    for (const [index, g] of data.guests.entries()) {
      // Der Termin steht schon: An der Sprache darf das Speichern nicht mehr scheitern.
      if (g.language) await saveCustomerLanguage(supabaseAdmin as any, rows[index]!.guest_email, g.language).catch((e) => console.error(e));
      if (g.contact_way) await saveContactWay(supabaseAdmin as any, { phone: g.guest_contact, email: rows[index]!.guest_email }, g.contact_way).catch((e) => console.error(e));
    }
    const { sendCountdownMail } = await import("./countdown-mail.server");
    for (const id of bookingIds) await sendCountdownMail(supabaseAdmin, id);
    return { ok: true, slot_id: slot.id, booking_ids: bookingIds };
  });
