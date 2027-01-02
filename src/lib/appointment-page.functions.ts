import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const tokenSchema = z.string().regex(/^[a-f0-9]{24}$/);
const langSchema = z.enum(["de", "en"]).default("de");

async function serviceDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function adminDb(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
  return serviceDb();
}

type ChatMessageView = { id: string; from: "visitor" | "admin"; text: string; at: string };
const messageView = (chat: any): ChatMessageView[] =>
  (chat?.messages ?? []).map((m: any) => ({ id: m.id, from: m.from, text: m.text, at: m.at }));

async function loadChat(db: any, chatId: string | null) {
  if (!chatId) return null;
  const { chatBucket, readChat } = await import("./chat.server");
  const bucket = await chatBucket(db);
  return bucket ? readChat(bucket, chatId) : null;
}

/** Kunde: Seite über den geheimen Link öffnen. */
async function openPage(token: string, lang: "de" | "en" = "de") {
  const db = await serviceDb();
  const pages = await import("./appointment-page.server");
  const page = await pages.findAppointmentPage(db, token);
  const booking = page ? await pages.loadAppointmentBooking(db, page.bookingId) : null;
  if (!page || !booking) {
    // Nur Fehlversuche zählen: wer Codes durchprobiert, wird gebremst.
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("termin-miss", 30, 60, lang);
    return null;
  }
  return { db, pages, page, booking };
}

/** Nur bei kommenden Terminen. Ein Fehler hier darf die Termin-Seite nie verhindern. */
async function customerProfile(ctx: NonNullable<Awaited<ReturnType<typeof openPage>>>, phase: string) {
  if (phase !== "fixed" && phase !== "reserved") return null;
  try {
    const { customerShareView } = await import("./customer-profile-share.server");
    return await customerShareView(ctx.db, ctx.booking);
  } catch (error) {
    console.error("Termin-Seite: Vorlieben nicht lesbar", error);
    return null;
  }
}

async function pageView(ctx: NonNullable<Awaited<ReturnType<typeof openPage>>>, chat?: any) {
  const view = await ctx.pages.buildAppointmentView(ctx.db, ctx.page, ctx.booking);
  const { customerLanguage } = await import("./customer-language.server");
  const { firstName } = await import("./countdown-share");
  const { berlinDayKey } = await import("./berlin-day");
  // Vor der Anzahlung bekommt der Kunde nur den Tag. Die Uhrzeit verlässt den Server erst, wenn der Termin fest ist.
  const reservedDay = view.phase === "reserved" && view.start ? berlinDayKey(view.start) : null;
  return {
    ...view,
    ...(reservedDay ? { start: null, end: null } : {}),
    reservedDay,
    guestName: firstName(view.guestName),
    /** Eingestellte Sprache des Kunden, null = nichts eingestellt */
    lang: await customerLanguage(ctx.db, ctx.booking.guest_email),
    /** Vorlieben, Tabus, Safeword: nur, was er sehen darf (customer-profile-share.server.ts) */
    profile: await customerProfile(ctx, view.phase),
    messages: messageView(chat === undefined ? await loadChat(ctx.db, ctx.page.chatId) : chat),
  };
}

export const getAppointmentPage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: tokenSchema }).parse(input))
  .handler(async ({ data }) => {
    const ctx = await openPage(data.token);
    return ctx ? pageView(ctx) : null;
  });

/** Kunde: Aufgabe abhaken, Dusche wählen oder zusagen. */
export const updateAppointmentTask = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      token: tokenSchema,
      lang: langSchema,
      action: z.discriminatedUnion("type", [
        z.object({ type: z.literal("confirm") }),
        z.object({ type: z.literal("shower"), choice: z.enum(["home", "studio"]) }),
        z.object({ type: z.literal("check"), taskId: z.string().min(1).max(40), done: z.boolean() }),
      ]),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const en = data.lang === "en";
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("termin-task", 60, 10, data.lang);
    const ctx = await openPage(data.token, data.lang);
    if (!ctx) throw new Error(en ? "This link is not valid." : "Dieser Link ist nicht gültig.");
    const { action } = data;
    const view = await ctx.pages.buildAppointmentView(ctx.db, ctx.page, ctx.booking);
    let push: { title: string; body: string } | null = null;

    if (action.type === "confirm") {
      if (view.confirmed) return pageView(ctx);
      if (!view.canConfirm || !view.start) {
        throw new Error(en ? "You can't confirm this appointment yet." : "Du kannst diesen Termin noch nicht bestätigen.");
      }
      ctx.page.confirmedAt = new Date().toISOString();
      ctx.page.confirmedStart = view.start;
      push = {
        title: `✓ ${view.guestName} kommt`,
        body: `Termin am ${new Date(view.start).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })} Uhr bestätigt.`,
      };
    } else if (action.type === "shower") {
      if (!view.tasks.some((t) => t.kind === "shower")) return pageView(ctx);
      ctx.page.shower = action.choice;
    } else {
      const task = view.tasks.find((t) => t.id === action.taskId && (t.kind === "envelope" || t.kind === "extra"));
      if (!task) return pageView(ctx);
      if (action.done) ctx.page.done[task.id] = new Date().toISOString();
      else delete ctx.page.done[task.id];
    }
    await ctx.pages.saveAppointmentPage(ctx.db, ctx.page);

    if (push) {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({ ...push, url: `/admin/buchung/${ctx.page.bookingId}`, tag: `termin:${ctx.page.bookingId}` });
    }
    return pageView(ctx);
  });

const shareSchema = z.object({
  vorlieben: z.string().max(2000),
  tabus: z.string().max(2000),
  safeword: z.string().max(100),
});

/** Kunde: Vorlieben, Tabus oder Safeword ändern. Gilt erst, wenn sie im Admin bestätigt. */
export const requestProfileChange = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: tokenSchema, lang: langSchema, values: shareSchema }).parse(input))
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("termin-profil", 15, 60, data.lang);
    const ctx = await openPage(data.token, data.lang);
    if (!ctx) throw new Error(data.lang === "en" ? "This link is not valid." : "Dieser Link ist nicht gültig.");
    const view = await ctx.pages.buildAppointmentView(ctx.db, ctx.page, ctx.booking);
    if (view.phase !== "fixed" && view.phase !== "reserved") throw new Error(data.lang === "en" ? "This can't be changed any more." : "Das lässt sich nicht mehr ändern.");
    const { requestShareChange } = await import("./customer-profile-share.server");
    if (await requestShareChange(ctx.db, ctx.booking, data.values) === "sent") {
      const { sendAdminPush } = await import("./push-notifications.server");
      await sendAdminPush({
        title: `${view.guestName} möchte etwas ändern`,
        body: "Vorlieben, Tabus oder Safeword. Hier antippen und bestätigen.",
        url: `/admin/buchung/${ctx.page.bookingId}`,
        tag: `profil:${ctx.page.bookingId}`,
      });
    }
    return pageView(ctx);
  });

/** Kunde: Termin selbst stornieren. expected = die Regel, die er beim Bestätigen gesehen hat. */
export const cancelAppointment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      token: tokenSchema,
      lang: langSchema,
      expected: z.enum(["free", "credit", "forfeit", "full"]),
      expectedDue: z.number().min(0),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const en = data.lang === "en";
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("termin-storno", 10, 60, data.lang);
    const ctx = await openPage(data.token, data.lang);
    if (!ctx) throw new Error(en ? "This link is not valid." : "Dieser Link ist nicht gültig.");
    const view = await ctx.pages.buildAppointmentView(ctx.db, ctx.page, ctx.booking);
    // Zweimal getippt: schon storniert.
    if (view.cancelled) return pageView(ctx);
    if (!view.cancel) throw new Error(en ? "This appointment can't be cancelled here any more. Please write to me." : "Dieser Termin lässt sich hier nicht mehr stornieren. Bitte schreib mir.");
    const due = view.cancel.outcome === "full" ? view.cancel.due : 0;
    if (view.cancel.outcome !== data.expected || due !== data.expectedDue) {
      throw new Error(en ? "The terms have changed in the meantime. Please reload the page and check again." : "Die Bedingungen haben sich inzwischen geändert. Bitte lade die Seite neu und schau noch einmal.");
    }
    const cancel = await import("./appointment-cancel.server");
    const start = ctx.pages.bookingStart(ctx.booking)!;
    if (!(await cancel.cancelByCustomer(ctx.db, ctx.page, ctx.booking, data.expected))) {
      throw new Error(en ? "That didn't work. Please reload the page and try again." : "Das hat nicht geklappt. Bitte lade die Seite neu und versuch es noch einmal.");
    }
    const { cancelSummary } = await import("./cancellation-rules");
    const { rule, detail } = cancelSummary({ outcome: data.expected, paid: view.cancel.paid, due });
    const { sendAdminPush } = await import("./push-notifications.server");
    await sendAdminPush({
      title: `${view.guestName} hat storniert`,
      body: `${new Date(start).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })} Uhr. ${rule}. ${detail}${view.isDuo ? " Duo: Sag bitte auch deiner Kollegin Bescheid." : ""}`,
      url: "/admin",
      tag: `storno:${ctx.page.bookingId}`,
    });
    return pageView(ctx);
  });

/** Chat zum Termin holen oder neu anlegen (z. B. wenn der alte nach 3 Monaten gelöscht wurde). */
async function ensureChat(db: any, page: any, booking: any, lang: "de" | "en") {
  const { chatBucket, readChat, newChat } = await import("./chat.server");
  const bucket = await chatBucket(db, true);
  if (!bucket) throw new Error("Chat nicht verfügbar.");
  const existing = page.chatId ? await readChat(bucket, page.chatId) : null;
  const email = booking.guest_email && !/@intern\.local$/i.test(booking.guest_email) ? String(booking.guest_email) : null;
  const chat = existing ?? newChat({
    name: String(booking.guest_name ?? "Gast"), email, lang,
    appointment: { bookingId: page.bookingId, token: page.token },
  });
  if (existing && email) existing.email = email;
  return { bucket, chat };
}

export const sendAppointmentChat = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: tokenSchema, lang: langSchema, text: z.string().trim().min(1).max(2000) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("chat-message", 40, 10, data.lang);
    const ctx = await openPage(data.token, data.lang);
    if (!ctx) throw new Error(data.lang === "en" ? "This link is not valid." : "Dieser Link ist nicht gültig.");
    const { bucket, chat } = await ensureChat(ctx.db, ctx.page, ctx.booking, data.lang);
    const { appendVisitorMessage } = await import("./chat.server");
    await appendVisitorMessage(bucket, chat, data.text, data.lang === "en");
    if (ctx.page.chatId !== chat.id) {
      ctx.page.chatId = chat.id;
      await ctx.pages.saveAppointmentPage(ctx.db, ctx.page);
    }
    return pageView(ctx, chat);
  });

/* ---------- ADMIN ---------- */

async function profileContext(context: any, id: string) {
  const db = await adminDb(context);
  const { loadAppointmentBooking } = await import("./appointment-page.server");
  const booking = await loadAppointmentBooking(db, id);
  if (!booking) throw new Error("Buchung nicht gefunden.");
  return { db, booking, share: await import("./customer-profile-share.server") };
}

/** Was der Kunde auf der Termin-Seite sieht und was er ändern möchte. */
export const getProfileShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { db, booking, share } = await profileContext(context, data.id);
    return share.adminShareView(db, booking);
  });

/** Änderungswunsch übernehmen/ablehnen oder einen Text für den Kunden freigeben. */
export const decideProfileShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), action: z.enum(["accept", "decline", "release"]), values: shareSchema.partial().default({}) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, booking, share } = await profileContext(context, data.id);
    if (data.action === "decline") await share.declineShare(db, booking);
    else await share.saveShare(db, booking, data.values, data.action === "accept");
    return share.adminShareView(db, (await profileContext(context, data.id)).booking);
  });

/** Startseite: offene Änderungswünsche der Kunden. */
export const getProfileChangeTodos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { listSharePending } = await import("./customer-profile-share.server");
    return listSharePending(db);
  });

async function adminView(db: any, bookingId: string) {
  const pages = await import("./appointment-page.server");
  const booking = await pages.loadAppointmentBooking(db, bookingId);
  if (!booking) throw new Error("Buchung nicht gefunden.");
  if (!pages.bookingStart(booking)) return null;
  const page = await pages.ensureAppointmentPage(db, bookingId);
  const chat = await loadChat(db, page.chatId);
  const view = await pages.buildAppointmentView(db, page, booking);
  const share = await import("./countdown-share");
  const { customerLanguage } = await import("./customer-language.server");
  const lang = (await customerLanguage(db, booking.guest_email)) ?? "de";
  const { customerContact } = await import("./customer-contact.server");
  const { way, email } = await customerContact(db, { phone: booking.guest_phone, message: booking.message, email: booking.guest_email });
  const url = pages.appointmentUrl(page.token);
  const fixedUpcoming = share.isFixedUpcoming(booking);
  const missing = view.phase === "fixed" || view.phase === "reserved"
    ? await (await import("./customer-profile-share.server")).missingShareInfo(db, booking)
    : [];
  const cancel = await import("./appointment-cancel.server");
  const cancelled = cancel.activeCancel(page, booking);
  return {
    url,
    guestName: view.guestName,
    hasEmail: Boolean(share.realEmail(booking.guest_email)),
    phone: share.whatsappNumber(booking.guest_phone, booking.message),
    fixedUpcoming,
    linkSent: pages.linkSent(page, view.start),
    shareText: share.countdownWhatsappText(view.guestName, view.start, fixedUpcoming, url, lang, missing),
    lang,
    way,
    email,
    phase: view.phase,
    start: view.start,
    confirmed: view.confirmed,
    confirmedAt: view.confirmedAt,
    tasks: view.tasks,
    shower: view.shower,
    extraTasks: page.extraTasks,
    cancellation: cancelled && cancel.adminCancelView(cancelled, booking),
    chatId: chat?.id ?? null,
    messages: messageView(chat),
    unread: (chat?.messages ?? []).filter((m) => m.from === "visitor" && (!chat?.adminSeenAt || m.at > chat.adminSeenAt)).length,
  };
}

export const getAdminAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => adminView(await adminDb(context), data.id));

/** Fixe Termine ohne E-Mail, bei denen der Countdown-Link noch per WhatsApp raus muss. */
export const getCountdownTodos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { listCountdownTodos } = await import("./countdown-todo.server");
    return listCountdownTodos(db);
  });

/** Startseite: Kunden, die selbst storniert haben. */
export const getCancellations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { listCancellations } = await import("./appointment-cancel.server");
    return listCancellations(db);
  });

/** Karte von der Startseite nehmen. Die Stornierung selbst bleibt. */
export const dismissCancellation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    await (await import("./appointment-cancel.server")).dismissCancellation(db, data.id);
    return { ok: true };
  });

/** Haken „ist geschickt“ (oder zurücknehmen). Nach dem Umplanen zählt er nicht mehr. */
export const markCountdownSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), sent: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const pages = await import("./appointment-page.server");
    const booking = await pages.loadAppointmentBooking(db, data.id);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    const page = await pages.ensureAppointmentPage(db, data.id);
    page.linkSentStart = data.sent ? pages.bookingStart(booking) : null;
    await pages.saveAppointmentPage(db, page);
    return { ok: true };
  });

export const saveAppointmentExtraTasks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      id: z.string().uuid(),
      tasks: z.array(z.object({ id: z.string().max(40).optional(), text: z.string().trim().min(1).max(300) })).max(15),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const pages = await import("./appointment-page.server");
    const page = await pages.ensureAppointmentPage(db, data.id);
    const known = new Set(page.extraTasks.map((t) => t.id));
    page.extraTasks = data.tasks.map((t) => ({
      id: t.id && known.has(t.id) ? t.id : `x-${crypto.randomUUID().slice(0, 8)}`,
      text: t.text,
    }));
    await pages.saveAppointmentPage(db, page);
    return adminView(db, data.id);
  });

/** Admin: Chat-Nachricht an den Kunden dieser Buchung (auch als Erste). */
export const sendAdminAppointmentChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), text: z.string().trim().min(1, "Bitte schreib eine Nachricht.").max(4000) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const pages = await import("./appointment-page.server");
    const booking = await pages.loadAppointmentBooking(db, data.id);
    if (!booking) throw new Error("Buchung nicht gefunden.");
    const page = await pages.ensureAppointmentPage(db, data.id);
    const { customerLanguage } = await import("./customer-language.server");
    const { bucket, chat } = await ensureChat(db, page, booking, (await customerLanguage(db, booking.guest_email)) ?? "de");
    const { appendAdminMessage } = await import("./chat.server");
    const { mailed } = await appendAdminMessage(bucket, chat, data.text);
    if (page.chatId !== chat.id) {
      page.chatId = chat.id;
      await pages.saveAppointmentPage(db, page);
    }
    return { mailed, hasEmail: Boolean(chat.email) };
  });
