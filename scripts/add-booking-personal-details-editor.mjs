import { readFileSync, writeFileSync } from "node:fs";
const bookingPath = "src/lib/booking.functions.ts";
let booking = readFileSync(bookingPath, "utf8");
if (!booking.includes("export const updateBookingPersonalDetails")) {
  const marker = 'export const updateBookingNote = createServerFn({ method: "POST" })';
  const insert = `
export const updateBookingPersonalDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    preferences: z.string().trim().max(2000).optional().nullable(),
    taboos: z.string().trim().max(2000).optional().nullable(),
    health_notes: z.string().trim().max(2000).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.supabase, context.userId);
    const { data: current, error: fetchError } = await context.supabase.from("bookings").select("message").eq("id", data.id).maybeSingle();
    if (fetchError) throw new Error(fetchError.message);
    if (!current) throw new Error("Buchung nicht gefunden.");
    const stripSection = (value: string, heading: string) => value.replace(
      new RegExp("(?:^|\\\\n\\\\n)" + heading + ":\\\\n[\\\\s\\\\S]*?(?=\\\\n\\\\n(?:Vorlieben & Wünsche|Tabus & Grenzen|Gesundheitliche Hinweise|—)|$)", "g"), ""
    );
    let base = current.message ?? "";
    for (const heading of ["Vorlieben & Wünsche", "Tabus & Grenzen", "Gesundheitliche Hinweise"]) base = stripSection(base, heading);
    base = base.replace(/\\n{3,}/g, "\\n\\n").trim();
    const sections = [
      data.preferences ? "Vorlieben & Wünsche:\\n" + data.preferences : null,
      data.taboos ? "Tabus & Grenzen:\\n" + data.taboos : null,
      data.health_notes ? "Gesundheitliche Hinweise:\\n" + data.health_notes : null,
    ].filter(Boolean);
    const manualMarker = "—\\nManuell durch Admin eingetragen.";
    const markerIndex = base.indexOf(manualMarker);
    const beforeMarker = markerIndex >= 0 ? base.slice(0, markerIndex).trim() : base;
    const afterMarker = markerIndex >= 0 ? manualMarker : "";
    const message = [beforeMarker, ...sections, afterMarker].filter(Boolean).join("\\n\\n").slice(0, 2000);
    const { error } = await context.supabase.from("bookings").update({ message }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

`;
  if (!booking.includes(marker)) throw new Error("updateBookingNote marker missing");
  booking = booking.replace(marker, insert + marker);
  writeFileSync(bookingPath, booking);
}
// Die Seite admin.buchung.$id.tsx enthält diese Änderungen seit 27.12.2026 direkt im Quelltext.
console.log("Booking personal details function applied.");
