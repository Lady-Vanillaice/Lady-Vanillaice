import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
    // Nur ob Fragen offen sind – die Antworten selbst werden nie zurückgeschickt.
    profileRequested: chat.profile?.status === "requested",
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
    const { chatBucket, readChat, listChatFiles, newChatId, newChat, appendVisitorMessage } = await import("./chat.server");
    const bucket = await chatBucket(db, true);
    if (!bucket) throw new Error("Chat nicht verfügbar.");
    const now = new Date();

    let chat = data.id ? await readChat(bucket, data.id) : null;
    const hadEmail = Boolean(chat?.email);
    if (data.website) {
      // Bot: so tun, als hätte es geklappt.
      return { id: data.id ?? newChatId(), name: data.name ?? "", hasEmail: false, profileRequested: false, messages: [] };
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
      chat = newChat({ name, email: data.email?.trim() || null, lang: data.lang });
    } else if (data.email?.trim() && !chat.email) {
      chat.email = data.email.trim();
    }

    await appendVisitorMessage(bucket, chat, data.text, en);
    // Neue E-Mail-Adresse: sofort den persönlichen Chat-Link schicken.
    if (chat.email && !hadEmail) {
      const { sendChatWelcomeMail } = await import("./request-chat.server");
      await sendChatWelcomeMail(chat);
    }
    return visitorView(chat);
  });

/** Besucher: Fragen für den Termin beantworten (nur, wenn sie im Chat gestellt wurden). */
export const sendVisitorProfile = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      id: chatId,
      vorlieben: z.string().trim().min(3).max(1500),
      tabus: z.string().trim().min(2).max(1500),
      gesundheit: z.string().trim().max(1000).optional().nullable(),
      safeword: z.string().trim().max(60).optional().nullable(),
      phone: z.string().trim().max(50).optional().nullable(),
      email: z.union([z.string().trim().email().max(200), z.literal("")]).optional().nullable(),
      consent: z.literal(true),
      lang: z.enum(["de", "en"]).default("de"),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const en = data.lang === "en";
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("chat-profile", 10, 60, data.lang);
    const db = await publicDb();
    const { chatBucket, readChat, applyProfileAnswers, appendVisitorMessage } = await import("./chat.server");
    const bucket = await chatBucket(db);
    const chat = bucket ? await readChat(bucket, data.id) : null;
    if (!bucket || !chat) throw new Error(en ? "Chat not found." : "Chat nicht gefunden.");
    if (chat.profile?.status !== "requested") return visitorView(chat);
    const hadEmail = Boolean(chat.email);
    if (data.email?.trim() && !chat.email) chat.email = data.email.trim();
    applyProfileAnswers(chat, data);
    // Im Chatverlauf und in der Push-Nachricht steht nur, DASS geantwortet wurde.
    await appendVisitorMessage(bucket, chat, en ? "✓ I've answered your questions." : "✓ Ich habe deine Fragen beantwortet.", en);
    if (chat.email && !hadEmail) {
      const { sendChatWelcomeMail } = await import("./request-chat.server");
      await sendChatWelcomeMail(chat);
    }
    return visitorView(chat);
  });

/** Admin: alle Chats (neueste zuerst). */
export const listAdminChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { chatBucket, listChats, chatLink } = await import("./chat.server");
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
      link: chatLink(c),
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
    const { chatBucket, readChat, appendAdminMessage } = await import("./chat.server");
    const bucket = await chatBucket(db);
    if (!bucket) throw new Error("Chat nicht gefunden.");
    const chat = await readChat(bucket, data.id);
    if (!chat) throw new Error("Chat nicht gefunden.");
    const { mailed } = await appendAdminMessage(bucket, chat, data.text);
    return { ok: true, mailed };
  });

/** Admin: dem Gast die Fragen zu Vorlieben, Tabus usw. in den Chat schicken. */
export const requestChatProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: chatId }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, readChat, requestProfile, appendAdminMessage } = await import("./chat.server");
    const bucket = await chatBucket(db);
    const chat = bucket ? await readChat(bucket, data.id) : null;
    if (!bucket || !chat) throw new Error("Chat nicht gefunden.");
    if (chat.profile?.status === "requested") return { ok: true, mailed: false };
    const { mailed } = await appendAdminMessage(bucket, chat, requestProfile(chat));
    return { ok: true, mailed };
  });

/**
 * Admin: aus dem Chat einen Kunden anlegen oder einen vorhandenen ergänzen.
 * Vorhandene Angaben werden nie überschrieben, Neues wird angehängt.
 */
export const saveChatCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: chatId,
      /** Kennung des vorhandenen Kunden, leer = neu anlegen. */
      existingEmail: z.string().trim().email().max(255).optional().nullable(),
      name: z.string().trim().min(2, "Bitte gib ein Pseudonym an.").max(200),
      phone: z.string().trim().max(50).optional().nullable(),
      vorlieben: z.string().trim().max(4000).optional().nullable(),
      tabus: z.string().trim().max(4000).optional().nullable(),
      gesundheit: z.string().trim().max(4000).optional().nullable(),
      safeword: z.string().trim().max(200).optional().nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, readChat, writeChat } = await import("./chat.server");
    const bucket = await chatBucket(db);
    const chat = bucket ? await readChat(bucket, data.id) : null;
    if (!bucket || !chat) throw new Error("Chat nicht gefunden.");
    // Ohne E-Mail bekommt der Kunde eine feste Kennung aus dem Chat, damit
    // mehrmaliges Speichern keinen zweiten Eintrag anlegt.
    const email = (data.existingEmail || chat.email || `chat+${chat.id.slice(0, 12)}@intern.local`).toLowerCase();
    const { profileFromMessage, saveCustomerProfile } = await import("./remember-customer-profile");
    // Angaben, die bisher nur in früheren Buchungen stehen, mitnehmen (neueste zuerst).
    const known: Partial<ReturnType<typeof profileFromMessage>> = {};
    const { data: bookings, error: bookingsError } = await db
      .from("bookings")
      .select("message")
      .ilike("guest_email", email.replace(/[%_\\]/g, "\\$&"))
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .limit(50);
    if (bookingsError) throw new Error("Die früheren Angaben konnten nicht geladen werden. Bitte versuch es noch einmal.");
    for (const booking of bookings ?? []) {
      const found = profileFromMessage(booking.message);
      for (const key of Object.keys(found) as Array<keyof typeof found>) known[key] ||= found[key];
    }
    await saveCustomerProfile(db, {
      email,
      name: data.name,
      alias: chat.name,
      phone: data.phone,
      vorlieben: data.vorlieben,
      tabus: data.tabus,
      gesundheit: data.gesundheit,
      safeword: data.safeword,
      known,
      mode: "merge",
      emailOnly: true,
      sourceLabel: "Chat",
      dateLabel: new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }),
    });
    // Frisch lesen, damit eine gerade eingegangene Nachricht nicht verloren geht.
    const fresh = (await readChat(bucket, data.id)) ?? chat;
    fresh.customer = { email, name: data.name, savedAt: new Date().toISOString() };
    await writeChat(bucket, fresh);
    return { ok: true, email };
  });

/** Admin: welcher Kunde wurde aus diesem Chat gespeichert? */
export const getChatCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: chatId }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { chatBucket, readChat } = await import("./chat.server");
    const bucket = await chatBucket(db);
    const chat = bucket ? await readChat(bucket, data.id) : null;
    return chat?.customer ? { email: chat.customer.email.toLowerCase() } : null;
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
