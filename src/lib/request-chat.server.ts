/**
 * Automatischer Chat zu jeder Anfrage: Wer auf der Homepage anfragt und eine
 * E-Mail angibt, bekommt sofort eine Mail mit seinem persönlichen Chat-Link.
 * Fehler hier dürfen eine Anfrage nie verhindern.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomerLanguage } from "./customer-language";
import { customerLanguage, rememberFormLanguage } from "./customer-language.server";
import { chatBucket, chatLink, newChat, writeChat, type ChatConversation } from "./chat.server";

/** Die Anfrage steht als erste Nachricht im Chat. Gelesen, weil die Anfrage selbst schon gemeldet wird. */
function addRequestMessage(chat: ChatConversation, summary: string) {
  chat.messages.push({ id: crypto.randomUUID(), from: "visitor", text: `Meine Anfrage: ${summary}`, at: chat.created_at });
  chat.adminSeenAt = chat.created_at;
}

/** Mail mit dem persönlichen Chat-Link. */
export async function sendChatWelcomeMail(chat: ChatConversation, topic?: string) {
  if (!chat.email) return;
  try {
    const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
    await enqueueTransactionalEmail({
      templateName: "chat-welcome",
      recipientEmail: chat.email,
      templateData: { name: chat.name, topic, link: chatLink(chat), lang: chat.lang },
      idempotencyKey: `chat-welcome:${chat.id}`,
      metadata: { automation: "chat-welcome" },
    });
  } catch (error) {
    console.error("Chat-Link: E-Mail fehlgeschlagen", error);
  }
}

/** Anfragen ohne Buchung (Keyholding, Wäsche, Cam …): Chat anlegen und Link verschicken. */
export async function startRequestChat(
  db: SupabaseClient,
  input: { name: string; email: string | null; topic: string; details?: string | null; adminPath: string; lang?: CustomerLanguage },
) {
  if (!input.email) return;
  await rememberFormLanguage(db, input.email, input.lang);
  try {
    const bucket = await chatBucket(db, true);
    if (!bucket) return;
    const chat = newChat({ name: input.name, email: input.email, lang: (await customerLanguage(db, input.email)) ?? "de" });
    chat.request = { topic: input.topic, path: input.adminPath };
    addRequestMessage(chat, [input.topic, input.details].filter(Boolean).join(" · "));
    await writeChat(bucket, chat);
    await sendChatWelcomeMail(chat, input.topic);
  } catch (error) {
    console.error("Chat zur Anfrage konnte nicht angelegt werden", error);
  }
}

/**
 * Anfragen mit Buchung (Session, Duo, Custom, Content-Dreh): Chat auf der
 * Termin-Seite anlegen, damit er auch nach der Zusage derselbe bleibt.
 * Der Link kommt in die Eingangsbestätigung.
 */
export async function startBookingChat(
  db: SupabaseClient,
  input: {
    bookingId: string; name: string; email: string; summary: string; lang?: CustomerLanguage;
    /** Automatische erste Antwort, z. B. Preis und Zahlung bei Custom. */
    reply?: (lang: CustomerLanguage) => string;
  },
): Promise<string | undefined> {
  await rememberFormLanguage(db, input.email, input.lang);
  try {
    const pages = await import("./appointment-page.server");
    const page = await pages.ensureAppointmentPage(db, input.bookingId);
    const bucket = await chatBucket(db, true);
    if (!bucket) return undefined;
    const chat = newChat({
      name: input.name, email: input.email, lang: (await customerLanguage(db, input.email)) ?? "de",
      appointment: { bookingId: page.bookingId, token: page.token },
    });
    addRequestMessage(chat, input.summary);
    if (input.reply) {
      chat.messages.push({ id: crypto.randomUUID(), from: "admin", text: input.reply(chat.lang), at: chat.created_at });
    }
    await writeChat(bucket, chat);
    page.chatId = chat.id;
    await pages.saveAppointmentPage(db, page);
    return chatLink(chat);
  } catch (error) {
    console.error("Chat zur Buchung konnte nicht angelegt werden", error);
    return undefined;
  }
}
