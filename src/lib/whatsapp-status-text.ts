// Begleittext für den WhatsApp-Status beim Teilen des Kalenderbilds.
// Dominant, mit Smileys, ohne Zeitfenster; Duo-Namen optional.

export type StatusTextSlot = {
  starts_at: string;
  ends_at: string;
  is_duo?: boolean | null;
  duo_partner?: string | null;
  is_content_shoot?: boolean | null;
};

const INTROS = [
  "Ein paar Termine sind noch frei… 😏👑",
  "Na, Lust auf eine Session mit mir? 😈",
  "Ich hätte da noch etwas Zeit für dich. 🖤",
  "Neue Termine, neue Möglichkeiten… 💋",
  "Wer traut sich? Ein paar Plätze sind noch offen. 😉",
  "Dein Platz zu meinen Füßen ist noch frei. 👠",
  "Kleine Erinnerung: Ich vermisse meine Sklaven. 😏",
  "Zeit, mal wieder brav zu sein? 😇😈",
];

const OUTROS = [
  "Schreib mir oder buch direkt 👉 lady-vanillaice.com",
  "Alle Infos und Buchung auf lady-vanillaice.com ✨",
  "Termin sichern 👉 lady-vanillaice.com 🖤",
  "Ich freu mich auf dich 💋 lady-vanillaice.com",
  "Nicht zu lange warten 😉 lady-vanillaice.com",
  "Buchen kannst du hier 👉 lady-vanillaice.com",
  "Wer zuerst kommt… 😏 lady-vanillaice.com",
  "Bis bald 😈 lady-vanillaice.com",
];

export const STATUS_TEXT_VARIANTS = INTROS.length;

// Nur ein dominanter Buchungsaufruf, keine Tage/Uhrzeiten (Wunsch 13.12.2026).
// Duo-Namen der Auswahl kommen als eigene Zeile dazu.
export function buildWhatsappStatusText(
  slots: StatusTextSlot[],
  names: Record<string, string>,
  variant: number,
): string {
  const v = ((variant % INTROS.length) + INTROS.length) % INTROS.length;
  const duoNames: string[] = [];
  for (const slot of [...slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    if (!slot.is_duo) continue;
    const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(slot.starts_at));
    const name = names[dayKey]?.trim();
    if (name && !duoNames.includes(name)) duoNames.push(name);
  }
  const lines: string[] = [INTROS[v]];
  if (duoNames.length) {
    const list = duoNames.length === 1 ? duoNames[0] : `${duoNames.slice(0, -1).join(", ")} und ${duoNames[duoNames.length - 1]}`;
    lines.push("", `👯‍♀️ Diesmal auch im Duo mit ${list} 😈😈`);
  }
  lines.push("", OUTROS[v]);
  return lines.join("\n");
}
