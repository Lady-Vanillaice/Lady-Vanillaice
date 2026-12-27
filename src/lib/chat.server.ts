/**
 * Homepage-Chat: Besucher schreiben, Admin liest und antwortet.
 * Jede Unterhaltung liegt als eigene Datei im privaten Speicher "private-chat"
 * (kein öffentlicher Zugriff, keine neuen Datenbank-Spalten).
 * Die Chat-ID ist ein langer Zufallscode – nur wer ihn kennt, sieht den Chat.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "private-chat";
const SITE = "https://www.lady-vanillaice.com";

export type ChatMessage = { id: string; from: "visitor" | "admin"; text: string; at: string };

/** Angaben für den Termin, die der Gast auf Anfrage im Chat ausfüllt. */
export type ChatProfile = {
  /** requested = Fragen stehen im Chat, answered = Gast hat geantwortet. */
  status: "requested" | "answered";
  requestedAt: string;
  answeredAt: string | null;
  vorlieben: string | null;
  tabus: string | null;
  gesundheit: string | null;
  safeword: string | null;
  phone: string | null;
};

export type ChatConversation = {
  id: string;
  name: string;
  email: string | null;
  lang: "de" | "en";
  created_at: string;
  updated_at: string;
  /** Wann der Admin den Chat zuletzt geöffnet hat */
  adminSeenAt: string | null;
  lastPushAt: string | null;
  lastReplyMailAt: string | null;
  messages: ChatMessage[];
  /** Gehört der Chat zu einer Termin-Seite, steht hier die Buchung. */
  appointment?: { bookingId: string; token: string } | null;
  /** Aus einem Anfrage-Formular entstanden: Thema und passende Admin-Seite. */
  request?: { topic: string; path: string } | null;
  profile?: ChatProfile | null;
  /** Kunde im CRM, der aus diesem Chat angelegt oder ergänzt wurde. */
  customer?: { email: string; name: string; savedAt: string } | null;
};

export const CHAT_ID_RE = /^[a-f0-9]{32}$/;

const missing = (error: { statusCode?: string | number; code?: string; message?: string } | null) =>
  error && (String(error.statusCode) === "404" ||
    ["NoSuchBucket", "NoSuchKey"].includes(error.code ?? "") ||
    ["Bucket not found", "Object not found"].includes(error.message ?? ""));

export async function chatBucket(db: SupabaseClient, create = false) {
  let result = await db.storage.getBucket(BUCKET);
  if (missing(result.error)) {
    if (!create) return null;
    const created = await db.storage.createBucket(BUCKET, { public: false });
    if (created.error && !["409", "400"].includes(String((created.error as any).statusCode))) {
      throw new Error("Der Chat-Speicher konnte nicht angelegt werden.");
    }
    result = await db.storage.getBucket(BUCKET);
  }
  if (result.error || !result.data || result.data.public !== false) {
    throw new Error("Der geschützte Chat-Speicher ist nicht verfügbar.");
  }
  return db.storage.from(BUCKET);
}

type Bucket = NonNullable<Awaited<ReturnType<typeof chatBucket>>>;

export async function readChat(bucket: Bucket, id: string): Promise<ChatConversation | null> {
  if (!CHAT_ID_RE.test(id)) return null;
  const { data, error } = await bucket.download(`${id}.json`);
  if (error || !data) return null;
  try {
    const parsed = JSON.parse(await data.text());
    return parsed && parsed.id === id && Array.isArray(parsed.messages) ? (parsed as ChatConversation) : null;
  } catch {
    return null;
  }
}

export async function writeChat(bucket: Bucket, chat: ChatConversation) {
  const { error } = await bucket.upload(`${chat.id}.json`, JSON.stringify(chat), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Nachricht konnte nicht gespeichert werden.");
}

export async function deleteChat(bucket: Bucket, id: string) {
  if (!CHAT_ID_RE.test(id)) return;
  await bucket.remove([`${id}.json`]);
}

/** Dateien im Speicher (neueste zuerst), für Admin-Liste und Spam-Grenze. */
export async function listChatFiles(bucket: Bucket) {
  const { data, error } = await bucket.list("", { limit: 1000, sortBy: { column: "updated_at", order: "desc" } });
  if (error) throw new Error("Die Chats konnten nicht geladen werden.");
  return (data ?? []).filter((f: any) => /^[a-f0-9]{32}\.json$/.test(f.name));
}

export async function listChats(bucket: Bucket, max = 300) {
  const files = (await listChatFiles(bucket)).slice(0, max);
  const out: ChatConversation[] = [];
  for (let i = 0; i < files.length; i += 15) {
    const page = await Promise.all(files.slice(i, i + 15).map((f: any) => readChat(bucket, f.name.replace(/\.json$/, ""))));
    for (const chat of page) if (chat) out.push(chat);
  }
  return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function newChatId() {
  return crypto.randomUUID().replace(/-/g, "");
}

export function newChat(input: Pick<ChatConversation, "name" | "email" | "lang" | "appointment">): ChatConversation {
  const nowIso = new Date().toISOString();
  return {
    id: newChatId(),
    name: input.name,
    email: input.email,
    lang: input.lang,
    created_at: nowIso,
    updated_at: nowIso,
    adminSeenAt: null,
    lastPushAt: null,
    lastReplyMailAt: null,
    messages: [],
    appointment: input.appointment ?? null,
  };
}

/** Link, über den der Gast seinen Chat wiederfindet. */
export function chatLink(chat: ChatConversation) {
  return chat.appointment ? `${SITE}/termin/${chat.appointment.token}#chat` : `${SITE}/?chat=${chat.id}`;
}

/** Admin: dem Gast die Fragen für den Termin in den Chat stellen. */
export function requestProfile(chat: ChatConversation) {
  chat.profile = {
    vorlieben: null, tabus: null, gesundheit: null, safeword: null, phone: null, answeredAt: null,
    ...chat.profile,
    status: "requested",
    requestedAt: new Date().toISOString(),
  };
  return chat.lang === "en"
    ? "So that I can prepare well for our session, I've put a few short questions for you here in the chat. A pseudonym is all you need, and only I can read your answers."
    : "Damit ich mich gut auf unseren Termin vorbereiten kann, habe ich dir hier im Chat ein paar kurze Fragen hinterlegt. Ein Pseudonym reicht völlig, und deine Antworten lese nur ich.";
}

export type ProfileAnswers = Partial<Pick<ChatProfile, "vorlieben" | "tabus" | "gesundheit" | "safeword" | "phone">>;

/** Antworten übernehmen. Frühere Angaben gehen dabei nie verloren, sie werden ergänzt. */
export function applyProfileAnswers(chat: ChatConversation, answers: ProfileAnswers) {
  const profile = chat.profile;
  if (!profile) return;
  const add = (old: string | null, value?: string | null) => {
    const next = value?.trim() || null;
    if (!next || !old) return next ?? old;
    return old.includes(next) ? old : `${old}\n\nErgänzung:\n${next}`;
  };
  profile.vorlieben = add(profile.vorlieben, answers.vorlieben);
  profile.tabus = add(profile.tabus, answers.tabus);
  profile.gesundheit = add(profile.gesundheit, answers.gesundheit);
  profile.safeword = answers.safeword?.trim() || profile.safeword;
  profile.phone = answers.phone?.trim() || profile.phone;
  profile.status = "answered";
  profile.answeredAt = new Date().toISOString();
}

/** Nachricht des Gastes anhängen, speichern und (gebremst) per Push melden. */
export async function appendVisitorMessage(bucket: Bucket, chat: ChatConversation, text: string, en: boolean) {
  const now = new Date();
  const nowIso = now.toISOString();
  // Spam-Grenze pro Chat: höchstens 6 Nachrichten pro Minute, 400 insgesamt.
  const minuteAgo = now.getTime() - 60_000;
  const lastMinute = chat.messages.filter((m) => m.from === "visitor" && new Date(m.at).getTime() > minuteAgo).length;
  if (lastMinute >= 6) throw new Error(en ? "Too many messages – please wait a moment." : "Zu viele Nachrichten – bitte warte kurz.");
  if (chat.messages.length >= 400) throw new Error(en ? "This chat is full. Please start a new one." : "Dieser Chat ist voll. Bitte starte einen neuen.");

  chat.messages.push({ id: crypto.randomUUID(), from: "visitor", text, at: nowIso });
  chat.updated_at = nowIso;

  // Push an den Admin – nicht bei jeder Nachricht, sondern höchstens alle 5 Minuten,
  // außer der Admin hat seit dem letzten Push reingeschaut.
  const lastPush = chat.lastPushAt ? new Date(chat.lastPushAt).getTime() : 0;
  const seenSincePush = chat.adminSeenAt && (!chat.lastPushAt || chat.adminSeenAt > chat.lastPushAt);
  const shouldPush = !lastPush || seenSincePush || now.getTime() - lastPush > 5 * 60_000;
  if (shouldPush) chat.lastPushAt = nowIso;

  await writeChat(bucket, chat);

  if (shouldPush) {
    try {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({
        title: `Neue Chat-Nachricht von ${chat.name}`,
        body: text.length > 120 ? `${text.slice(0, 117)}…` : text,
        url: `/admin/chat?c=${chat.id}`,
        tag: `chat:${chat.id}`,
      });
    } catch (pushError) {
      console.error("Chat: Push fehlgeschlagen", pushError);
    }
  }
}

/** Antwort des Admins anhängen. Mit E-Mail-Adresse bekommt der Gast einen Hinweis (höchstens alle 15 Minuten). */
export async function appendAdminMessage(bucket: Bucket, chat: ChatConversation, text: string) {
  const nowIso = new Date().toISOString();
  chat.messages.push({ id: crypto.randomUUID(), from: "admin", text, at: nowIso });
  chat.updated_at = nowIso;
  chat.adminSeenAt = nowIso;

  let mailed = false;
  const lastMail = chat.lastReplyMailAt ? new Date(chat.lastReplyMailAt).getTime() : 0;
  if (chat.email && Date.now() - lastMail > 15 * 60_000) {
    try {
      const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
      const res = await enqueueTransactionalEmail({
        templateName: "chat-reply",
        recipientEmail: chat.email,
        templateData: { name: chat.name, text, link: chatLink(chat), lang: chat.lang },
        idempotencyKey: `chat-reply:${chat.id}:${nowIso}`,
        metadata: { automation: "chat-reply" },
      });
      mailed = res.success;
      if (mailed) chat.lastReplyMailAt = nowIso;
    } catch (mailError) {
      console.error("Chat: E-Mail fehlgeschlagen", mailError);
    }
  }
  await writeChat(bucket, chat);
  return { mailed };
}
