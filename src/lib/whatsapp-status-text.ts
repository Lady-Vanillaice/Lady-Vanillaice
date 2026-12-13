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
  "👑 Deine Herrin hat entschieden: Du buchst. Jetzt. 🖤",
  "🔥 Auf die Knie! Lady Vanilla Ice hat noch Zeit für dich. 🔥",
  "⛓️ Gehorsam beginnt mit einer Buchung. ⛓️",
  "😈 Genug geträumt. Jetzt wird gebucht.",
  "🖤 Lady Vanilla Ice ruft. Du gehorchst. 🖤",
  "❄️ Eiskalt. Elegant. Unausweichlich. Und du wirst buchen.",
  "👠 Ich habe Zeit für dich. Die Frage ist: Hast du den Mut? 😏",
  "💋 Du weißt genau, wo dein Platz ist: zu meinen Füßen. 👑",
];

const OUTROS = [
  "⏳ Wer zögert, verliert. Buch jetzt 👉 lady-vanillaice.com",
  "Ich warte nicht ewig. 😈 Buchen: lady-vanillaice.com",
  "Schnell sein lohnt sich. 💋 lady-vanillaice.com",
  "Freie Plätze sind schnell weg 🏃‍♂️💨 lady-vanillaice.com",
  "👉 Termin sichern auf lady-vanillaice.com ❄️",
  "Nicht fragen. Buchen. 👠 lady-vanillaice.com",
  "Gehorche und buche 👉 lady-vanillaice.com 🖤",
  "Dein Termin wartet. Ich nicht. 😏 lady-vanillaice.com",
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
    lines.push("", `👯‍♀️ Doppelte Strenge: Duo mit ${list}. 😈😈`);
  }
  lines.push("", OUTROS[v]);
  return lines.join("\n");
}
