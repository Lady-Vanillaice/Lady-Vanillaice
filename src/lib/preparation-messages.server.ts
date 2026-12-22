/**
 * Trägt für jeden kommenden Nachrichten-Tag einer Vorbereitung automatisch
 * einen Text ein (privater Speicher, gleiche Datei wie die Langzeit-Aufgaben).
 * Von Hand geänderte Texte werden nie überschrieben.
 */
import { berlinDateKey, daysBetween, loadPrepClients, prepDates, prepIdeaKunde, type PrepClient } from "./preparation";
import { buildPrepMessage, type PrepProfile } from "./preparation-messages";
import { loadPrepRequests, paidRequestsAsClients } from "./preparation-requests.server";
import { ideaKey, readTaskIdeas, saveIdeasFile } from "./longterm-reminder.server";
import { readProfileSection } from "./remember-customer-profile";

const usedKey = (kunde: string) => `__usedprep__|${kunde.trim().toLowerCase()}`;
const metaKey = (bookingId: string, date: string) => `__prepauto__|${bookingId.toLowerCase()}|${date}`;

/** Merkt sich, was automatisch eingetragen wurde und wofür es gebaut war. */
type AutoMeta = { text: string; ids: string[]; basis: string };

function parseJson<T>(raw: string | undefined, fallback: T): T {
  try {
    return (JSON.parse(raw ?? "") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

async function loadAllClients(db: any): Promise<Array<PrepClient & { email: string | null }>> {
  const [bookings, requests] = await Promise.all([loadPrepClients(db), loadPrepRequests(db)]);
  const emails = new Map(requests.map((r) => [`anfrage-${r.id}`, r.email]));
  return [...bookings, ...paidRequestsAsClients(requests)].map((c) => ({ ...c, email: emails.get(c.bookingId) ?? null }));
}

/** Vorlieben und Tabus aus der Buchung und aus dem Kunden-Eintrag zusammen. */
async function loadPrepProfile(db: any, client: PrepClient & { email: string | null }): Promise<PrepProfile & { phone: string }> {
  let email = client.email?.trim() ?? "";
  let bookingText: string[] = [];
  if (client.source !== "anfrage") {
    const { data, error } = await db.from("bookings").select("guest_email, message, admin_note").eq("id", client.bookingId).maybeSingle();
    if (error) throw new Error(error.message);
    email = String(data?.guest_email ?? "").trim();
    bookingText = [String(data?.message ?? ""), String(data?.admin_note ?? "")];
  }
  const escapeLike = (value: string) => value.replace(/[%_\\]/g, "\\$&");
  const find = async (column: "email" | "pseudonym", value: string) => {
    const { data, error } = await db
      .from("customer_notes").select("id, vorlieben, tabus, phone").ilike(column, escapeLike(value))
      .order("updated_at", { ascending: false }).limit(5);
    // Lieber keinen Text als einen, der ein Tabu übersieht.
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{ id: string; vorlieben: string | null; tabus: string | null; phone: string | null }>;
  };
  const byEmail = email ? await find("email", email) : [];
  // Nur mit vollem Namen oder bei manuellen Terminen über den Namen suchen,
  // damit ein Pseudonym wie „Sklave“ nicht beim falschen Kunden landet.
  const nameIsSafe = client.kunde.trim().split(/\s+/).length >= 2 || /@intern\.local$/i.test(email);
  const byName = nameIsSafe ? await find("pseudonym", client.kunde.trim()) : [];
  const notes = [...byEmail, ...byName.filter((n) => !byEmail.some((e) => e.id === n.id))];
  const join = (values: Array<string | null>) => values.map((v) => v?.trim()).filter(Boolean).join("\n");
  return {
    vorlieben: join([...bookingText.map((t) => readProfileSection(t, ["Vorlieben & Wünsche", "Vorlieben"])), ...notes.map((n) => n.vorlieben)]),
    tabus: join([...bookingText.map((t) => readProfileSection(t, ["Tabus & Grenzen", "Tabus"])), ...notes.map((n) => n.tabus)]),
    ersteSession: bookingText.some((t) => /Erfahrung:\s*\n\s*Erste Session/i.test(t)),
    phone: notes.map((n) => String(n.phone ?? "").trim()).find(Boolean) ?? "",
  };
}

function writeMessage(ideas: Record<string, string>, client: PrepClient, profile: PrepProfile, date: string, variant = "") {
  const dates = prepDates(client.paket, client.ab, client.sessionKey);
  const used = parseJson<string[]>(ideas[usedKey(client.kunde)], []);
  const message = buildPrepMessage({
    profile,
    used,
    seed: `${client.bookingId}|${date}|${variant}`,
    stage: daysBetween(date, client.sessionKey) <= 1 ? "morgen" : date === dates[0] ? "start" : "mitte",
    remaining: dates.filter((d) => d >= date).length,
  });
  const meta: AutoMeta = { ...message, basis: basisOf(client, profile) };
  ideas[ideaKey(prepIdeaKunde(client.bookingId), date)] = message.text;
  ideas[metaKey(client.bookingId, date)] = JSON.stringify(meta);
  ideas[usedKey(client.kunde)] = JSON.stringify([...used, ...message.ids]);
  return message.text;
}

const basisOf = (client: PrepClient, profile: PrepProfile) => `${client.sessionKey}|${profile.vorlieben}|${profile.tabus}`;

/** Füllt leere Tage und erneuert automatische Texte, wenn sich Termin, Vorlieben oder Tabus geändert haben. */
export async function ensureAutoPrepMessages(db: any): Promise<Record<string, string>> {
  const today = berlinDateKey();
  const clients = (await loadAllClients(db)).filter((c) => c.sessionKey > today);
  const ideas = await readTaskIdeas(db);
  const phones: Record<string, string> = {};
  let changed = false;
  for (const client of clients) {
    const profile = await loadPrepProfile(db, client);
    const phone = client.phone?.trim() || profile.phone;
    if (phone) phones[`__phone__|${prepIdeaKunde(client.bookingId).toLowerCase()}`] = phone;
    for (const date of prepDates(client.paket, client.ab, client.sessionKey)) {
      if (date < today) continue;
      const current = ideas[ideaKey(prepIdeaKunde(client.bookingId), date)]?.trim();
      if (current) {
        const meta = parseJson<AutoMeta | null>(ideas[metaKey(client.bookingId, date)], null);
        if (!meta || meta.text !== current || meta.basis === basisOf(client, profile)) continue;
        // Der alte Text wurde nicht verschickt: seine Bausteine wieder freigeben.
        const used = parseJson<string[]>(ideas[usedKey(client.kunde)], []);
        for (const id of meta.ids) {
          const at = used.lastIndexOf(id);
          if (at >= 0) used.splice(at, 1);
        }
        ideas[usedKey(client.kunde)] = JSON.stringify(used);
      }
      writeMessage(ideas, client, profile, date);
      changed = true;
    }
  }
  if (changed) await saveIdeasFile(db, ideas);
  return { ...ideas, ...phones };
}

/** „Neue Nachricht“: ersetzt den Text eines Tages durch einen anderen. */
export async function rerollPrepMessage(db: any, ideaKunde: string, date: string) {
  const client = (await loadAllClients(db)).find((c) => prepIdeaKunde(c.bookingId).toLowerCase() === ideaKunde.trim().toLowerCase());
  if (!client) throw new Error("Diese Vorbereitung wurde nicht gefunden.");
  const profile = await loadPrepProfile(db, client);
  const ideas = await readTaskIdeas(db);
  const text = writeMessage(ideas, client, profile, date, String(ideas[usedKey(client.kunde)]?.length ?? 0));
  await saveIdeasFile(db, ideas);
  return text;
}
