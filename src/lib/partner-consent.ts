// Einwilligung bei Duo-Terminen mit Jolie Berrie (Wunsch der Chefin, 23.12.2026):
// Nur bei Jolie bekommen beide Damen die Angaben des Kunden. Bei Einzelterminen und
// anderen Kolleginnen gibt es kein Häkchen. Der Nachweis steht als eigene Zeile oben
// in der Buchungsnachricht.
import { PARTNER_KEYWORD, PARTNER_NAME } from "./partner-sync";

export const isPartnerDuo = (isDuo: boolean | null | undefined, partner: string | null | undefined) =>
  Boolean(isDuo) && Boolean(partner?.toLowerCase().includes(PARTNER_KEYWORD));

export const PARTNER_CONSENT_TEXT = {
  de: `Ich bin damit einverstanden, dass meine Angaben zu dieser Duo-Session (Name, Kontakt, Vorlieben, Tabus, Safeword und Hinweise zur Gesundheit) auch an ${PARTNER_NAME} gehen, damit wir uns beide vorbereiten können. Das kann ich jederzeit widerrufen.`,
  en: `I agree that my details for this duo session (name, contact, preferences, taboos, safeword and health information) are also shared with ${PARTNER_NAME} so that we can both prepare. I can withdraw this consent at any time.`,
} as const;

export const PARTNER_CONSENT_LINE = `Einwilligung: Angaben dürfen an ${PARTNER_NAME} weitergegeben werden (Häkchen gesetzt).`;
