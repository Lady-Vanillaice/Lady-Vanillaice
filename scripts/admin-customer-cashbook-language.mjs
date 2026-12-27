import fs from "node:fs";

function apply(path, before, after, label) {
  let source = fs.readFileSync(path, "utf8");
  if (source.includes(after)) return;
  if (!source.includes(before)) {
    console.warn(`[admin-language] skipped ${label}: target not found in ${path}`);
    return;
  }
  source = source.replace(before, after);
  fs.writeFileSync(path, source);
  console.log(`[admin-language] applied ${label}`);
}

const bookingFns = "src/lib/booking.functions.ts";
apply(
  bookingFns,
  `export const updateBookingNote = createServerFn({ method: "POST" })`,
  `export const updateBookingGuestName = createServerFn({ method: "POST" })\n  .middleware([requireSupabaseAuth])\n  .inputValidator((d) => z.object({ id: z.string().uuid(), guest_name: z.string().trim().min(1).max(120) }).parse(d))\n  .handler(async ({ data, context }) => {\n    await ensureAdmin(context.supabase, context.userId);\n    const { data: beforeRename } = await context.supabase.from("bookings").select("guest_name").eq("id", data.id).maybeSingle();\n    const { error } = await context.supabase.from("bookings").update({ guest_name: data.guest_name.trim() }).eq("id", data.id);\n    if (error) throw new Error(error.message);\n    // Echter Name eingetragen: Vorlieben & Tabus beim bestehenden Kunden ergänzen.\n    await rememberProfileAfterRename(context.supabase, data.id, beforeRename?.guest_name ?? null);\n    return { ok: true };\n  });\n\nexport const updateBookingNote = createServerFn({ method: "POST" })`,
  "editable customer name server function",
);

// Die Seite admin.buchung.$id.tsx enthält diese Änderungen seit 27.12.2026 direkt im Quelltext.

const cashbook = "src/routes/_authenticated/admin.kassenbuch.tsx";
apply(
  cashbook,
  `  const completedIncomeEntries = incomeEntries.filter(e => e.status === "completed" || e.status === "cancelled");`,
  `  const completedIncomeEntries = incomeEntries\n    .filter(e => e.status === "completed" || e.status === "cancelled")\n    .sort((a, b) => {\n      const aKey = \`${'${a.termin_datum}'}T${'${a.termin_start ?? "00:00:00"}'}\`;\n      const bKey = \`${'${b.termin_datum}'}T${'${b.termin_start ?? "00:00:00"}'}\`;\n      return bKey.localeCompare(aKey);\n    });`,
  "past appointments newest first",
);


const calendar = "src/routes/kalender.tsx";
apply(calendar, `          marketing_consent: vars.marketingConsent,\n        },`, `          marketing_consent: vars.marketingConsent,\n          preferred_language: lang,\n        },`, "calendar language");

const bookingPage = "src/routes/buchung.tsx";
apply(bookingPage, `import { useTr } from "@/i18n";`, `import { useTr, useLang } from "@/i18n";`, "booking page language import");
apply(bookingPage, `  const tr = useTr();\n`, `  const tr = useTr();\n  const { lang } = useLang();\n`, "booking page language hook");
apply(bookingPage, `age_confirmed: true, marketing_consent: marketingConsent } });`, `age_confirmed: true, marketing_consent: marketingConsent, preferred_language: lang } });`, "booking page language submit");
