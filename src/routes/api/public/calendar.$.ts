import { createFileRoute } from "@tanstack/react-router";
import { realLocation } from "@/lib/slot-location";
import { timingSafeEqual } from "node:crypto";
import { parseSessionType } from "@/lib/session-type";
import { calendarEventText } from "@/lib/calendar-event-text";
import { isAwaitingConfirmation, PARTNER_KEYWORD, berlinDay } from "@/lib/partner-sync";

const OPTIONAL_DUO_PREFIX = "OPTIONAL_DUO::";
const SINGLE_COLOR = "#D0021B"; // rot
const DUO_COLOR = "#F5A623"; // orange

/**
 * Single oder Duo pro Buchung – genau wie im Terminplan:
 * zuerst die Session-Art in der Admin-Notiz, sonst die Art des Zeitfensters.
 */
function bookingSessionType(
  b: { admin_note?: string | null },
  slot: { is_duo?: boolean | null; duo_partner?: string | null } | null | undefined,
) {
  const fromNote = parseSessionType(b.admin_note);
  if (fromNote) return fromNote;
  return { isDuo: Boolean(slot?.is_duo), partner: slot?.is_duo ? slot?.duo_partner ?? null : null };
}

function safeEq(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function fmt(dt: Date) {
  return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function fold(line: string) {
  // RFC5545: höchstens 75 Bytes pro Zeile, danach CRLF + Leerzeichen.
  // Zeichenweise zählen, damit Umlaute und Smileys nie zerschnitten werden.
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 73) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

export const Route = createFileRoute("/api/public/calendar/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const expected = process.env.CALENDAR_FEED_TOKEN;
        if (!expected) return new Response("Not configured", { status: 500 });
        const rawToken =
          (params as Record<string, string>)._splat ??
          (params as Record<string, string>).splat ??
          (params as Record<string, string>).token ??
          "";
        // Varianten: <token>.ics (alle), <token>/single.ics (nur Single), <token>/duo.ics (nur Duo).
        // Apple Kalender kann Farben nur pro Kalender, deshalb zwei getrennte Abos.
        const withoutExt = rawToken.endsWith(".ics") ? rawToken.slice(0, -4) : rawToken;
        const variantMatch = withoutExt.match(/^(.*)\/(single|duo|partner)$/i);
        const token = variantMatch ? variantMatch[1] : withoutExt;
        const variant = (variantMatch?.[2]?.toLowerCase() ?? "all") as "all" | "single" | "duo" | "partner";
        // <eigener Schlüssel>/partner.ics: nur Duo-Termine mit Jolie, ohne Kundendaten.
        const { partnerFeedToken } = await import("@/lib/partner-sync.server");
        const requiredToken = variant === "partner" ? await partnerFeedToken() : expected;
        if (!safeEq(token, requiredToken)) {
          return new Response("Not found", { status: 404 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Confirmed bookings with slot info
        const { data: bookings, error } = await supabaseAdmin
          .from("bookings")
          .select(
            "id, guest_name, guest_email, guest_phone, duration, message, admin_note, confirmation_note, anzahlung, anzahlung_paid, anzahlung_method, bar, requested_start, duration_minutes, created_at, updated_at, slot_id, availability_slots(starts_at, ends_at, location, is_duo, is_content_shoot, duo_partner)"
          )
          .eq("status", "confirmed")
          .order("requested_start", { ascending: true });

        if (error) {
          console.error("[calendar-feed] bookings error", error);
          return new Response("Error", { status: 500 });
        }

        const hiddenDuoNames = variant === "partner"
          ? await (await import("@/lib/hidden-duo-names.server")).loadHiddenDuoNames()
          : {};

        // Jolie bekommt über ihren Link keine Kundendaten.
        const customerInfo = variant === "partner"
          ? null
          : await (await import("@/lib/calendar-history.server")).loadCalendarCustomerInfo();

        const lines: string[] = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Lady Vanillaice//Bookings//DE",
          "CALSCALE:GREGORIAN",
          "METHOD:PUBLISH",
          variant === "single"
            ? "X-WR-CALNAME:Lady Vanillaice — Single"
            : variant === "duo"
            ? "X-WR-CALNAME:Lady Vanillaice — Duo"
            : variant === "partner"
            ? "X-WR-CALNAME:Duo-Termine mit Lady Vanillaice"
            : "X-WR-CALNAME:Lady Vanillaice — Buchungen",
          "X-WR-TIMEZONE:Europe/Berlin",
        ];
        if (variant === "single" || variant === "duo") {
          const color = variant === "single" ? SINGLE_COLOR : DUO_COLOR;
          lines.push(`X-APPLE-CALENDAR-COLOR:${color}`);
          lines.push(`COLOR:${variant === "single" ? "red" : "orange"}`);
        }

        for (const b of bookings ?? []) {
          const slot = Array.isArray(b.availability_slots) ? b.availability_slots[0] : b.availability_slots;
          const start = b.requested_start ?? slot?.starts_at;
          if (!start) continue;
          const startDate = new Date(start);
          const endDate = b.duration_minutes
            ? new Date(startDate.getTime() + b.duration_minutes * 60_000)
            : slot?.ends_at
            ? new Date(slot.ends_at)
            : new Date(startDate.getTime() + 60 * 60_000);

          const location = realLocation(slot?.location) ?? "";
          const sessionType = bookingSessionType(b, slot);
          if (variant === "single" && sessionType.isDuo) continue;
          if (variant === "duo" && !sessionType.isDuo) continue;
          if (variant === "partner") {
            if (!sessionType.isDuo || endDate.getTime() < Date.now() - 24 * 60 * 60_000) continue;
            const partner = sessionType.partner?.replace(OPTIONAL_DUO_PREFIX, "").trim() || hiddenDuoNames[berlinDay(startDate.getTime())] || "";
            if (!partner.toLowerCase().includes(PARTNER_KEYWORD)) continue;
          }
          const tags: string[] = [];
          if (sessionType.isDuo) tags.push(`Duo${sessionType.partner ? ` mit ${sessionType.partner.replace(OPTIONAL_DUO_PREFIX, "")}` : ""}`);
          else tags.push("Single");
          if (slot?.is_content_shoot) tags.push("Content");
          if (isAwaitingConfirmation(b.admin_note)) tags.push("noch bestätigen");

          const title = variant === "partner" ? "Duo-Session mit Lady Vanillaice" : `${b.guest_name ?? "Buchung"}${tags.length ? ` · ${tags.join(" · ")}` : ""}`;
          const description = customerInfo ? calendarEventText(b, customerInfo.get(b.id)) : "";

          lines.push("BEGIN:VEVENT");
          lines.push(fold(`UID:booking-${b.id}@lady-vanillaice.com`));
          lines.push(`DTSTAMP:${fmt(new Date(b.updated_at ?? b.created_at ?? Date.now()))}`);
          lines.push(`DTSTART:${fmt(startDate)}`);
          lines.push(`DTEND:${fmt(endDate)}`);
          lines.push(fold(`SUMMARY:${esc(title)}`));
          if (location) lines.push(fold(`LOCATION:${esc(location)}`));
          if (description) lines.push(fold(`DESCRIPTION:${esc(description)}`));
          lines.push(`COLOR:${sessionType.isDuo ? "orange" : "red"}`);
          lines.push("STATUS:CONFIRMED");
          lines.push("TRANSP:OPAQUE");
          lines.push("END:VEVENT");
        }

        // Jolies eigene Termine an gemeinsamen Tagen, damit die Chefin sieht, wann sie frei für einen Single ist.
        if (variant === "all" || variant === "duo") {
          try {
            const { loadPartnerSingles } = await import("@/lib/partner-singles.server");
            for (const item of await loadPartnerSingles(supabaseAdmin)) {
              lines.push("BEGIN:VEVENT");
              lines.push(`UID:jolie-single-${item.startMs}@lady-vanillaice.com`);
              lines.push(`DTSTAMP:${fmt(new Date())}`);
              lines.push(`DTSTART:${fmt(new Date(item.startMs))}`);
              lines.push(`DTEND:${fmt(new Date(item.endMs))}`);
              lines.push(fold(`SUMMARY:${esc(`Jolie: ${item.sicher ? "Single-Termin" : "eigener Termin"}${item.frei ? " · du bist frei" : ""}`)}`));
              lines.push(fold(`DESCRIPTION:${esc(`${item.frei ? "Du kannst dir in dieser Zeit selbst einen Single-Termin eintragen." : "Du hast in dieser Zeit selbst einen Termin."}${item.sicher ? "" : "\nVermutlich Single, Jolies Seite hat die Art nicht mitgeschickt."}`)}`));
              lines.push("STATUS:CONFIRMED");
              lines.push("TRANSP:TRANSPARENT");
              lines.push("END:VEVENT");
            }
          } catch (error) {
            // Die eigenen Termine müssen immer laden.
            console.error("[calendar-feed] Jolies Termine", error instanceof Error ? error.message : error);
          }
        }

        lines.push("END:VCALENDAR");
        const body = lines.join("\r\n") + "\r\n";

        return new Response(body, {
          status: 200,
          headers: {
            "content-type": "text/calendar; charset=utf-8",
            "cache-control": "private, max-age=300",
          },
        });
      },
    },
  },
});
