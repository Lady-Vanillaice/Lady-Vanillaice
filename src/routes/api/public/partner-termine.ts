import { createFileRoute } from "@tanstack/react-router";
import { createHash, timingSafeEqual } from "node:crypto";
import { partnerAppointmentSchema } from "@/lib/partner-api.schema";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** Nur Jolies Server mit persönlichem Schlüssel („Authorization: Bearer …“). */
async function authorized(request: Request) {
  const { partnerApiKey } = await import("@/lib/partner-sync.server");
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return token.length > 0 && timingSafeEqual(hash(token), hash(await partnerApiKey()));
}

export const Route = createFileRoute("/api/public/partner-termine")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          if (!(await authorized(request))) return json({ ok: false, fehler: "Schlüssel ungültig" }, 401);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { listPartnerAppointments } = await import("@/lib/partner-api.server");
          const { listOwnSinglesForPartner } = await import("@/lib/partner-singles.server");
          const [termine, single_zeiten] = await Promise.all([listPartnerAppointments(supabaseAdmin), listOwnSinglesForPartner(supabaseAdmin)]);
          // Nur die Anzahl ins Protokoll, nie Kundendaten.
          console.log(`[partner-termine] GET ok, ${termine.length} Termine, ${termine.filter((t) => t.safeword).length} mit Safeword, ${termine.filter((t) => t.tabus).length} mit Tabus, ${termine.filter((t) => t.name).length} mit Name, ${single_zeiten.length} Single-Zeiten`);
          return json({ ok: true, termine, single_zeiten });
        } catch (error) {
          console.error("[partner-termine] GET", error instanceof Error ? error.message : "Fehler");
          return json({ ok: false, fehler: "Interner Fehler" }, 500);
        }
      },
      POST: async ({ request }) => {
        try {
          if (!(await authorized(request))) return json({ ok: false, fehler: "Schlüssel ungültig" }, 401);
          const raw = await request.text();
          if (raw.length > 20_000) return json({ ok: false, fehler: "Zu viele Daten" }, 413);
          let body: unknown;
          try { body = JSON.parse(raw); } catch { return json({ ok: false, fehler: "Kein gültiges JSON" }, 400); }
          const parsed = partnerAppointmentSchema.safeParse(body);
          if (!parsed.success) {
            return json({ ok: false, fehler: "Angaben ungültig", felder: parsed.error.issues.map((i) => i.path.join(".")) }, 400);
          }
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { receivePartnerAppointment } = await import("@/lib/partner-api.server");
          const result = await receivePartnerAppointment(supabaseAdmin, parsed.data);
          console.log(`[partner-termine] POST ok, ${result.ergebnis}${"name_fehlt" in result && result.name_fehlt ? ", Name fehlt" : ""}`);
          return json({ ok: true, ...result });
        } catch (error) {
          console.error("[partner-termine] POST", error instanceof Error ? error.message : "Fehler");
          return json({ ok: false, fehler: "Interner Fehler" }, 500);
        }
      },
    },
  },
});
