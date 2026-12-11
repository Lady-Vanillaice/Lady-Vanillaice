/**
 * Homepage-Chat: Besucher schreiben, Admin liest und antwortet.
 * Jede Unterhaltung liegt als eigene Datei im privaten Speicher "private-chat"
 * (kein öffentlicher Zugriff, keine neuen Datenbank-Spalten).
 * Die Chat-ID ist ein langer Zufallscode – nur wer ihn kennt, sieht den Chat.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "private-chat";

export type ChatMessage = { id: string; from: "visitor" | "admin"; text: string; at: string };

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
