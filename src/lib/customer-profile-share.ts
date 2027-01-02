/**
 * Vorlieben, Tabus und Safeword auf der Termin-Seite: was der Kunde sehen darf und was er ändern will.
 * Hier nur Text-Regeln, gespeichert wird in customer-profile-share.server.ts.
 */
import { readProfileSection } from "./remember-customer-profile";

export const SHARE_FIELDS = ["vorlieben", "tabus", "safeword"] as const;
export type ShareField = (typeof SHARE_FIELDS)[number];
export type ShareValues = Record<ShareField, string>;
export const SHARE_LABEL: Record<ShareField, string> = { vorlieben: "Vorlieben", tabus: "Tabus", safeword: "Safeword" };
export const SHARE_MAX: Record<ShareField, number> = { vorlieben: 2000, tabus: 2000, safeword: 100 };

const SECTION: Record<ShareField, string[]> = {
  vorlieben: ["Vorlieben & Wünsche", "Vorlieben"],
  tabus: ["Tabus & Grenzen", "Tabus"],
  safeword: ["Safeword"],
};

/** Zeilenenden vereinheitlichen und die Klammern der CRM-Blöcke entfernen, damit niemand die Notiz zerlegt. */
export const cleanShared = (value: string | null | undefined) =>
  (value ?? "").replace(/\r\n?/g, "\n").replace(/\[\[|\]\]/g, "").replace(/\n{3,}/g, "\n\n").trim();

/** „Neu aus Buchung (…):“ trennt Angaben aus mehreren Terminen. Jeder Teil wird einzeln geprüft. */
export const textParts = (value: string | null | undefined) =>
  (value ?? "").replace(/\r\n?/g, "\n").split(/\n\nNeu aus [^\n]*:\n/).map((part) => part.trim()).filter(Boolean);

/** Von ihr oder automatisch eingetragene Termine sind kein Text des Kunden. */
export const isOwnForm = (booking: { message?: string | null; admin_note?: string | null }) =>
  !/Manuell durch Admin|Automatisch (?:von|aus) Jolie|^Quelle:/m.test(booking.message ?? "") && !/Bi-Session mit:/.test(booking.admin_note ?? "");

export const formText = (message: string | null | undefined, field: ShareField) => readProfileSection(message, SECTION[field]);

/** Einen Abschnitt in der Buchung ersetzen, damit ein späterer Abgleich nicht die alten Angaben zurückholt. */
export function replaceFormSection(message: string, field: ShareField, value: string) {
  const text = value.replace(/\n{2,}/g, "\n").trim();
  const old = readProfileSection(message, SECTION[field]);
  const heading = SECTION[field][0];
  if (old) {
    const label = SECTION[field].map((l) => `${l}:`).find((l) => new RegExp(`(?:^|\\n)${l}\\s*\\n`, "i").test(message))!;
    const from = message.toLowerCase().search(new RegExp(`(?:^|\\n)${label.toLowerCase()}\\s*\\n`));
    const at = message.indexOf(old, from + label.length);
    const before = message.slice(0, from).trimEnd();
    const after = message.slice(at + old.length).trim();
    return [before, text ? `${heading}:\n${text}` : "", after].filter(Boolean).join("\n\n");
  }
  if (!text) return message;
  const marker = message.search(/(?:^|\n)—/);
  const before = (marker < 0 ? message : message.slice(0, marker)).trim();
  const after = marker < 0 ? "" : message.slice(marker).trim();
  return [before, `${heading}:\n${text}`, after].filter(Boolean).join("\n\n");
}
