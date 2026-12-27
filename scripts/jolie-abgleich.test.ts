// Regeln für den Abgleich mit Jolie (Wünsche der Chefin, 21. und 23.12.2026).
// Alle Personen und Angaben hier sind erfunden.
import { isAwaitingConfirmation } from "../src/lib/partner-sync";
import { confirmPartnerBooking, listPartnerAppointments, receivePartnerAppointment } from "../src/lib/partner-api.server";
import { partnerAppointmentSchema } from "../src/lib/partner-api.schema";
import { listOwnSinglesForPartner, loadPartnerSingles } from "../src/lib/partner-singles.server";
import { syncPartnerCalendar } from "../src/lib/partner-sync.server";
import { partnerGuide } from "../src/lib/partner-guide";

type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
let counter = 0;

/** Kleine Datenbank im Speicher. Unbekannte Tabellen und Spalten melden wie im Original einen Fehler. */
const COLUMNS: Record<string, string[]> = {
  customer_notes: "id email pseudonym phone vorlieben tabus admin_note created_at updated_at".split(" "),
  bookings: "id slot_id guest_name guest_email duration message status admin_note created_at updated_at requested_start duration_minutes anzahlung bar confirmation_note anzahlung_paid guest_phone anzahlung_method anzahlung_paid_at completed_at cash_received_at fully_paid deposit_exemption_reason deposit_guarantor studio_override studio_address_override restzahlung_method".split(" "),
  availability_slots: "id starts_at ends_at location location_address status is_hidden is_duo is_content_shoot duo_partner buffer_minutes created_at updated_at".split(" "),
};
const like = (pattern: string) =>
  new RegExp(`^${pattern.replace(/\\([%_\\])|([%_])|([.*+?^${}()|[\]])/g, (_m, esc, wild, special) => esc ? `\\${esc === "\\" ? "\\" : esc}`.replace(/\\([%_])/, "$1") : wild === "%" ? "[^]*" : wild === "_" ? "[^]" : `\\${special}`)}$`);
const files: Record<string, string> = {};
const db: any = {
  storage: {
    getBucket: async () => ({ data: { public: false }, error: null }),
    from: () => ({
      download: async (file: string) => files[file] === undefined
        ? { data: null, error: { message: "Object not found" } } : { data: { text: async () => files[file] }, error: null },
      upload: async (file: string, body: string) => { files[file] = body; return { error: null }; },
    }),
  },
  from(table: string) {
    if (!COLUMNS[table]) throw new Error(`Unbekannte Tabelle ${table}`);
    const filters: Array<(row: Row) => boolean> = [];
    let action = "select", payload: Row = {}, single = false, problem: string | null = null;
    const check = (column: string) => {
      if (column !== "*" && !COLUMNS[table]!.includes(column)) problem ??= `column ${table}.${column} does not exist`;
    };
    const time = (value: any) => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? Date.parse(value) : value);
    const add = (column: string, test: (value: any) => boolean) => { check(column); filters.push((row) => test(row[column])); return query; };
    const query: any = {
      select: (columns = "*") => { columns.replace(/\w+\([^)]*\)/g, "").split(",").map((c: string) => c.trim()).filter(Boolean).forEach(check); return query; },
      insert: (row: Row) => { action = "insert"; payload = row; Object.keys(row).forEach(check); return query; },
      update: (row: Row) => { action = "update"; payload = row; Object.keys(row).forEach(check); return query; },
      delete: () => { action = "delete"; return query; },
      order: () => query, limit: () => query, range: () => query,
      single: () => { single = true; return query; }, maybeSingle: () => { single = true; return query; },
      eq: (c: string, v: any) => add(c, (x) => x === v),
      in: (c: string, v: any[]) => add(c, (x) => v.includes(x)),
      lt: (c: string, v: any) => add(c, (x) => time(x) < time(v)),
      gt: (c: string, v: any) => add(c, (x) => time(x) > time(v)),
      gte: (c: string, v: any) => add(c, (x) => time(x) >= time(v)),
      like: (c: string, v: string) => add(c, (x) => like(v).test(x ?? "")),
      ilike: (c: string, v: string) => add(c, (x) => like(v.toLowerCase()).test((x ?? "").toLowerCase())),
      then: (resolve: any, reject: any) => Promise.resolve().then(() => {
        if (problem) return { data: null, error: { message: problem } };
        if (action === "insert") {
          const row = { id: `neu-${++counter}`, ...payload };
          tables[table]!.push(row);
          return { data: row, error: null };
        }
        const hits = tables[table]!.filter((row) => filters.every((test) => test(row)));
        if (action === "update") hits.forEach((row) => Object.assign(row, payload));
        if (action === "delete") tables[table] = tables[table]!.filter((row) => !hits.includes(row));
        const data = hits.map((row) => table === "bookings" ? { ...row, availability_slots: tables.availability_slots!.find((s) => s.id === row.slot_id) ?? null } : { ...row });
        return { data: single ? data[0] ?? null : data, error: null };
      }).then(resolve, reject),
    };
    return query;
  },
};

const YEAR = new Date().getUTCFullYear() + 1;
const DAY = `${YEAR}-02-15`; // Winterzeit: 19:00 Berlin = 18:00 UTC
const reset = (data: { slots?: Row[]; bookings?: Row[]; notes?: Row[] } = {}) => {
  tables.availability_slots = data.slots ?? [];
  tables.bookings = data.bookings ?? [];
  tables.customer_notes = data.notes ?? [];
};
const slot = (more: Row = {}): Row => ({
  id: "s1", starts_at: `${DAY}T18:00:00Z`, ends_at: `${DAY}T20:00:00Z`, status: "booked", location: "Studio Test",
  is_duo: true, duo_partner: "Jolie Berrie", is_content_shoot: false, is_hidden: false, buffer_minutes: 30, ...more,
});
const booking = (more: Row = {}): Row => ({
  id: "b1", slot_id: "s1", guest_name: "Test Person", guest_email: "manuell+1@intern.local", guest_phone: null,
  message: "Quelle: Telegram", admin_note: null, status: "confirmed", requested_start: `${DAY}T18:00:00Z`,
  duration_minutes: 120, bar: 450, anzahlung: 150, ...more,
});
const send = (more: Row = {}) => receivePartnerAppointment(db, partnerAppointmentSchema.parse({
  id: "j1", status: "bestaetigt", datum: DAY, uhrzeit: "19:00", dauer_minuten: 120, name: "Test Person",
  email: "gast@example.com", whatsapp: "+49 000 111", vorlieben: "Latex", tabus: "Nadeln", safeword: "Birne",
  gesundheit: "Knie", preis: 999, ...more,
}));

const tests: Record<string, () => Promise<Array<[string, boolean]>>> = {
  "Alle Angaben gehen zu Jolie, Internes und Beträge nicht": async () => {
    reset({
      slots: [slot()],
      bookings: [
        booking({ message: "Quelle: Telegram\n\nKontakt: +49 000 222\n\nErfahrung:\nviel\n\nVorlieben & Wünsche:\nFesseln", admin_note: "Tabus & Grenzen:\nWachs\n\nGEHEIM1\n\nVor Ort Zahlungsmethode: Bar" }),
        booking({ id: "alt", slot_id: null, requested_start: "2020-01-01T12:00:00Z", message: "Tabus & Grenzen:\nStrom" }),
        booking({ id: "fremd", slot_id: null, requested_start: "2020-01-01T12:00:00Z", guest_name: "Andere Person", guest_email: "x@example.com", message: "Tabus & Grenzen:\nFREMD" }),
      ],
      notes: [{ id: "n1", email: "manuell+1@intern.local", pseudonym: "Test Person", vorlieben: "Latex", tabus: "Nadeln", phone: null,
        admin_note: "GEHEIM2\n\n[[CRM_SAFEWORD]]\nBirne\n[[/CRM_SAFEWORD]]\n\n[[CRM_GESUNDHEIT]]\nKnie\n[[/CRM_GESUNDHEIT]]\n\n[[CRM_WUENSCHE]]\nStiefel\n[[/CRM_WUENSCHE]]\n\n[[CRM_SONDERREGELUNGEN]]\nGEHEIM3\n[[/CRM_SONDERREGELUNGEN]]" }],
    });
    const [item, ...rest] = await listPartnerAppointments(db);
    const all = JSON.stringify(item ?? {});
    return [
      ["genau ein Termin", Boolean(item) && rest.length === 0],
      ["Tag, Uhrzeit, Dauer, Ort", item?.datum === DAY && item?.uhrzeit === "19:00" && item?.dauer_minuten === 120 && item?.ort === "Studio Test"],
      ["Name und WhatsApp", item?.name === "Test Person" && item?.whatsapp === "+49 000 222"],
      ["Safeword aus dem Kundenprofil", item?.safeword === "Birne"],
      ["Vorlieben aus Buchung und Profil", ["Fesseln", "Latex"].every((v) => item?.vorlieben?.includes(v))],
      ["Tabus aus Notiz, Profil und älterem Termin", ["Wachs", "Nadeln", "Strom"].every((v) => item?.tabus?.includes(v))],
      ["Gesundheit, Wünsche, Nachricht", item?.gesundheit === "Knie" && item?.wuensche === "Stiefel" && Boolean(item?.nachricht?.includes("viel"))],
      ["keine internen Vermerke", !/GEHEIM|Zahlungsmethode/.test(all)],
      ["keine fremden Kundendaten", !all.includes("FREMD")],
      ["kein Betrag, keine Anzahlung", !/450|150|"(bar|anzahlung|preis)"/.test(all)],
    ];
  },
  "Safeword aus Notiz oder älterem Termin": async () => {
    reset({ slots: [slot()], bookings: [booking({ admin_note: "Safeword: Rot\nVor Ort Zahlungsmethode: Bar" })] });
    const fromNote = (await listPartnerAppointments(db))[0]?.safeword;
    reset({ slots: [slot()], bookings: [booking(), booking({ id: "alt", slot_id: null, requested_start: "2020-01-01T12:00:00Z", guest_email: "a@example.com", message: "Safeword:\nBlau" })] });
    const older = (await listPartnerAppointments(db))[0];
    return [["aus der Notiz", fromNote === "Rot"], ["aus älterem Termin", older?.safeword === "Blau"], ["E-Mail aus älterem Termin", older?.email === "a@example.com"]];
  },
  "Nur Termine mit Jolie": async () => {
    reset({ slots: [slot({ is_duo: false, duo_partner: null })], bookings: [booking()] });
    const single = await listPartnerAppointments(db);
    reset({ slots: [slot({ duo_partner: "Andere Kollegin" })], bookings: [booking()] });
    return [["Single bleibt hier", single.length === 0], ["andere Kollegin bleibt hier", (await listPartnerAppointments(db)).length === 0]];
  },
  "Fehlender Termin wird ergänzt, Betrag bleibt offen": async () => {
    reset();
    const result = await send();
    await send();
    const row = tables.bookings![0] ?? {};
    const profile = tables.customer_notes![0] ?? {};
    return [
      ["eingetragen, nicht doppelt", result.ergebnis === "eingetragen" && tables.bookings!.length === 1],
      ["Betrag und Anzahlung offen", row.bar === 0 && row.anzahlung === 0 && !row.anzahlung_paid && !row.deposit_exemption_reason],
      ["Angaben im Termin", ["Latex", "Nadeln", "Birne", "Knie"].every((v) => row.message?.includes(v))],
      ["Angaben im Kundenprofil", profile.tabus === "Nadeln" && Boolean(profile.admin_note?.includes("Birne"))],
    ];
  },
  "Vorhandenes wird nie überschrieben": async () => {
    reset({
      slots: [slot()], bookings: [booking({ guest_phone: "+49 999", message: "MEIN TEXT", admin_note: "MEINE NOTIZ" })],
      notes: [{ id: "n1", email: "manuell+1@intern.local", pseudonym: "Test Person", vorlieben: null, tabus: "Wachs", admin_note: "INTERN" }],
    });
    const result = await send();
    const row = tables.bookings![0]!;
    const profile = tables.customer_notes![0]!;
    return [
      ["kein zweiter Termin", result.ergebnis === "aktualisiert" && tables.bookings!.length === 1],
      ["Telefon, Text, Beträge bleiben", row.guest_phone === "+49 999" && row.message === "MEIN TEXT" && row.bar === 450 && row.anzahlung === 150],
      ["Notiz bleibt", row.admin_note.startsWith("MEINE NOTIZ")],
      ["Tabus ergänzt statt ersetzt", profile.tabus.startsWith("Wachs") && profile.tabus.includes("Nadeln")],
      ["leere Felder gefüllt", profile.vorlieben === "Latex" && profile.admin_note.includes("Birne") && profile.admin_note.startsWith("INTERN")],
    ];
  },
  "Name und Angaben kommen auch aus dem eigenen CRM": async () => {
    const crmNote = { id: "n1", email: "manuell+9@intern.local", pseudonym: "Test Person", phone: null, vorlieben: "Latex", tabus: "Wachs",
      admin_note: "[[CRM_SAFEWORD]]\nBirne\n[[/CRM_SAFEWORD]]\n\n[[CRM_PSEUDONYME]]\nSir Test\n[[/CRM_PSEUDONYME]]" };
    const old = booking({ id: "alt", slot_id: null, requested_start: "2020-01-01T12:00:00Z", guest_email: "manuell+9@intern.local", message: "Quelle: WhatsApp\n\nKontakt: +49 170 1234567" });
    const fresh = (more: Row = {}) => ({ name: null, email: null, whatsapp: null, vorlieben: null, tabus: null, safeword: null, gesundheit: null, ...more });
    const run = async (input: Row, more: Parameters<typeof reset>[0] = {}) => {
      reset({ bookings: [{ ...old }], notes: [{ ...crmNote }], ...more });
      const result: Row = await send(fresh(input));
      return { result, row: tables.bookings!.find((b) => b.id !== "alt") ?? {}, item: (await listPartnerAppointments(db))[0] };
    };
    const byPhone = await run({ whatsapp: "0170 1234567" });
    const byName = await run({ name: "test person" });
    const byAlias = await run({ name: "Sir Test" });
    const firstOnly = await run({ name: "Test" });
    const nobody = await run({});
    const auto = booking({ guest_name: "Kunde von Jolie", guest_email: "manuell+5@intern.local", message: "x" });
    const otherAuto = booking({ id: "alt2", slot_id: null, requested_start: "2020-02-01T12:00:00Z", guest_name: "Kunde von Jolie", guest_email: "manuell+6@intern.local", message: "Tabus & Grenzen:\nFREMD" });
    reset({ slots: [slot()], bookings: [{ ...auto }, otherAuto], notes: [{ ...crmNote }] });
    const nameless = (await listPartnerAppointments(db))[0];
    await send(fresh({ id: "lv-b1", name: "Test Person", tabus: "Wachs\n\nNadeln" }));
    await send(fresh({ id: "lv-b1", name: "Test Person", tabus: "Nadeln\n\nWachs" }));
    const filled = tables.bookings![0]!, profile = tables.customer_notes![0]!;
    const unknown = await send(fresh({ id: "lv-gibtsnicht" }));
    return [
      ["Name über die Nummer gefunden", byPhone.row.guest_name === "Test Person" && byPhone.row.guest_email === "manuell+9@intern.local"],
      ["Name über den vollen Namen gefunden", byName.row.guest_email === "manuell+9@intern.local" && byName.row.guest_phone === "+49 170 1234567"],
      ["Name über früheres Pseudonym gefunden", byAlias.row.guest_name === "Test Person" && Boolean(byAlias.row.admin_note?.includes("Name bei Jolie: Sir Test"))],
      ["Angaben aus dem CRM gehen zu Jolie", [byPhone, byName, byAlias].every(({ item }) => item?.name === "Test Person" && item?.safeword === "Birne" && item?.tabus === "Wachs")],
      ["Nur der Vorname ordnet niemanden zu", firstOnly.row.guest_name === "Test" && firstOnly.item?.safeword === null],
      ["Fehlender Name wird gemeldet", nobody.result.name_fehlt === true && byPhone.result.name_fehlt === false],
      ["Platzhalter geht nie als Name raus", nobody.item?.name === null && nameless?.name === null],
      ["Kunden ohne Namen werden nicht vermischt", !JSON.stringify(nameless).includes("FREMD")],
      ["Jolie kann Name und Angaben nachreichen", filled.guest_name === "Test Person" && filled.guest_email === "manuell+9@intern.local" && !filled.admin_note?.includes("lv-b1")],
      ["Bekanntes wird nicht doppelt angehängt", profile.tabus.match(/Wachs/g)?.length === 1 && profile.tabus.match(/Nadeln/g)?.length === 1],
      ["Unbekannter Termin wird nicht angelegt", unknown.ergebnis === "unbekannt" && tables.bookings!.length === 2],
    ];
  },
  "Nachricht, eigener Betrag und Bestätigung": async () => {
    const pushes: Row[] = ((globalThis as any).__jolieTestPush = []);
    reset({ notes: [{ id: "n1", email: "manuell+9@intern.local", pseudonym: "Test Person", phone: null, vorlieben: "Latex", tabus: "Wachs", admin_note: null }] });
    await send({ name: null, email: null, whatsapp: null });
    const row = tables.bookings![0]!;
    const waiting = isAwaitingConfirmation(row.admin_note) && row.status === "confirmed" && tables.availability_slots![0]?.status === "booked";
    const pushed = pushes.length === 1 && /bestätigen/.test(`${pushes[0]!.title} ${pushes[0]!.body}`);
    await confirmPartnerBooking(db, { id: row.id, name: "Test Person", gesamt: 600, anzahlung: 150, zahlungsart: "PayPal", erhalten_am: `${YEAR - 1}-12-01` });
    const done = tables.bookings![0]!;
    const confirmed = JSON.stringify([done.bar, done.anzahlung, done.anzahlung_paid]);
    await send();
    const again = await confirmPartnerBooking(db, { id: row.id, name: "X", gesamt: 1, anzahlung: 0, zahlungsart: null, erhalten_am: null }).then(() => false, () => true);
    const item = (await listPartnerAppointments(db))[0];
    return [
      ["Zeit sofort belegt, Bestätigung offen", waiting], ["Nachricht aufs Handy", pushed],
      ["Betrag und Anzahlung gespeichert", confirmed === "[450,150,true]" && done.anzahlung_method === "PayPal"],
      ["Danach bestätigt, Zuordnung bleibt", !isAwaitingConfirmation(done.admin_note) && Boolean(done.admin_note?.includes("Jolie-Termin-ID: j1"))],
      ["Name gesetzt und mit dem CRM verbunden", done.guest_name === "Test Person" && done.guest_email === "manuell+9@intern.local"],
      ["Erneutes Senden ändert Betrag und Bestätigung nicht", JSON.stringify([done.bar, done.anzahlung, done.anzahlung_paid]) === confirmed && !isAwaitingConfirmation(done.admin_note) && pushes.length === 1],
      ["Nicht zweimal bestätigbar", again],
      ["Bestätigung und Beträge gehen nicht zu Jolie", !/Bestätigung|450|"(bar|anzahlung)"/.test(JSON.stringify(item))],
    ];
  },
  "Single-Termine gegenseitig sehen, nur Uhrzeiten": async () => {
    const realFetch = globalThis.fetch;
    let booked: Row[] = [];
    globalThis.fetch = (async () => Response.json({ termine: [{ datum: DAY, raum: "Studio" }], gebucht: { [DAY]: booked } })) as typeof fetch;
    const pushes: Row[] = ((globalThis as any).__jolieTestPush = []);
    const clear = () => { for (const file of Object.keys(files)) delete files[file]; pushes.length = 0; };
    const later = () => { const s = JSON.parse(files["partner-sync-jolie.json"]!); for (const e of Object.values<Row>(s.seen)) e.sinceMs = 0; files["partner-sync-jolie.json"] = JSON.stringify(s); };
    const open = slot({ id: "s2", starts_at: `${DAY}T09:00:00Z`, ends_at: `${DAY}T17:00:00Z`, status: "open", duo_partner: "OPTIONAL_DUO::Jolie Berrie" });
    try {
      clear(); reset({ slots: [slot(), open], bookings: [booking()] });
      booked = [{ von: 13, bis: 14 }, { von: 19, bis: 21 }];
      await syncPartnerCalendar(db);
      const waits = pushes.length === 0;
      later(); await syncPartnerCalendar(db); await syncPartnerCalendar(db);
      const singles = await loadPartnerSingles(db);
      const once = pushes.length === 1 && tables.bookings!.length === 1 && tables.availability_slots!.length === 2;
      const guess = singles.length === 1 && singles[0]!.startMs === Date.parse(`${DAY}T12:00:00Z`) && !singles[0]!.sicher && singles[0]!.frei;
      const result = await send({ id: "s-1", art: "single", uhrzeit: "13:00", dauer_minuten: 60, name: "GEHEIM", tabus: "GEHEIM" });
      const sure = await loadPartnerSingles(db);
      const secret = !JSON.stringify([files, tables]).includes("GEHEIM") && tables.bookings!.length === 1;
      tables.bookings!.push(booking({ id: "b2", slot_id: null, guest_name: "Eigener Gast", requested_start: `${DAY}T12:30:00Z`, duration_minutes: 60, admin_note: "Session-Art: Single" }));
      const taken = (await loadPartnerSingles(db))[0]?.frei === false;
      const mine = await listOwnSinglesForPartner(db);
      const shared = await listPartnerAppointments(db);
      await send({ id: "s-1", art: "single", status: "abgesagt" });
      booked = []; await syncPartnerCalendar(db);
      const gone = (await loadPartnerSingles(db)).length === 0;
      clear(); reset({ slots: [slot({ is_duo: false, duo_partner: null })] });
      await send({ id: "s-2", art: "single" });
      const otherDay = (await loadPartnerSingles(db)).length === 0;
      return [
        ["Kommt vielleicht noch als Duo: erst abwarten", waits], ["Eine Nachricht, kein Termin angelegt", once],
        ["Eigener Termin erkannt, Duo nicht doppelt", guess],
        ["Als Single gemeldet", result.ergebnis === "single_gemerkt" && sure.length === 1 && sure[0]!.sicher],
        ["Keine Kundendaten von Singles gespeichert", secret], ["Eigener Termin zur selben Zeit erkannt", taken],
        ["Jolie sieht nur die Uhrzeit", JSON.stringify(mine) === JSON.stringify([{ datum: DAY, uhrzeit: "13:30", dauer_minuten: 60 }])],
        ["Single steht nicht bei den Duo-Terminen", shared.length === 1 && shared[0]!.id === "b1"],
        ["Abgesagter Single verschwindet", gone], ["Andere Tage bleiben privat", otherDay],
      ];
    } finally { globalThis.fetch = realFetch; clear(); }
  },
  "Belegte Zeit, Verschiebung und Absage ändern nichts": async () => {
    const outcome = async (more: Row) => {
      reset({ slots: [slot(more)] });
      const result = await send();
      return result.ergebnis === "konflikt" && tables.bookings!.length === 0 && tables.availability_slots!.length === 1;
    };
    const busy = await outcome({ duo_partner: null, is_duo: false });
    const single = await outcome({ status: "open", is_duo: false, duo_partner: null });
    reset();
    await send();
    const before = JSON.stringify(tables.bookings);
    const moved = await send({ uhrzeit: "21:00" });
    const cancelled = await send({ status: "abgesagt" });
    return [
      ["belegt", busy], ["Single-Fenster", single],
      ["Verschiebung nur gemeldet", moved.ergebnis === "verschiebung_gemeldet"], ["Absage nur gemeldet", cancelled.ergebnis === "absage_gemeldet"],
      ["Termin unverändert", JSON.stringify(tables.bookings) === before],
    ];
  },
  "Anleitung für Jolie nennt alle Felder": async () => {
    reset({ slots: [slot()], bookings: [booking()] });
    const guide = partnerGuide("TEST");
    const fields = Object.keys((await listPartnerAppointments(db))[0] ?? { fehlt: 1 }).map((field) => [field, guide.includes(`"${field}"`)] as [string, boolean]);
    return [...fields, ["Single-Zeiten", guide.includes('"art": "single"') && guide.includes('"single_zeiten"')], ["Name ist immer dabei", guide.includes("Der Name muss immer dabei sein") && guide.includes('"name_fehlt"')], ["Kundenkartei und Bestätigung", guide.includes("KUNDENKARTEI") && guide.includes("Noch zu bestätigen")]];
  },
};

async function runTests() {
  const failed: string[] = [];
  for (const [title, test] of Object.entries(tests)) {
    try {
      for (const [name, ok] of await test()) if (!ok) failed.push(`${title}: ${name}`);
    } catch (error) {
      failed.push(`${title}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return failed;
}

// Direkt beim Laden ausführen: Danach können keine Dateien mehr nachgeladen werden.
export const failed = await runTests();
