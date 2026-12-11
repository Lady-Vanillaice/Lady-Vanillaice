import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SITE = "https://www.lady-vanillaice.com";

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function publicDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const chatId = z.string().regex(/^[a-f0-9]{32}$/);

/** Was der Besucher von seinem Chat sehen darf (keine internen Felder). */
function visitorView(chat: any) {
  return {
    id: chat.id as string,
    name: chat.name as string,
    hasEmail: Boolean(chat.email),
    messages: (chat.messages ?? []).map((m: any) => ({ id: m.id, from: m.from, text: m.text, at: m.at })) as {
      id: string; from: "visitor" | "admin"; text: string; at: string;
    }[],
  };
}

/** Besucher: Chat laden (z. B. beim Wiederkommen über den Chat-Link). */
export const getVisitorChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ id: chatId }).parse(input))
  .handler(async ({ data }) => {
    const db = await publicDb();
    const { chatBucket, readChat } = await import("./chat.server");
    const bucket0 = await chatBucket(db);
    if (!bucket0) return null;
    const found = await readChat(bucket0, data.id);
    if (!found) {
      // Nur Fehlversuche zählen: wer Chat-Codes durchprobiert, wird gebremst.
      const { enforceRateLimit } = await import("./rate-limit.server");
      await enforceRateLimit("chat-miss", 30, 60);
      return null;
    }
    return visitorView(found);
  });

/** Besucher: Nachricht schicken (legt beim ersten Mal den Chat an). */
export const sendVisitorMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      id: chatId.optional().nullable(),
      name: z.string().trim().max(60).optional().nullable(),
      email: z.union([z.string().trim().email().max(200), z.literal("")]).optional().nullable(),
      text: z.string().trim().min(1).max(2000),
      lang: z.enum(["de", "en"]).default("de"),
      // Honeypot gegen Spam-Bots: muss leer bleiben.
      website: z.string().max(0).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const en = data.lang === "en";
    // Schutz pro Internet-Adresse: höchstens 40 Nachrichten in 10 Minuten.
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("chat-message", 40, 10, data.lang);
    const db = await publicDb();
    const { chatBucket, readChat, writeChat, listChatFiles, newChatId } = await import("./chat.server");
    const bucket = await chatBucket(db, true);
    if (!bucket) throw new Error("Chat nicht verfügbar.");
    const now = new Date();
    const nowIso = now.toISOString();

    let chat = data.id ? await readChat(bucket, data.id) : null;
    if (data.website) {
      // Bot: so tun, als hätte es geklappt.
      return { id: data.id ?? newChatId(), name: data.name ?? "", hasEmail: false, messages: [] };
    }
    if (!chat) {
      const name = (data.name ?? "").trim();
      if (name.length < 2) throw new Error(en ? "Please enter your name." : "Bitte gib deinen Namen an.");
      // Höchstens 5 neue Chats pro Stunde von derselben Internet-Adresse.
      await enforceRateLimit("chat-new", 5, 60, data.lang);
      // Spam-Grenze: höchstens 25 neue Chats pro Stunde, 2000 insgesamt.
      const files = await listChatFiles(bucket);
      const hourAgo = now.getTime() - 60 * 60_000;
      const recent = files.filter((f: any) => new Date(f.created_at ?? 0).getTime() > hourAgo).length;
      if (recent >= 25 || files.length >= 2000) {
        throw new Error(en ? "The chat is busy right now. Please try again later." : "Der Chat ist gerade ausgelastet. Bitte versuch es später noch einmal.");
      }
      chat = {
        id: newChatId(),
        name,
        email: data.email?.trim() || null,
        lang: data.lang,
        created_at: nowIso,
        updated_at: nowIso,
        adminSeenAt: null,
        lastPushAt: null,
        lastReplyMailAt: null,
        messages: [],
      };
    } else if (data.email?.trim() && !chat.email) {
      chat.email = data.email.trim();
    }

    // Spam-Grenze pro Chat: höchstens 6 Nachrichten pro Minute, 400 insgesamt.
    const minuteAgo = now.getTime() - 60_000;
    const lastMinute = chat.messages.filter((m) => m.from === "visitor" && new Date(m.at).getTime() > minuteAgo).length;
    if (lastMinute >= 6) throw new Error(en ? "Too many messages – please wait a moment." : "Zu viele Nachrichten – bitte warte kurz.");
    if (chat.messages.length >= 400) throw new Error(en ? "This chat is full. Please start a new one." : "Dieser Chat ist voll. Bitte starte einen neuen.");

    chat.messages.push({ id: crypto.randomUUID(), from: "visitor", text: data.text, at: nowIso });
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
          body: data.text.length > 120 ? `${data.text.slice(0, 117)}…` : data.text,
          url: `/admin/chat?c=${chat.id}`,
          tag: `chat:${chat.id}`,
        });
      } catch (pushError) {
        console.error("Chat: Push fehlgeschlagen", pushError);
      }
    }
    return visitorView(chat);
  });

/** Admin: alle Chats (neueste zuerst). */
export const listAdminChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { chatBucket, listChats } = await import("./chat.server");
    const bucket = await chatBucket(db);
    if (!bucket) return [];
    const all = await listChats(bucket);
    // Datenschutz: Chats 3 Monate nach der letzten Nachricht automatisch löschen.
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60_000).toISOString();
    const old = all.filter((c) => c.updated_at < cutoff);
    if (old.length) {
      const { deleteChat } = await import("./chat.server");
      await Promise.allSettled(old.map((c) => deleteChat(bucket, c.id)));
    }
    const chats = all.filter((c) => c.updated_at >= cutoff);
    return chats.map((c) => ({
      ...c,
      unread: c.messages.filter((m) => m.from === "visitor" && (!c.adminSeenAt || m.at > c.adminSeenAt)).length,
    }));
  });

/** Admin: Chat als gelesen markieren. */
export const markAdminChatRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: chatId }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, readChat, writeChat } = await import("./chat.server");
    const bucket = await chatBucket(db);
    if (!bucket) return { ok: false };
    const chat = await readChat(bucket, data.id);
    if (!chat) return { ok: false };
    chat.adminSeenAt = new Date().toISOString();
    await writeChat(bucket, chat);
    return { ok: true };
  });

/** Admin: antworten. Hat der Gast eine E-Mail angegeben, bekommt er einen Hinweis (höchstens alle 15 Minuten). */
export const sendAdminChatReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: chatId, text: z.string().trim().min(1, "Bitte schreib eine Nachricht.").max(4000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, readChat, writeChat } = await import("./chat.server");
    const bucket = await chatBucket(db);
    if (!bucket) throw new Error("Chat nicht gefunden.");
    const chat = await readChat(bucket, data.id);
    if (!chat) throw new Error("Chat nicht gefunden.");
    const nowIso = new Date().toISOString();
    chat.messages.push({ id: crypto.randomUUID(), from: "admin", text: data.text, at: nowIso });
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
          templateData: { name: chat.name, text: data.text, link: `${SITE}/?chat=${chat.id}`, lang: chat.lang },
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
    return { ok: true, mailed };
  });

/** Admin: Chat löschen. */
export const deleteAdminChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: chatId }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, deleteChat } = await import("./chat.server");
    const bucket = await chatBucket(db);
    if (bucket) await deleteChat(bucket, data.id);
    return { ok: true };
  });
