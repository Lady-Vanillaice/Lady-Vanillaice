/**
 * Erinnert per Push 3 Tage bevor eine Langzeiterziehung ausläuft.
 * Jede Erinnerung wird nur einmal verschickt (Merker in site_content).
 */
export async function sendLongtermExpiryReminders(supabaseAdmin: any) {
  const { data, error } = await supabaseAdmin
    .from("cash_book_entries")
    .select("kunde, datum, notiz")
    .eq("studio", "Langzeiterziehung")
    .order("datum", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);

  const addOneMonth = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    const t = new Date(Date.UTC(y, m, d));
    if (t.getUTCDate() !== d) t.setUTCDate(0);
    return t.toISOString().slice(0, 10);
  };
  const latest = new Map<string, { kunde: string; bis: string; paket: string }>();
  for (const row of data ?? []) {
    const note = String(row.notiz ?? "");
    const m = note.match(/Laufzeit bis\s+(\d{2})\.(\d{2})\.(\d{4})/);
    const bis = m ? `${m[3]}-${m[2]}-${m[1]}` : addOneMonth(row.datum);
    const paket = note.match(/Paket\s+([^·\n]+)/)?.[1]?.trim() ?? "Individuell";
    const kunde = String(row.kunde ?? "").trim();
    if (!kunde) continue;
    const key = kunde.toLowerCase();
    const prev = latest.get(key);
    if (!prev || bis > prev.bis) latest.set(key, { kunde, bis, paket });
  }

  const todayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const days = (key: string) => Math.round((Date.parse(`${key}T12:00:00Z`) - Date.parse(`${todayKey}T12:00:00Z`)) / 86_400_000);
  const due = [...latest.values()].filter((c) => { const d = days(c.bis); return d >= 0 && d <= 3; });
  if (!due.length) return { sent: 0 };

  const { sendAdminPush } = await import("./push-notifications.server");
  let sent = 0;
  for (const c of due) {
    const slug = `longterm-reminder:${c.kunde.toLowerCase().replace(/\s+/g, "-")}:${c.bis}`;
    const { data: marker } = await supabaseAdmin.from("site_content").select("slug").eq("slug", slug).maybeSingle();
    if (marker) continue;
    const [y, m, d] = c.bis.split("-");
    const left = days(c.bis);
    await sendAdminPush({
      title: "Langzeiterziehung läuft aus",
      body: `${c.kunde} (${c.paket}) · ${left === 0 ? "endet heute" : `noch ${left} Tag${left === 1 ? "" : "e"}`} – bis ${d}.${m}.${y}`,
      url: "/admin/langzeit",
      tag: slug,
    });
    await supabaseAdmin.from("site_content").upsert({ slug, body: new Date().toISOString(), updated_at: new Date().toISOString() });
    sent++;
  }
  return { sent };
}

/* ---------- Aufgaben-Ideen (privater Speicher) ---------- */

const IDEAS_FILE = "longterm-task-ideas.json";
export const ideaKey = (kunde: string, date: string) => `${kunde.trim().toLowerCase()}|${date}`;

export async function readTaskIdeas(db: any): Promise<Record<string, string>> {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  const bucket = await privateLocationBucket(db);
  if (!bucket) return {};
  const { data, error } = await bucket.download(IDEAS_FILE);
  if (error || !data) return {};
  try {
    return JSON.parse(await data.text()) ?? {};
  } catch {
    return {};
  }
}

export async function writeTaskIdea(db: any, kunde: string, date: string, text: string) {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  const bucket = await privateLocationBucket(db, true);
  if (!bucket) throw new Error("Der private Speicher ist nicht verfügbar.");
  const ideas = await readTaskIdeas(db);
  const k = ideaKey(kunde, date);
  if (text.trim()) ideas[k] = text.trim();
  else delete ideas[k];
  const { error } = await bucket.upload(IDEAS_FILE, JSON.stringify(ideas), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Idee konnte nicht gespeichert werden.");
}

/* ---------- Automatische Aufgaben aus dem Vorrat ---------- */

const usedKey = (kunde: string) => `__used__|${kunde.trim().toLowerCase()}`;

function parseUsed(raw: string | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export async function saveIdeasFile(db: any, ideas: Record<string, string>) {
  const { privateLocationBucket } = await import("./private-booking-location.server");
  const bucket = await privateLocationBucket(db, true);
  if (!bucket) throw new Error("Der private Speicher ist nicht verfügbar.");
  const { error } = await bucket.upload(IDEAS_FILE, JSON.stringify(ideas), {
    contentType: "application/json", upsert: true, cacheControl: "0",
  });
  if (error) throw new Error("Die Aufgaben konnten nicht gespeichert werden.");
}

/** Laufende Langzeiterziehungen (neueste Laufzeit pro Kunde) aus dem Kassenbuch. */
export async function loadLongtermTaskClients(db: any) {
  const { data, error } = await db
    .from("cash_book_entries")
    .select("kunde, datum, notiz")
    .eq("studio", "Langzeiterziehung")
    .order("datum", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);
  const addOneMonth = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    const t = new Date(Date.UTC(y, m, d));
    if (t.getUTCDate() !== d) t.setUTCDate(0);
    return t.toISOString().slice(0, 10);
  };
  const latest = new Map<string, { kunde: string; bis: string; paket: string; bezahltAm: string; notiz: string }>();
  for (const row of data ?? []) {
    const note = String(row.notiz ?? "");
    const m = note.match(/Laufzeit bis\s+(\d{2})\.(\d{2})\.(\d{4})/);
    const bis = m ? `${m[3]}-${m[2]}-${m[1]}` : addOneMonth(row.datum);
    const paket = note.match(/Paket\s+([^·\n]+)/)?.[1]?.trim() ?? "Individuell";
    const kunde = String(row.kunde ?? "").trim();
    if (!kunde) continue;
    const key = kunde.toLowerCase();
    const prev = latest.get(key);
    if (!prev || bis > prev.bis) latest.set(key, { kunde, bis, paket, bezahltAm: row.datum, notiz: note });
  }
  return [...latest.values()];
}

/** Vorlieben, Tabus und Utensilien eines Kunden (Kunden-CRM). */
async function loadProfile(db: any, kunde: string) {
  const { data } = await db
    .from("customer_notes")
    .select("vorlieben, tabus, admin_note, updated_at")
    .ilike("pseudonym", kunde.trim())
    .order("updated_at", { ascending: false })
    .limit(1);
  const row = data?.[0];
  const note = String(row?.admin_note ?? "");
  const utensilien = note.match(/\[\[CRM_UTENSILIEN\]\]([\s\S]*?)\[\[\/CRM_UTENSILIEN\]\]/)?.[1] ?? "";
  return { vorlieben: String(row?.vorlieben ?? ""), tabus: String(row?.tabus ?? ""), utensilien };
}

/**
 * Trägt für jeden kommenden Aufgaben-Tag ohne Text automatisch eine passende
 * Aufgabe aus dem Vorrat ein. Jeder Kunde bekommt jede Aufgabe nur einmal.
 */
export async function ensureAutoTaskIdeas(db: any) {
  const { planLongtermTasks, berlinTodayKey } = await import("./longterm-tasks");
  const { pickPoolTask } = await import("./longterm-task-pool");
  const today = berlinTodayKey();
  const ideas = await readTaskIdeas(db);
  const clients = (await loadLongtermTaskClients(db)).filter((c) => c.bis > today);
  let changed = false;
  // Einleitung „Ab heute gehörst du mir. Deine Aufgabe:“ soll nicht mehr drinstehen (Wunsch 20.12.2026).
  for (const [k, v] of Object.entries(ideas)) {
    const cleaned = v.replace(/^Ab heute gehörst du mir\. Deine Aufgabe:\s*/, "");
    if (cleaned !== v) { ideas[k] = cleaned; changed = true; }
  }
  for (const c of clients) {
    const open = planLongtermTasks(c, today).dates.filter((d) => d >= today && !ideas[ideaKey(c.kunde, d)]?.trim());
    if (!open.length) continue;
    const profile = await loadProfile(db, c.kunde);
    const used = parseUsed(ideas[usedKey(c.kunde)]);
    for (const d of open) {
      const task = pickPoolTask(profile, used, `${c.kunde}|${d}`);
      if (!task) break;
      ideas[ideaKey(c.kunde, d)] = task.text;
      used.push(task.id);
      changed = true;
    }
    ideas[usedKey(c.kunde)] = JSON.stringify(used);
  }
  if (changed) await saveIdeasFile(db, ideas);
  return ideas;
}

/** WhatsApp-Nummern der laufenden Langzeit-Kunden (Kunden-CRM, sonst letzte Buchung). */
export async function loadLongtermPhones(db: any) {
  const { berlinTodayKey } = await import("./longterm-tasks");
  const today = berlinTodayKey();
  const clients = (await loadLongtermTaskClients(db)).filter((c) => c.bis > today);
  const out: Record<string, string> = {};
  for (const c of clients) {
    const { data: notes } = await db
      .from("customer_notes").select("phone, updated_at").ilike("pseudonym", c.kunde.trim())
      .order("updated_at", { ascending: false }).limit(5);
    let phone = (notes ?? []).map((n: any) => String(n.phone ?? "").trim()).find(Boolean) ?? "";
    if (!phone) {
      const { data: b } = await db
        .from("bookings").select("guest_phone, created_at").ilike("guest_name", c.kunde.trim())
        .order("created_at", { ascending: false }).limit(5);
      phone = (b ?? []).map((x: any) => String(x.guest_phone ?? "").trim()).find(Boolean) ?? "";
    }
    if (phone) out[`__phone__|${c.kunde.trim().toLowerCase()}`] = phone;
  }
  return out;
}

/** „Neue Aufgabe“: ersetzt die Aufgabe eines Tages durch eine noch nie benutzte. */
export async function rerollTaskIdea(db: any, kunde: string, date: string) {
  const { pickPoolTask } = await import("./longterm-task-pool");
  const ideas = await readTaskIdeas(db);
  const used = parseUsed(ideas[usedKey(kunde)]);
  const profile = await loadProfile(db, kunde);
  const task = pickPoolTask(profile, used, `${kunde}|${date}|${used.length}`);
  if (!task) throw new Error("Alle passenden Aufgaben sind schon verbraucht. Sag Claude Bescheid, dann kommen neue dazu.");
  used.push(task.id);
  ideas[ideaKey(kunde, date)] = task.text;
  ideas[usedKey(kunde)] = JSON.stringify(used);
  await saveIdeasFile(db, ideas);
  return task.text;
}

/* ---------- E-Mail am Aufgaben-Tag ---------- */

/**
 * Schickt einmal pro Tag (ab 8 Uhr Berliner Zeit) eine E-Mail an
 * info@herzblutmadl.com, wenn heute für Langzeit-Kunden eine Aufgabe ansteht.
 * Merker in site_content, damit die Mail nur einmal rausgeht.
 */
export async function sendLongtermTaskReminders(supabaseAdmin: any) {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", hour12: false }).format(now));
  if (hour < 8) return { sent: 0 };
  const { planLongtermTasks, berlinTodayKey } = await import("./longterm-tasks");
  const today = berlinTodayKey(now);
  const markerSlug = `longterm-task-mail:${today}`;
  const { data: marker } = await supabaseAdmin.from("site_content").select("slug").eq("slug", markerSlug).maybeSingle();
  if (marker) return { sent: 0 };

  const { data, error } = await supabaseAdmin
    .from("cash_book_entries")
    .select("kunde, datum, notiz")
    .eq("studio", "Langzeiterziehung")
    .order("datum", { ascending: false })
    .limit(300);
  if (error) throw new Error(error.message);

  const addOneMonth = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    const t = new Date(Date.UTC(y, m, d));
    if (t.getUTCDate() !== d) t.setUTCDate(0);
    return t.toISOString().slice(0, 10);
  };
  const latest = new Map<string, { kunde: string; bis: string; paket: string; bezahltAm: string; notiz: string }>();
  for (const row of data ?? []) {
    const note = String(row.notiz ?? "");
    const m = note.match(/Laufzeit bis\s+(\d{2})\.(\d{2})\.(\d{4})/);
    const bis = m ? `${m[3]}-${m[2]}-${m[1]}` : addOneMonth(row.datum);
    const paket = note.match(/Paket\s+([^·\n]+)/)?.[1]?.trim() ?? "Individuell";
    const kunde = String(row.kunde ?? "").trim();
    if (!kunde) continue;
    const key = kunde.toLowerCase();
    const prev = latest.get(key);
    if (!prev || bis > prev.bis) latest.set(key, { kunde, bis, paket, bezahltAm: row.datum, notiz: note });
  }

  const ideas = await ensureAutoTaskIdeas(supabaseAdmin).catch(() => readTaskIdeas(supabaseAdmin).catch(() => ({} as Record<string, string>)));
  const phones = await loadLongtermPhones(supabaseAdmin).catch(() => ({} as Record<string, string>));
  const { whatsappNumber } = await import("./preparation");
  const { customerContact } = await import("./customer-contact.server");
  const { messageLink } = await import("./customer-contact");
  /** Öffnet WhatsApp oder E-Mail direkt mit dem fertigen Text. SMS-Links sperren viele Mail-Apps, da führt der Knopf in den Admin. */
  const waLink = async (phone: string | null | undefined, text: string, adminPath: string) => {
    if (!text.trim()) return {};
    const { way, email } = await customerContact(supabaseAdmin, { phone });
    if (way === "sms") return { waLink: `https://www.lady-vanillaice.com${adminPath}`, way };
    return { waLink: messageLink(way, { number: whatsappNumber(phone), email }, text.trim()).href, way };
  };
  const longtermDue: Array<{ kunde: string; paket: string; idee: string; waLink?: string; way?: import("./customer-contact").ContactWay }> = await Promise.all([...latest.values()]
    .filter((c) => planLongtermTasks(c, today).dates.includes(today))
    .map(async (c) => {
      const idee = ideas[ideaKey(c.kunde, today)] ?? "";
      return { kunde: c.kunde, paket: c.paket, idee, ...(await waLink(phones[`__phone__|${c.kunde.trim().toLowerCase()}`], idee, "/admin/langzeit")) };
    }));
  const prepDue: typeof longtermDue = [];

  // Vorbereitung (Zusatz zur Session): Nachrichten-Tage bis zum Termin.
  try {
    const { loadPrepClients, prepDates, prepIdeaKunde, prepMessagesLabel, prepPackage } = await import("./preparation");
    const { loadPrepRequests, paidRequestsAsClients } = await import("./preparation-requests.server");
    const prepClients = [...(await loadPrepClients(supabaseAdmin)), ...paidRequestsAsClients(await loadPrepRequests(supabaseAdmin))];
    const { ensureAutoPrepMessages } = await import("./preparation-messages.server");
    const prepIdeas = await ensureAutoPrepMessages(supabaseAdmin).catch((err) => {
      console.error("Automatische Vorbereitungs-Nachrichten fehlgeschlagen", err);
      return ideas;
    });
    for (const c of prepClients) {
      if (!prepDates(c.paket, c.ab, c.sessionKey).includes(today)) continue;
      const [sy, sm, sd] = c.sessionKey.split("-");
      const idee = prepIdeas[ideaKey(prepIdeaKunde(c.bookingId), today)] ?? "";
      prepDue.push({
        kunde: c.kunde,
        paket: `Vorbereitung ${c.paket} (${prepMessagesLabel(prepPackage(c.paket).perWeek)}) · Session am ${sd}.${sm}.${sy}`,
        idee,
        ...(await waLink(c.phone || prepIdeas[`__phone__|${prepIdeaKunde(c.bookingId).toLowerCase()}`], idee, "/admin/vorbereitung")),
      });
    }
  } catch (prepError) {
    console.error("Vorbereitung reminder scan failed", prepError);
  }
  const due = [...longtermDue, ...prepDue];
  if (!due.length) return { sent: 0 };

  const { enqueueTransactionalEmail } = await import("./email/enqueue.server");
  const [y, mo, d] = today.split("-");
  const dateLabel = `${new Intl.DateTimeFormat("de-DE", { weekday: "long", timeZone: "UTC" }).format(new Date(`${today}T12:00:00Z`))}, ${d}.${mo}.${y}`;
  const result = await enqueueTransactionalEmail({
    templateName: "longterm-task-reminder",
    recipientEmail: "info@herzblutmadl.com",
    templateData: { dateLabel, clients: due },
    idempotencyKey: markerSlug,
    metadata: { automation: "longterm-task-reminder" },
  });
  if (!result.success) throw new Error(result.reason ?? "E-Mail fehlgeschlagen");
  const { sendAdminPush } = await import("./push-notifications.server");
  if (longtermDue.length) await sendAdminPush({
    title: "Heute für Langzeiterziehung",
    body: longtermDue.map((c) => c.kunde).join(", "),
    url: "/admin/langzeit",
    tag: markerSlug,
  });
  // Eigene Mitteilung: Antippen öffnet den fertigen Text mit Knopf zum Schicken.
  if (prepDue.length) await sendAdminPush({
    title: "Heute Vorbereitung schicken",
    body: `${prepDue.map((c) => c.kunde).join(", ")} · Text ist fertig, hier antippen`,
    url: "/admin/vorbereitung",
    tag: `preparation-task:${today}`,
  });
  await supabaseAdmin.from("site_content").upsert({ slug: markerSlug, body: now.toISOString(), updated_at: now.toISOString() });
  return { sent: 1 };
}
