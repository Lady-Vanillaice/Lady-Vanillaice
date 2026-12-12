// Begleittext für den WhatsApp-Status beim Teilen des Kalenderbilds.
// Dominant, mit Smileys, listet die offenen Zeitfenster und Duo-Namen.

export type StatusTextSlot = {
  starts_at: string;
  ends_at: string;
  is_duo?: boolean | null;
  duo_partner?: string | null;
  is_content_shoot?: boolean | null;
};

const INTROS = [
  "👑 Deine Herrin hat entschieden: Diese Zeitfenster sind noch frei. 🖤",
  "🔥 Auf die Knie! Lady Vanilla Ice hat noch Termine für dich. 🔥",
  "⛓️ Gehorsam beginnt mit einer Buchung. ⛓️",
  "😈 Genug geträumt. Jetzt wird gebucht.",
  "🖤 Lady Vanilla Ice ruft. Du gehorchst. 🖤",
  "❄️ Eiskalt. Elegant. Unausweichlich. Meine freien Termine:",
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

const MAX_DAYS = 7;

function berlinParts(value: string) {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const time = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }).format(date);
  const weekday = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "short" }).format(date);
  return { day, time, weekday };
}

export function buildWhatsappStatusText(
  slots: StatusTextSlot[],
  names: Record<string, string>,
  variant: number,
): string {
  const v = ((variant % INTROS.length) + INTROS.length) % INTROS.length;
  const byDay = new Map<string, { weekday: string; times: string[]; duo: boolean; flex: boolean; content: boolean }>();
  for (const slot of [...slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const start = berlinParts(slot.starts_at);
    const end = berlinParts(slot.ends_at);
    const entry = byDay.get(start.day) ?? { weekday: start.weekday, times: [], duo: false, flex: false, content: false };
    const range = `${start.time}–${end.time}`;
    if (!entry.times.includes(range)) entry.times.push(range);
    if (slot.is_duo) {
      if (slot.duo_partner?.startsWith("OPTIONAL_DUO::")) entry.flex = true;
      else entry.duo = true;
    }
    if (slot.is_content_shoot) entry.content = true;
    byDay.set(start.day, entry);
  }

  const lines: string[] = [INTROS[v], ""];
  const days = [...byDay.entries()];
  for (const [dayKey, entry] of days.slice(0, MAX_DAYS)) {
    const [, month, day] = dayKey.split("-");
    let line = `📅 ${entry.weekday.replace(".", "")}. ${day}.${month}. · ${entry.times.join(", ")} Uhr`;
    const name = names[dayKey]?.trim();
    if (entry.duo) line += name ? ` · 👯‍♀️ Duo mit ${name}` : " · 👯‍♀️ Duo";
    else if (entry.flex) line += name ? ` · 👯‍♀️ auch als Duo mit ${name}` : " · 👯‍♀️ auch als Duo";
    if (entry.content) line += " · 📸 Content";
    lines.push(line);
  }
  if (days.length > MAX_DAYS) lines.push(`… und ${days.length - MAX_DAYS} weitere Tage 🔥`);
  if (days.some(([dayKey, entry]) => (entry.duo || entry.flex) && names[dayKey]?.trim())) {
    lines.push("", "Doppelte Strenge, doppelter Genuss. 😈😈");
  }
  lines.push("", OUTROS[v]);
  return lines.join("\n");
}
