// Prüft bei jedem Build den Termin-Abgleich mit Jolie Berrie (nur mit erfundenen Daten,
// ohne Datenbank). Schlägt etwas fehl, bricht der Build ab und die alte Version bleibt online.
// Bitte nicht entfernen, sondern den Abgleich reparieren.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const stubs = {
  "hidden-duo-names.server": "export const loadHiddenDuoNames = async () => ({});",
  "push-notifications.server": "export const sendAdminPush = async (p) => { (globalThis.__jolieTestPush ??= []).push(p); };",
};
const nameOf = (id) => Object.keys(stubs).find((name) => id.replace(/\.ts$/, "").endsWith(`/${name}`));

const { module } = await runnerImport(`${root}scripts/jolie-abgleich.test.ts`, {
  root,
  configFile: false,
  logLevel: "error",
  resolve: { alias: { "@": `${root}src` } },
  plugins: [{
    name: "jolie-test-stubs",
    enforce: "pre",
    resolveId: (id) => (nameOf(id) ? `\0stub:${nameOf(id)}` : null),
    load: (id) => (id.startsWith("\0stub:") ? stubs[id.slice(6)] : null),
  }],
});
const { failed } = module;
// Das Häkchen zur Weitergabe an Jolie muss in beiden Buchungsformularen bleiben.
for (const file of ["kalender", "buchung"]) {
  const source = readFileSync(`${root}src/routes/${file}.tsx`, "utf8");
  if (!source.includes('name="partner_consent"') || !source.includes("PARTNER_CONSENT_LINE")) failed.push(`Häkchen für Duo-Termine fehlt in ${file}.tsx`);
}
if (failed.length) {
  console.error(`\nAbgleich mit Jolie: ${failed.length} Prüfung(en) fehlgeschlagen:\n- ${failed.join("\n- ")}\n`);
  process.exit(1);
}
console.log("✓ Abgleich mit Jolie geprüft");
process.exit(0);
