/**
 * Kunden ohne E-Mail bekommen den Countdown-Link nicht automatisch. Diese Liste sagt,
 * wem sie ihn noch per WhatsApp schicken muss (Startseite im Admin und Handy-Mitteilung).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { appointmentUrl, bookingStart, ensureAppointmentPage, linkSent } from "./appointment-page.server";
import { berlinDayKey } from "./berlin-day";
import type { CustomerLanguage } from "./customer-language";
import { customerLanguage } from "./customer-language.server";
import { countdownWhatsappText, isFixedUpcoming, isFromJolie, realEmail, whatsappNumber } from "./countdown-share";

export type CountdownTodo = { id: string; guestName: string; start: string; phone: string; shareText: string; lang: CustomerLanguage };

export async function listCountdownTodos(db: SupabaseClient): Promise<CountdownTodo[]> {
  const { data, error } = await db
    .from("bookings")
    .select("id, guest_name, guest_email, guest_phone, message, admin_note, status, requested_start, duration, anzahlung, anzahlung_paid, deposit_exemption_reason")
    .eq("status", "confirmed")
    .gt("requested_start", new Date().toISOString())
    .order("requested_start", { ascending: true })
    .limit(300);
  if (error) throw new Error(error.message);
  const open = (data ?? []).filter((b: any) => !realEmail(b.guest_email) && isFixedUpcoming(b) && !isFromJolie(b));
  const todos = await Promise.all(open.map(async (b: any): Promise<CountdownTodo | null> => {
    const page = await ensureAppointmentPage(db, b.id);
    const start = bookingStart(b)!;
    if (linkSent(page, start)) return null;
    const guestName = String(b.guest_name ?? "");
    const lang = (await customerLanguage(db, b.guest_email)) ?? "de";
    return {
      id: b.id, guestName, start, lang,
      phone: whatsappNumber(b.guest_phone, b.message),
      shareText: countdownWhatsappText(guestName, start, true, appointmentUrl(page.token), lang),
    };
  }));
  return todos.filter((t): t is CountdownTodo => Boolean(t));
}

/** Einmal am Tag ab 10 Uhr aufs Handy, solange noch ein Link fehlt. */
export async function sendCountdownTodoPush(db: any, now = new Date()): Promise<{ sent: number }> {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Berlin" }).format(now));
  if (hour < 10) return { sent: 0 };
  const slug = `countdown-todo-push:${berlinDayKey(now)}`;
  const { data: marker, error: markerError } = await db.from("site_content").select("slug").eq("slug", slug).maybeSingle();
  if (markerError) throw new Error(markerError.message);
  if (marker) return { sent: 0 };
  const todos = await listCountdownTodos(db);
  // Merker zuerst: lieber eine Mitteilung zu wenig als alle 10 Minuten dieselbe.
  const { error } = await db.from("site_content").upsert({ slug, body: now.toISOString(), updated_at: now.toISOString() });
  if (error) throw new Error(error.message);
  if (!todos.length) return { sent: 0 };
  const { sendAdminPush } = await import("./push-notifications.server");
  const names = todos.slice(0, 3).map((t) => t.guestName).join(", ");
  await sendAdminPush({
    title: "Countdown-Link per WhatsApp schicken",
    body: `${names}${todos.length > 3 ? ` und ${todos.length - 3} weitere` : ""} · Text ist fertig, hier antippen`,
    url: "/admin",
    tag: slug,
  });
  return { sent: 1 };
}
