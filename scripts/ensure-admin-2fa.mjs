// Stellt sicher, dass jede angemeldete Server-Funktion den 2-Faktor-Code verlangt.
// auth-middleware.ts wird von Lovable automatisch erzeugt und kann überschrieben werden –
// dieses Skript baut die Prüfung beim Build immer wieder ein.
import { readFileSync, writeFileSync } from "node:fs";

const path = "src/integrations/supabase/auth-middleware.ts";
let text = readFileSync(path, "utf8");
const marker = "ADMIN_2FA_CHECK";
if (!text.includes(marker)) {
  const anchor = "    return next({\n      context: {\n        supabase,";
  if (!text.includes(anchor)) throw new Error("ensure-admin-2fa: Einfügestelle in auth-middleware.ts nicht gefunden");
  const check = `    // ${marker} (eingefügt von scripts/ensure-admin-2fa.mjs): 2-Faktor-Code ist Pflicht.
    {
      const { hasValid2fa } = await import('@/lib/admin-2fa.server');
      if (!(await hasValid2fa(String(data.claims.sub)))) {
        throw new Error('2FA_REQUIRED: Bitte zuerst den Code aus deiner E-Mail eingeben.');
      }
    }

`;
  text = text.replace(anchor, check + anchor);
  writeFileSync(path, text);
  console.log("Admin-2FA-Prüfung in auth-middleware.ts eingebaut.");
}
