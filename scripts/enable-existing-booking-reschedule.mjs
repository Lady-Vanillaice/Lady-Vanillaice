import fs from "node:fs";

// Prüft vor jedem Build, dass der Termin-Editor auf der Buchungsseite da ist.
// Die Seite admin.buchung.$id.tsx enthält diese Änderungen seit 27.12.2026 direkt im Quelltext.
const source = fs.readFileSync("src/routes/_authenticated/admin.buchung.$id.tsx", "utf8");
if (!source.includes('id="admin-schedule-editor"')) {
  throw new Error("[reschedule] build verification failed: schedule editor anchor is missing");
}
console.log("[reschedule] verified: schedule editor is in the source passed to Vite.");
