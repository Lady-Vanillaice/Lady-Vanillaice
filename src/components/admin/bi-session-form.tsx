import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { DEFAULT_STUDIOS, type StudioOption } from "@/lib/studio.functions";
import type { CustomerRow } from "@/lib/customers.functions";
import { ContactChoice } from "@/components/admin/customer-contact-field";
import { sourceWay, type ContactWay } from "@/lib/customer-contact";
import { LanguageChoice } from "@/components/admin/customer-language-field";
import type { CustomerLanguage } from "@/lib/customer-language";

export type BiSessionGuest = {
  guest_name: string;
  guest_contact: string | null;
  guest_email: string | null;
  language: CustomerLanguage | null;
  contact_way: ContactWay | null;
  total_amount: number;
  deposit_amount: number;
  deposit_method: string | null;
  deposit_paid_at: string | null;
  deposit_exemption_reason: "regular_customer" | "trust" | "exception" | "colleague_guarantees" | null;
  onsite_method: string | null;
  note: string | null;
};

export type BiSessionValues = {
  starts_at: string;
  ends_at: string;
  location: string;
  source: string | null;
  guests: BiSessionGuest[];
};

const METHODS = ["Überweisung", "PayPal", "Bar", "Karte", "Sonstige"];
const ONSITE_METHODS = ["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"];

/** Auf volle 5 € runden (Regel der Person). */
function round5(value: number) {
  return Math.round(value / 5) * 5;
}

function euro(text: string) {
  const value = Number(text.replace(/\s|€/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : NaN;
}

type GuestDraft = {
  name: string;
  contact: string;
  email: string;
  language: CustomerLanguage | null;
  contact_way: ContactWay | null;
  price: string;
  deposit: string;
  depositMethod: string;
  depositDate: string;
  exemption: "" | "regular_customer" | "trust" | "exception" | "colleague_guarantees";
  onsiteMethod: string;
  note: string;
};

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
const emptyGuest = (): GuestDraft => ({
  name: "", contact: "", email: "", language: null, contact_way: null, price: "", deposit: "", depositMethod: "Überweisung",
  depositDate: today(), exemption: "", onsiteMethod: "Bar", note: "",
});

function berlinWallTimeToDate(day: string, time: string, nextDay = false) {
  const [year, month, datePart] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wallTime = Date.UTC(year, month - 1, datePart + (nextDay ? 1 : 0), hour, minute);
  let candidate = new Date(wallTime);

  const getOffset = (date: Date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    const representedAsUtc = Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second"),
    );
    return representedAsUtc - date.getTime();
  };

  candidate = new Date(wallTime - getOffset(candidate));
  candidate = new Date(wallTime - getOffset(candidate));
  return candidate;
}


export function BiSessionForm({
  onCreate,
  pending,
  customers = [],
  studios,
}: {
  onCreate: (values: BiSessionValues) => Promise<unknown>;
  pending: boolean;
  customers?: CustomerRow[];
  studios?: StudioOption[];
}) {
  const availableStudios = useMemo(() => (studios && studios.length > 0 ? studios : DEFAULT_STUDIOS), [studios]);
  const [date, setDate] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:00");
  const [location, setLocation] = useState("");
  const [room, setRoom] = useState("");
  const [source, setSource] = useState("Telegram");
  const [guests, setGuests] = useState<GuestDraft[]>([emptyGuest(), emptyGuest()]);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const studioValue = location || `${availableStudios[0]?.name ?? "Studio60"}, ${availableStudios[0]?.address ?? ""}`;
  const customerNames = useMemo(
    () => Array.from(new Set(customers.flatMap((c) => [c.note?.pseudonym, ...c.names]).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, "de")),
    [customers],
  );

  const update = (index: number, patch: Partial<GuestDraft>) =>
    setGuests((list) => list.map((g, i) => (i === index ? { ...g, ...patch } : g)));

  const pickCustomer = (index: number, name: string) => {
    const lower = name.trim().toLocaleLowerCase("de");
    const customer = customers.find((c) => [c.note?.pseudonym, ...c.names].some((n) => n && n.toLocaleLowerCase("de") === lower));
    if (!customer) { update(index, { name }); return; }
    update(index, {
      name,
      contact: customer.note?.phone || customer.phones[0] || "",
      email: customer.email && !customer.email.endsWith("@intern.local") ? customer.email : "",
      language: null,
      contact_way: null,
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(false);
    if (!date) { setErr("Bitte ein Datum wählen."); return; }
    const values: BiSessionGuest[] = [];
    for (const [i, g] of guests.entries()) {
      const label = `Kunde ${i + 1}`;
      if (!g.name.trim()) { setErr(`${label}: Bitte Name oder Pseudonym eintragen.`); return; }
      const price = round5(euro(g.price));
      if (!Number.isFinite(price) || price <= 0) { setErr(`${label}: Bitte den Preis eintragen.`); return; }
      const deposit = g.exemption ? 0 : euro(g.deposit);
      if (!g.exemption) {
        if (!Number.isFinite(deposit) || deposit <= 0) { setErr(`${label}: Bitte die erhaltene Anzahlung eintragen.`); return; }
        if (deposit > price) { setErr(`${label}: Die Anzahlung ist höher als der Preis.`); return; }
        if (!g.depositDate) { setErr(`${label}: Bitte das Datum der Anzahlung eintragen.`); return; }
      }
      const email = g.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr(`${label}: Die E-Mail-Adresse stimmt nicht.`); return; }
      values.push({
        guest_name: g.name.trim(),
        guest_contact: g.contact.trim() || null,
        guest_email: email || null,
        language: g.language,
        contact_way: g.contact_way ?? sourceWay(source),
        total_amount: price,
        deposit_amount: deposit,
        deposit_method: g.exemption ? null : g.depositMethod,
        deposit_paid_at: g.exemption ? null : g.depositDate,
        deposit_exemption_reason: g.exemption || null,
        onsite_method: g.onsiteMethod || null,
        note: g.note.trim() || null,
      });
    }
    const startsAt = berlinWallTimeToDate(date, start);
    const endsAt = berlinWallTimeToDate(date, end, end <= start);
    const fullLocation = room.trim() ? `${studioValue} — Raum ${room.trim()}` : studioValue;
    try {
      await onCreate({
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        location: fullLocation,
        source: source.trim() || null,
        guests: values,
      });
      setOk(true);
      setDate("");
      setRoom("");
      setGuests([emptyGuest(), emptyGuest()]);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Fehler beim Speichern");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-[0.7rem] text-vanilla/55 leading-relaxed">
        Ein Termin mit zwei Kunden gleichzeitig. Die Zeit wird einmal im Kalender gesperrt. Jeder Kunde hat seinen eigenen Preis, seine eigene Anzahlung und zahlt den Rest separat vor Ort. Beide stehen einzeln im Terminplan und einzeln im Kassenbuch.
      </p>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-3 sm:col-span-1">
          <label className="eyebrow block mb-1">Datum</label>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input-luxe !py-2" />
        </div>
        <div>
          <label className="eyebrow block mb-1">Von</label>
          <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className="input-luxe !py-2" />
        </div>
        <div>
          <label className="eyebrow block mb-1">Bis</label>
          <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className="input-luxe !py-2" />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="eyebrow block mb-1">Standort</label>
          <select value={studioValue} onChange={(e) => setLocation(e.target.value)} className="input-luxe !py-2">
            {availableStudios.map((s) => <option key={s.id} value={`${s.name}, ${s.address}`}>{s.name} · {s.address}</option>)}
          </select>
        </div>
        <div>
          <label className="eyebrow block mb-1">Raum (optional)</label>
          <input value={room} onChange={(e) => setRoom(e.target.value)} className="input-luxe !py-2" />
        </div>
        <div>
          <label className="eyebrow block mb-1">Quelle</label>
          <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Telegram, WhatsApp …" className="input-luxe !py-2" />
        </div>
      </div>

      <datalist id="bi-session-customers">
        {customerNames.map((n) => <option key={n} value={n} />)}
      </datalist>

      {guests.map((g, i) => {
        const price = round5(euro(g.price));
        const deposit = g.exemption ? 0 : euro(g.deposit);
        const rest = Number.isFinite(price) && Number.isFinite(deposit) ? Math.max(0, price - deposit) : null;
        return (
          <fieldset key={i} className="border border-champagne/25 p-4 space-y-3">
            <legend className="px-2 eyebrow text-champagne">Kunde {i + 1}</legend>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="eyebrow block mb-1">Name / Pseudonym</label>
                <input list="bi-session-customers" required value={g.name} onChange={(e) => pickCustomer(i, e.target.value)} className="input-luxe !py-2" />
              </div>
              <div>
                <label className="eyebrow block mb-1">Telefon / Kontakt</label>
                <input value={g.contact} onChange={(e) => update(i, { contact: e.target.value })} className="input-luxe !py-2" />
              </div>
              <div>
                <label className="eyebrow block mb-1">E-Mail (optional)</label>
                <input type="email" value={g.email} onChange={(e) => update(i, { email: e.target.value })} className="input-luxe !py-2" />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <LanguageChoice email={g.email} value={g.language} onChange={(language) => update(i, { language })} />
              <ContactChoice email={g.email} phone={g.contact} value={g.contact_way ?? sourceWay(source)} onChange={(contact_way) => update(i, { contact_way })} />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="eyebrow block mb-1">Preis für diesen Kunden (€)</label>
                <input inputMode="decimal" required value={g.price} onChange={(e) => update(i, { price: e.target.value })} onBlur={() => { const p = round5(euro(g.price)); if (Number.isFinite(p) && p > 0) update(i, { price: String(p) }); }} placeholder="z. B. 300" className="input-luxe !py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="eyebrow block mb-1">Anzahlung</label>
                <select value={g.exemption} onChange={(e) => update(i, { exemption: e.target.value as GuestDraft["exemption"] })} className="input-luxe !py-2">
                  <option value="">Anzahlung erhalten</option>
                  <option value="regular_customer">Keine Anzahlung – Stammkunde</option>
                  <option value="trust">Keine Anzahlung – Vertrauensbasis</option>
                  <option value="exception">Keine Anzahlung – Ausnahme</option>
                  <option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option>
                </select>
              </div>
            </div>
            {!g.exemption && (
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="eyebrow block mb-1">Anzahlung Betrag (€)</label>
                  <input inputMode="decimal" value={g.deposit} onChange={(e) => update(i, { deposit: e.target.value })} placeholder="z. B. 100" className="input-luxe !py-2" />
                </div>
                <div>
                  <label className="eyebrow block mb-1">Anzahlungsmethode</label>
                  <select value={g.depositMethod} onChange={(e) => update(i, { depositMethod: e.target.value })} className="input-luxe !py-2">
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="eyebrow block mb-1">Anzahlung erhalten am</label>
                  <input type="date" value={g.depositDate} onChange={(e) => update(i, { depositDate: e.target.value })} className="input-luxe !py-2" />
                </div>
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="eyebrow block mb-1">Rest vor Ort zahlt er mit</label>
                <select value={g.onsiteMethod} onChange={(e) => update(i, { onsiteMethod: e.target.value })} className="input-luxe !py-2">
                  {ONSITE_METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="eyebrow block mb-1">Notiz (optional)</label>
                <input value={g.note} onChange={(e) => update(i, { note: e.target.value })} className="input-luxe !py-2" />
              </div>
            </div>
            {rest != null && (
              <p className="text-xs text-vanilla/60">Rest vor Ort: <strong className="text-champagne">{rest.toLocaleString("de-DE")} €</strong></p>
            )}
          </fieldset>
        );
      })}

      {err && <div className="text-xs text-destructive">{err}</div>}
      {ok && <div className="text-xs text-green-300">Bi-Session gespeichert. Beide Kunden stehen jetzt im Terminplan und im Kassenbuch.</div>}
      <button type="submit" disabled={pending} className="btn-gold w-full !py-3">
        <Users size={14} /> {pending ? "Speichere…" : "Bi-Session speichern"}
      </button>
    </form>
  );
}
