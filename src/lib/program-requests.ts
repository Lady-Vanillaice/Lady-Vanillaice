/** Anfragen für Keyholding und Langzeiterziehung – gemeinsame Helfer für Seite und Admin. */
import { KEYHOLDING_PACKAGES, KEYHOLDING_STUDIO, keyholdingEndDate } from "./keyholding";
import { whatsappNumber } from "./preparation";
import { firstName } from "./countdown-share";
import type { CustomerLanguage } from "./customer-language";

export type ProgramKind = "keyholding" | "langzeit";

export type ProgramPackage = { name: string; en: string; price: number | null; days?: number; months?: number };

/** Gleiche Preise wie auf der Seite /langzeiterziehung und im Kassenbuch-Formular. */
const LONGTERM_PACKAGES: ReadonlyArray<ProgramPackage> = [
  { name: "Basis", en: "Basis", price: 300, months: 1 },
  { name: "Intensiv", en: "Intensiv", price: 500, months: 1 },
  { name: "Premium", en: "Premium", price: 750, months: 1 },
];

export const PROGRAMS: Record<ProgramKind, {
  title: string;
  /** Name der Einnahme im Kassenbuch */
  studio: string;
  adminPath: "/admin/keyholding" | "/admin/langzeit";
  packages: ReadonlyArray<ProgramPackage>;
}> = {
  keyholding: { title: "Keyholding", studio: KEYHOLDING_STUDIO, adminPath: "/admin/keyholding", packages: KEYHOLDING_PACKAGES },
  langzeit: { title: "Langzeiterziehung", studio: "Langzeiterziehung", adminPath: "/admin/langzeit", packages: LONGTERM_PACKAGES },
};

const PROGRAM_EN: Record<ProgramKind, string> = { keyholding: "keyholding", langzeit: "long-term training" };

export const programSubject = (kind: ProgramKind, lang: CustomerLanguage) =>
  lang === "en" ? `Your ${PROGRAM_EN[kind]} request` : `Deine Anfrage: ${PROGRAMS[kind].title}`;

export const programPackage = (kind: ProgramKind, name: string | null | undefined) =>
  PROGRAMS[kind].packages.find((p) => p.name === name) ?? null;

/** Ende der Laufzeit ab Zahlungstag. Ohne Paket: 1 Monat. */
export const programEndDate = (isoDate: string, pkg: ProgramPackage | null) => keyholdingEndDate(isoDate, pkg ?? { months: 1 });

/** Notiz im Kassenbuch – gleiches Format wie im Kassenbuch-Formular (Laufzeit wird daraus gelesen). */
export function programCashbookNote(kind: ProgramKind, packageName: string | null, until: string) {
  const [y, m, d] = until.split("-");
  const prefix = kind === "keyholding" ? "Keyholding" : "Paket";
  return `${prefix} ${packageName ?? "Individuell"} · Laufzeit bis ${d}.${m}.${y}`;
}

export function programReplyText(kind: ProgramKind, name: string, packageName: string | null, lang: CustomerLanguage = "de") {
  const pkg = programPackage(kind, packageName);
  if (lang === "en") {
    const info = pkg ? ` (${pkg.en}${pkg.price != null ? `, ${pkg.price} €` : ""})` : "";
    return `Hello ${firstName(name)},\n\nthank you for your ${PROGRAM_EN[kind]} request${info}.\n\n`;
  }
  const details = pkg ? ` (${pkg.name}${pkg.price != null ? `, ${pkg.price} €` : ""})` : "";
  const topic = kind === "keyholding" ? "zum Keyholding" : "zur Langzeiterziehung";
  return `Hallo ${firstName(name)},\n\ndanke für deine Anfrage ${topic}${details}.\n\n`;
}

export const programWhatsappLink = (phone: string, text: string) =>
  `https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(text)}`;
