import { PrepBanner } from "@/components/admin/prep-banner";
import { ContactChoice, useContact } from "@/components/admin/customer-contact-field";
import { guessContactWay, messageApp, messageLink, phoneWay, sourceWay, type ContactWay } from "@/lib/customer-contact";
import { whatsappNumber } from "@/lib/countdown-share";
import { LanguageChoice } from "@/components/admin/customer-language-field";
import type { CustomerLanguage } from "@/lib/customer-language";
import { CustomPartnerEditor } from "@/components/admin/custom-partner-editor";
import { CustomRequestPanel } from "@/components/admin/custom-request-panel";
import { useEffect, useState } from "react";
import { formatMinHours, setSlotMinDuration } from "@/lib/slot-min-duration.functions";
import { setSlotDayType } from "@/lib/slot-day-type.functions";
import { listMinTotalDays, minTotalDayKey } from "@/lib/calendar-min-total-days.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEuro, latexSurchargeLine, parseEuroInput } from "@/lib/latex-surcharge";
import { PREP_PACKAGES, PREP_PRICES_SLUG, berlinDateKey, daysBetween, parsePrepPrices, prepDates, prepMessageBlock, prepMessagesLabel, prepPrice, prepSurchargeLine, type PrepPaket } from "@/lib/preparation";
import { getSiteContent } from "@/lib/site-content.functions";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  CalendarPlus,
  Calendar,
  MapPin,
  MessageCircle,
  MessageSquare,
  CheckCircle2,
  ChevronDown,
  XCircle,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import type { CustomerRow } from "@/lib/customers.functions";
import { DEFAULT_STUDIOS, type StudioOption } from "@/lib/studio.functions";
import { isPrivateLocation, markPrivateLocation, realLocation } from "@/lib/slot-location";

const ADMIN_TIME_ZONE = "Europe/Berlin";

function berlinOffsetMinutes(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  const representedAsUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return (representedAsUtc - date.getTime()) / 60_000;
}

function berlinWallTimeToDate(date: string, time: string, nextDay = false) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wallTime = Date.UTC(year, month - 1, day + (nextDay ? 1 : 0), hour, minute);
  let candidate = new Date(wallTime);
  candidate = new Date(wallTime - berlinOffsetMinutes(candidate) * 60_000);
  // Re-evaluate at the resulting instant so DST transition dates stay correct.
  candidate = new Date(wallTime - berlinOffsetMinutes(candidate) * 60_000);
  return candidate;
}

export type Slot = {
  id: string;
  starts_at: string;
  ends_at: string;
  location: string;
  is_duo: boolean;
  is_content_shoot: boolean;
  duo_partner: string | null;
  status: "open" | "held" | "booked";
  internal_note: string | null;
  buffer_minutes?: number | null;
  is_hidden?: boolean;
};

export type Booking = {
  id: string;
  slot_id: string | null;
  guest_name: string;
  guest_email: string;
  guest_phone: string | null;
  duration: string | null;
  duration_minutes: number | null;
  requested_start: string | null;
  studio_override?: string | null;
  message: string;
  status: "pending" | "confirmed" | "cancelled" | "declined" | "rescheduling" | "waiting_deposit" | "open";
  admin_note: string | null;
  created_at: string;
  anzahlung_paid?: boolean | null;
  deposit_exemption_reason?: "regular_customer" | "trust" | "exception" | "colleague_guarantees" | "spontaneous" | null;
  completed_at?: string | null;
  cash_received_at?: string | null;
  fully_paid?: boolean | null;
};

export type DeclineReason = "services_not_offered" | "slot_taken" | "not_yet_offered" | "no_response";

const DECLINE_REASONS: { value: DeclineReason; label: string }[] = [
  { value: "services_not_offered", label: "Leistungen biete ich nicht an" },
  { value: "slot_taken", label: "Termin schon belegt" },
  { value: "not_yet_offered", label: "Praktik noch nicht im Angebot" },
  { value: "no_response", label: "Keine Antwort erhalten" },
];

export function StatusBadge({ status }: { status: Slot["status"] }) {
  const map = {
    open: { label: "Offen", cls: "bg-champagne/15 text-champagne" },
    held: { label: "Reserviert", cls: "bg-bordeaux/30 text-vanilla" },
    booked: { label: "Gebucht", cls: "bg-vanilla/15 text-vanilla" },
  } as const;
  const s = map[status];
  return <span className={`text-[0.6rem] uppercase tracking-[0.2em] px-2 py-0.5 ${s.cls}`}>{s.label}</span>;
}

export function BookingStatusBadge({ status }: { status: Booking["status"] }) {
  const map = {
    pending: { label: "Neu", cls: "bg-champagne/15 text-champagne" },
    confirmed: { label: "Bestätigt", cls: "bg-green-700/30 text-green-200" },
    declined: { label: "Abgelehnt", cls: "bg-bordeaux/40 text-vanilla" },
    cancelled: { label: "Storniert", cls: "bg-vanilla/10 text-vanilla/60" },
    rescheduling: { label: "Neuer Termin", cls: "bg-sky-700/30 text-sky-200" },
    waiting_deposit: { label: "Anzahlung offen", cls: "bg-amber-700/30 text-amber-200" },
    open: { label: "Neuer Termin", cls: "bg-sky-700/30 text-sky-200" },
  } as const;
  const s = map[status];
  return <span className={`text-[0.6rem] uppercase tracking-[0.2em] px-2 py-1 ${s.cls}`}>{s.label}</span>;
}

export function DeclineButton({
  disabled,
  onPick,
}: {
  disabled: boolean;
  onPick: (reason: DeclineReason) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-bordeaux/60 text-bordeaux hover:bg-bordeaux/10 disabled:opacity-30"
      >
        <XCircle size={12} className="inline mr-1" /> Ablehnen
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute z-50 mt-1 left-0 w-72 bg-card border border-champagne/30 shadow-xl">
            <div className="px-3 py-2 text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/55 border-b border-champagne/15">
              Grund wählen — Mail geht raus
            </div>
            {DECLINE_REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onPick(r.value);
                }}
                className="block w-full text-left px-3 py-2 text-xs text-vanilla/80 hover:bg-bordeaux/10 hover:text-bordeaux border-b border-champagne/10 last:border-b-0"
              >
                {r.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function InlineDeleteButton({
  guestName,
  pending,
  onConfirm,
}: {
  guestName: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  if (!armed) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => setArmed(true)}
        className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-bordeaux/50 text-bordeaux hover:bg-bordeaux/10 disabled:opacity-30 inline-flex items-center gap-1"
      >
        <Trash2 size={12} /> Löschen
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 border border-bordeaux/50 bg-bordeaux/10 px-3 py-2">
      <span className="text-[0.65rem] text-vanilla/85">
        „{guestName}" löschen?
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={onConfirm}
        className="text-[0.6rem] uppercase tracking-[0.2em] px-2 py-1 border border-bordeaux bg-bordeaux/30 text-vanilla hover:bg-bordeaux/50 disabled:opacity-40"
      >
        {pending ? "…" : "Ja"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setArmed(false)}
        className="text-[0.6rem] uppercase tracking-[0.2em] px-2 py-1 border border-vanilla/30 text-vanilla/70 hover:bg-vanilla/5 disabled:opacity-40"
      >
        Nein
      </button>
    </span>
  );
}

/** Datum mit Uhrzeit von–bis, z. B. „28.12.2026 · 17:30 – 20:30“. */
function bookingWhen(b: Booking, slot?: Slot) {
  const start = b.requested_start ?? slot?.starts_at;
  if (!start) return "";
  const end = b.requested_start
    ? b.duration_minutes ? new Date(new Date(b.requested_start).getTime() + b.duration_minutes * 60_000) : null
    : slot ? new Date(slot.ends_at) : null;
  return `${format(new Date(start), "dd.MM.yyyy · HH:mm")}${end ? ` – ${format(end, "HH:mm")}` : ""}`;
}

/** Hat der Kunde WhatsApp angegeben? Die Nummer kann auch nur im Buchungstext stehen. */
function GivenWhatsApp({ b }: { b: Booking }) {
  const number = whatsappNumber(b.guest_phone, b.message);
  const way = guessContactWay({ phone: b.guest_phone, message: b.message, email: b.guest_email });
  const viaWhatsApp = sourceWay(b.message?.match(/^Quelle:\s*(.+)$/m)?.[1]) === "whatsapp";
  if (!number && !viaWhatsApp) return <span className="text-vanilla/45"><MessageCircle size={12} className="inline mr-1.5" />Kein WhatsApp angegeben</span>;
  return <span className="text-green-300"><MessageCircle size={12} className="inline mr-1.5" />{messageApp(phoneWay(way))}{number ? `: ${b.guest_phone?.trim() || `+${number}`}` : " (ohne Nummer)"}</span>;
}

/** Aufgeklappt: Nummer antippen öffnet direkt den Chat. */
function WhatsAppLink({ b, number }: { b: Booking; number: string }) {
  const way = phoneWay(useContact({ bookingId: b.id, email: b.guest_email, phone: number }).way);
  return (
    <a {...messageLink(way, { number })} className="inline-block text-green-300 hover:underline">
      <MessageCircle size={12} className="inline mr-1.5" />{messageApp(way)}: {b.guest_phone?.trim() || `+${number}`}
    </a>
  );
}

/** Hinweis bei Anfragen: Der Tag findet erst ab insgesamt 3 Stunden statt und steht noch nicht fest. */
function MinTotalDayNote({ b }: { b: Booking }) {
  const load = useServerFn(listMinTotalDays);
  const waiting = Boolean(b.requested_start) && (b.status === "pending" || b.status === "waiting_deposit");
  const { data } = useQuery({ queryKey: ["calendar-min-total-days"], queryFn: () => load(), enabled: waiting });
  if (!waiting || !b.requested_start) return null;
  const key = minTotalDayKey(b.requested_start);
  if (!data?.some((day) => day.date === key && !day.reached)) return null;
  return (
    <div className="mb-3 border border-champagne/50 bg-champagne/10 p-3 text-xs text-vanilla/85">
      Dieser Tag findet erst ab 3 Stunden statt. Fest gebucht sind noch keine 3 Stunden.
    </div>
  );
}

export function BookingCard({
  b,
  slot,
  onConfirm,
  onDecline,
  onDelete,
  pending,
  inbox = false,
}: {
  b: Booking;
  slot?: Slot;
  onConfirm: () => void;
  onDecline: (reason: DeclineReason) => void;
  onDelete: () => void;
  pending: boolean;
  inbox?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const when = bookingWhen(b, slot);
  const number = whatsappNumber(b.guest_phone, b.message);
  const place = b.studio_override?.trim() || (slot ? realLocation(slot.location) : "");
  const hiddenPlace = slot && isPrivateLocation(slot.location) && <span className="ml-1 text-champagne/70">(öffentlich verborgen)</span>;

  // Termin-Anfragen: zugeklappt nur Name, Datum, Uhrzeit, Ort und Status.
  if (inbox && !open) {
    return (
      <button type="button" aria-expanded={false} onClick={() => setOpen(true)}
        className="block w-full bg-card border border-champagne/15 p-4 text-left hover:border-champagne/40">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 break-words font-display text-xl text-vanilla">{b.guest_name}</span>
          <span className="flex shrink-0 items-center gap-2"><BookingStatusBadge status={b.status} /><ChevronDown size={16} className="text-champagne" /></span>
        </span>
        <span className="mt-2 block text-sm text-vanilla/80"><Calendar size={12} className="inline mr-1.5 text-champagne" />{when || "Noch kein Datum"}</span>
        {place && <span className="mt-1 block text-sm text-vanilla/65"><MapPin size={12} className="inline mr-1.5 text-champagne" />{place}{hiddenPlace}</span>}
        <span className="mt-1 block text-sm"><GivenWhatsApp b={b} /></span>
      </button>
    );
  }

  return (
    <div className="bg-card border border-champagne/15 p-5">
      {inbox && <button type="button" aria-expanded onClick={() => setOpen(false)}
        className="mb-3 flex w-full items-center justify-end gap-1 text-[0.65rem] uppercase tracking-[0.2em] text-champagne">
        Zuklappen <ChevronDown size={16} className="rotate-180" />
      </button>}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="font-display text-xl text-vanilla">{b.guest_name}</div>
          <a href={`mailto:${b.guest_email}`} className="text-xs text-champagne hover:underline">{b.guest_email}</a>
          <div className="mt-1 text-sm">{number ? <WhatsAppLink b={b} number={number} /> : <GivenWhatsApp b={b} />}</div>
          {!number && b.guest_phone && <div className="text-xs text-vanilla/70 mt-0.5">{b.guest_phone}</div>}
        </div>
        <BookingStatusBadge status={b.status} />
      </div>

      <MinTotalDayNote b={b} />
      <div className="mb-3 empty:hidden">
        <PrepBanner message={b.message} adminNote={b.admin_note} start={b.requested_start ?? slot?.starts_at} />
      </div>

      {(slot || b.requested_start) && (
        <div className="text-xs text-vanilla/65 mb-3 flex flex-wrap gap-x-4 gap-y-1">
          <span><Calendar size={11} className="inline mr-1" />
            {when}
          </span>
          {place && <span><MapPin size={11} className="inline mr-1" />{place}{hiddenPlace}</span>}
          {b.duration && <span>· {b.duration}</span>}
        </div>
      )}

      <div className="mb-3">
        <div className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 mb-1">
          Session-Übersicht
        </div>
        <p className="text-sm text-vanilla/75 leading-relaxed bg-anthracite/40 p-3 border border-champagne/10 whitespace-pre-line">
          <MessageSquare size={11} className="inline mr-1 text-champagne" />
          {b.message}
        </p>
      </div>

      {b.duration === "Custom Content" && <><CustomPartnerEditor bookingId={b.id} message={b.message} /><CustomRequestPanel bookingId={b.id} message={b.message} /></>}

      {b.admin_note && (
        <div className="mb-3">
          <div className="text-[0.6rem] uppercase tracking-[0.2em] text-champagne/70 mb-1">
            Deine Notiz
          </div>
          <p className="text-sm text-vanilla/75 leading-relaxed bg-champagne/5 p-3 border border-champagne/20 whitespace-pre-line">
            {b.admin_note}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {inbox && <Link to="/admin/buchung/$id" params={{ id: b.id }}
          className="btn-gold !py-2 !px-3 !text-[0.65rem]">Öffnen & bearbeiten</Link>}
        {!inbox && <button
          disabled={b.status === "confirmed" || pending}
          onClick={onConfirm}
          className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
        >
          <CheckCircle2 size={12} className="inline mr-1" /> Termin fixieren
        </button>}
        {!inbox && <DeclineButton
          disabled={b.status === "declined" || pending}
          onPick={onDecline}
        />}
        {!inbox && <Link
          to="/admin/buchung/$id"
          params={{ id: b.id }}
          className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-vanilla/30 text-vanilla/75 hover:bg-vanilla/5"
        >
          Details
        </Link>}
        {!inbox && <InlineDeleteButton
          guestName={b.guest_name}
          pending={pending}
          onConfirm={onDelete}
        />}

      </div>

      <div className="mt-3 text-[0.65rem] text-vanilla/35">
        Eingegangen: {format(new Date(b.created_at), "dd.MM.yyyy HH:mm", { locale: de })}
      </div>
    </div>
  );
}

export function NewSlotForm({
  onCreate,
  pending,
  studios = DEFAULT_STUDIOS,
}: {
  onCreate: (v: { starts_at: string; ends_at: string; location: string; is_duo?: boolean; is_content_shoot?: boolean; duo_partner?: string | null; internal_note?: string; buffer_minutes?: number; is_hidden?: boolean }) => Promise<unknown>;
  pending: boolean;
  studios?: StudioOption[];
}) {
  const [date, setDate] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:00");
  const [hasSecondWindow, setHasSecondWindow] = useState(false);
  const [secondStart, setSecondStart] = useState("20:00");
  const [secondEnd, setSecondEnd] = useState("22:00");
  const [location, setLocation] = useState("Studio60, Gärtnerstraße 60, 80992 München");
  const [room, setRoom] = useState("");
  const [hideLocation, setHideLocation] = useState(false);
  const [isDuo, setIsDuo] = useState(false);
  const [isDuoOptional, setIsDuoOptional] = useState(false);
  const [duoPartner, setDuoPartner] = useState("");
  const [showDuoPartner, setShowDuoPartner] = useState(true);
  const setDayTypeFn = useServerFn(setSlotDayType);
  const [isContentShoot, setIsContentShoot] = useState(false);
  const [note, setNote] = useState("");
  const [buffer, setBuffer] = useState(30);
  const [isHidden, setIsHidden] = useState(true);
  const [minMinutes, setMinMinutes] = useState("");
  const setMinDurationFn = useServerFn(setSlotMinDuration);
  const minDurationQc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!date) {
      setErr("Bitte ein Datum wählen.");
      return;
    }
    let starts_at = berlinWallTimeToDate(date, start);
    let ends_at = berlinWallTimeToDate(date, end, end <= start);
    // Zeiten zwischen 0:00 und 6:00 Uhr: meistens ist die Nacht NACH dem
    // gewählten Tag gemeint (z. B. Verlängerung bis 2:00 Uhr früh).
    if (start < "06:00" && !hasSecondWindow) {
      const [y, m, d] = date.split("-").map(Number);
      const label = `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.`;
      const nextLabel = (() => {
        const next = new Date(Date.UTC(y, m - 1, d + 1));
        return `${String(next.getUTCDate()).padStart(2, "0")}.${String(next.getUTCMonth() + 1).padStart(2, "0")}.`;
      })();
      const nightAfter = confirm(
        `${start}–${end} Uhr: Meinst du die Nacht nach dem ${label} (also ${nextLabel} früh)?\n\nOK = Nacht nach dem ${label}${start === "00:00" ? " – das Zeitfenster hängt dann direkt am " + label + " und wird dort angezeigt" : ""}\nAbbrechen = ${label} früh morgens`,
      );
      if (nightAfter) {
        // Ab 0:00 Uhr: Start eine Minute vor Mitternacht, damit das Zeitfenster
        // zum gewählten Tag gehört (Kunden sehen trotzdem ab 0:00 Uhr).
        starts_at = start === "00:00"
          ? berlinWallTimeToDate(date, "23:59")
          : berlinWallTimeToDate(date, start, true);
        ends_at = berlinWallTimeToDate(date, end, true);
        if (ends_at.getTime() <= starts_at.getTime()) {
          setErr("Bitte eine Endzeit nach der Startzeit wählen.");
          return;
        }
      }
    }
    const secondStartsAt = berlinWallTimeToDate(date, secondStart);
    const secondEndsAt = berlinWallTimeToDate(
      date,
      secondEnd,
      secondEnd <= secondStart,
    );
    if (hasSecondWindow && secondStartsAt.getTime() < ends_at.getTime() && secondEndsAt.getTime() > starts_at.getTime()) {
      setErr("Die beiden Zeitfenster dürfen sich nicht überschneiden.");
      return;
    }
    if ((isDuo || isDuoOptional) && !duoPartner.trim()) {
      setErr("Bitte den Namen der Duo-Partnerin angeben.");
      return;
    }
    try {
      const fullLocation = room.trim() ? `${location} — Raum ${room.trim()}` : location;
      const sharedValues = {
        location: markPrivateLocation(fullLocation, hideLocation),
        is_duo: isDuo || isDuoOptional,
        is_content_shoot: isContentShoot,
        duo_partner: isDuoOptional ? `OPTIONAL_DUO::${duoPartner.trim()}` : isDuo ? duoPartner.trim() : null,
        internal_note: note || undefined,
        buffer_minutes: buffer,
        is_hidden: isHidden,
      };
      const created: unknown[] = [];
      created.push(await onCreate({
        starts_at: starts_at.toISOString(),
        ends_at: ends_at.toISOString(),
        ...sharedValues,
      }));
      if (hasSecondWindow) {
        created.push(await onCreate({
          starts_at: secondStartsAt.toISOString(),
          ends_at: secondEndsAt.toISOString(),
          ...sharedValues,
        }));
      }
      // Name der Kollegin nur im Admin merken, wenn „anzeigen“ aus ist.
      const firstId = (created[0] as { id?: string } | null)?.id;
      if ((isDuo || isDuoOptional) && !showDuoPartner && duoPartner.trim() && firstId) {
        await setDayTypeFn({ data: { id: firstId, mode: isDuoOptional ? "single_or_duo" : "duo", partner: duoPartner.trim(), hide_partner: true } });
        await minDurationQc.invalidateQueries({ queryKey: ["admin-slots"] });
        await minDurationQc.invalidateQueries({ queryKey: ["hidden-duo-names"] });
      }
      // Extra-Zeit: Mindestbuchung direkt für die neuen Zeitfenster speichern.
      if (minMinutes) {
        for (const row of created) {
          const id = (row as { id?: string } | null)?.id;
          if (id) await setMinDurationFn({ data: { id, minutes: Number(minMinutes) } });
        }
        await minDurationQc.invalidateQueries({ queryKey: ["slot-min-durations"] });
      }
      setDate(""); setRoom(""); setHideLocation(false); setNote(""); setIsDuo(false); setIsDuoOptional(false); setDuoPartner(""); setShowDuoPartner(true); setIsContentShoot(false); setBuffer(30); setIsHidden(true); setHasSecondWindow(false); setMinMinutes("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <form onSubmit={submit} className="bg-card border border-champagne/15 p-5 space-y-3">
      <div className="border-b border-champagne/15 pb-3">
        <div className="eyebrow text-champagne mb-1">Zeitfenster anlegen</div>
        <p className="text-xs text-vanilla/55 leading-relaxed">
          Das ist kein fester Kundentermin. Es ist nur der Zeitraum, in dem Kunden später frei buchen können. Für mehrere Blöcke am selben Tag legst du einfach mehrere Zeitfenster an.
        </p>
      </div>
      <div className="border border-champagne/15 bg-anthracite/20 p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="eyebrow block mb-1">Datum</label>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input-luxe !py-2" />
          </div>
          <div>
            <label className="eyebrow block mb-1">1. Zeitfenster von</label>
            <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className="input-luxe !py-2" />
          </div>
          <div>
            <label className="eyebrow block mb-1">1. Zeitfenster bis</label>
            <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className="input-luxe !py-2" />
          </div>
        </div>

        {hasSecondWindow && (
          <div className="grid grid-cols-1 gap-3 border-t border-champagne/15 pt-4 sm:grid-cols-2">
            <div>
              <label className="eyebrow block mb-1">2. Zeitfenster von</label>
              <input type="time" required value={secondStart} onChange={(e) => setSecondStart(e.target.value)} className="input-luxe !py-2" />
            </div>
            <div>
              <label className="eyebrow block mb-1">2. Zeitfenster bis</label>
              <input type="time" required value={secondEnd} onChange={(e) => setSecondEnd(e.target.value)} className="input-luxe !py-2" />
            </div>
          </div>
        )}

        <p className="text-[0.65rem] text-vanilla/45">
          Über Mitternacht? Einfach z. B. 22:00 bis 02:00 eintragen – das Zeitfenster bleibt beim gewählten Tag. Ist das letzte Zeitfenster schon gebucht, kannst du auch 00:00 bis 02:00 für denselben Tag anlegen.
        </p>
        <button
          type="button"
          onClick={() => setHasSecondWindow((value) => !value)}
          className="text-[0.65rem] uppercase tracking-[0.18em] text-champagne hover:text-vanilla transition"
        >
          {hasSecondWindow ? "– Zweites Zeitfenster entfernen" : "+ Zweites Zeitfenster an diesem Tag"}
        </button>
        <p className="text-[0.65rem] text-vanilla/45">
          Ideal, wenn du zum Beispiel vormittags und abends verfügbar bist. Beide Zeitfenster erhalten dieselben Angaben unten.
        </p>
      </div>
      <div>
        <label className="eyebrow block mb-1">Standort</label>
        <select value={location} onChange={(e) => setLocation(e.target.value)} className="input-luxe !py-2">
          {studios.map((studio) => <option key={studio.id} value={`${studio.name}, ${studio.address}`}>{studio.name} · {studio.address}</option>)}
        </select>
      </div>
      {/* Eigener Wrapper: styles.css überschreibt den Text des ersten <label> direkt im Formular (Duo-Schalter). */}
      <div>
      <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
        <input
          type="checkbox"
          checked={!hideLocation}
          onChange={(e) => setHideLocation(!e.target.checked)}
          className="mt-0.5 accent-[var(--color-champagne)]"
        />
        <span>
          <span className="text-champagne">Studio im Kalender anzeigen</span> — Haken aus: auf der Homepage steht dann „Ort wird nach der Buchungsbestätigung bekannt gegeben“. Du siehst das Studio weiterhin hier im Admin, und es steht in der Bestätigung an den Kunden.
        </span>
      </label>
      </div>
      <div>
        <label className="eyebrow block mb-1">Raum (optional)</label>
        <input
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="z. B. Raum 1, Dungeon, Medizinzimmer …"
          className="input-luxe !py-2"
        />
        <p className="text-[0.65rem] text-vanilla/45 mt-1">Optional — muss nicht angegeben werden, um den Termin im Kalender anzuzeigen.</p>
      </div>
      <div>
        <label className="eyebrow block mb-1">Mindestbuchung (Extra-Zeit)</label>
        <select value={minMinutes} onChange={(e) => setMinMinutes(e.target.value)} className="input-luxe">
          <option value="">Keine – normales Zeitfenster</option>
          {[60, 90, 120, 150, 180, 240, 300, 360].map((m) => (
            <option key={m} value={m}>mind. {formatMinHours(m)} – im Kalender als „Extra“</option>
          ))}
        </select>
        <p className="mt-1 mb-4 text-[0.65rem] text-vanilla/50">
          Für einzelne Stunden, die du zusätzlich anbietest: Der Tag erscheint öffentlich mit „Extra“, der freien Zeit und der Mindestbuchung. Kürzere Buchungen sind nicht möglich.
        </p>
        <label className="eyebrow block mb-1">Pause zwischen Terminen</label>
        <select
          value={buffer}
          onChange={(e) => setBuffer(Number(e.target.value))}
          className="input-luxe !py-2"
        >
          <option value={30}>30 Minuten</option>
          <option value={45}>45 Minuten</option>
          <option value={60}>60 Minuten</option>
        </select>
        <p className="text-[0.65rem] text-vanilla/45 mt-1">Standardmäßig sind 30 Minuten ausgewählt.</p>
      </div>
      <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
        <input
          type="checkbox"
          checked={isDuo}
          onChange={(e) => { setIsDuo(e.target.checked); if (e.target.checked) setIsDuoOptional(false); }}
          className="mt-0.5 accent-[var(--color-champagne)]"
        />
        <span>
          Nur Duo-Sessions anbieten — Kunden können bei diesem Termin keine Single-Session auswählen.
        </span>
      </label>
      <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
        <input
          type="checkbox"
          checked={isDuoOptional}
          onChange={(e) => { setIsDuoOptional(e.target.checked); if (e.target.checked) setIsDuo(false); }}
          className="mt-0.5 accent-[var(--color-champagne)]"
        />
        <span>
          Duo-Session möglich — Kunden können zwischen Duo und Single wählen.
        </span>
      </label>
      {(isDuo || isDuoOptional) && (
        <div>
          <label className="eyebrow block mb-1">Duo-Partnerin</label>
          <input
            value={duoPartner}
            onChange={(e) => setDuoPartner(e.target.value)}
            placeholder="z. B. Lady Selena"
            className="input-luxe !py-2"
          />
          <label className="mt-2 flex items-center gap-2 text-xs text-vanilla/70 cursor-pointer">
            <input type="checkbox" checked={showDuoPartner} onChange={(e) => setShowDuoPartner(e.target.checked)} />
            Name im Kalender anzeigen
          </label>
          <p className="text-[0.65rem] text-vanilla/45 mt-1">
            {showDuoPartner ? "Wird im Kalender groß neben dem Datum angezeigt." : "Name steht nur im Admin. Öffentlich steht nur Duo/Flex."}
          </p>
        </div>
      )}
      <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
        <input
          type="checkbox"
          checked={isContentShoot}
          onChange={(e) => setIsContentShoot(e.target.checked)}
          className="mt-0.5 accent-[var(--color-champagne)]"
        />
        <span>
          Als Content-Dreh markieren — wird im Kalender sichtbar mit <span className="text-champagne">Content</span> gekennzeichnet.
        </span>
      </label>
      <div>
        <label className="eyebrow block mb-1">Interne Notiz (optional)</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} className="input-luxe !py-2" placeholder="Nur für dich sichtbar" />
      </div>
      <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
        <input
          type="checkbox"
          checked={isHidden}
          onChange={(e) => setIsHidden(e.target.checked)}
          className="mt-0.5 accent-[var(--color-champagne)]"
        />
        <span>
          Zunächst <span className="text-champagne">unsichtbar</span> anlegen — das Zeitfenster ist nur intern sichtbar und erscheint noch nicht auf dem öffentlichen Kalender. Du kannst es später freigeben.
        </span>
      </label>
      {err && <div className="text-xs text-destructive">{err}</div>}
      <button type="submit" disabled={pending} className="btn-gold w-full !py-3">
        <Plus size={14} /> Zeitfenster hinzufügen
      </button>
    </form>
  );
}
export type ManualBookingValues = {
  starts_at: string;
  ends_at: string;
  location: string;
  guest_name: string;
  guest_contact?: string | null;
  guest_email?: string | null;
  /** null = nicht angetippt: gespeicherte Sprache oder Deutsch */
  language?: CustomerLanguage | null;
  contact_way?: ContactWay | null;
  calendar_day_type?: "single" | "duo";
  calendar_duo_partner?: string | null;
  source?: string | null;
  internal_note?: string | null;
  preferences?: string | null;
  outfit?: string | null;
  taboos?: string | null;
  health_notes?: string | null;
  booking_type: "single" | "duo" | "content" | "custom_content";
  duo_partner?: string | null;
  total_amount: number;
  deposit_amount: number;
  deposit_method: string | null;
  deposit_paid_at: string | null;
  deposit_exemption_reason: "regular_customer" | "trust" | "exception" | "colleague_guarantees" | "spontaneous" | null;
  onsite_method: string | null;
  onsite_paid_at: string | null;
  deposit_pending?: boolean;
  liegezeit_only: boolean;
  liegezeit_duration_minutes: number | null;
  liegezeit_type: "beaufsichtigt" | "unbeaufsichtigt" | null;
};

export function ManualBookingForm({
  onCreate,
  pending,
  customers = [],
  studios = DEFAULT_STUDIOS,
  initialCustomer = null,
}: {
  onCreate: (v: ManualBookingValues) => Promise<unknown>;
  pending: boolean;
  customers?: CustomerRow[];
  /** Kunde aus dem Homepage-Chat: Formular gleich mit seinen Angaben füllen. */
  initialCustomer?: CustomerRow | null;
  studios?: StudioOption[];
}) {
  const [date, setDate] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:00");
  const [location, setLocation] = useState(
    "Studio60, Gärtnerstraße 60, 80992 München",
  );
  const [room, setRoom] = useState("");
  const [guestName, setGuestName] = useState("");
  const [source, setSource] = useState("Telegram");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [language, setLanguage] = useState<CustomerLanguage | null>(null);
  const [contactWay, setContactWay] = useState<ContactWay | null>(null);
  const [calendarDayType, setCalendarDayType] = useState<"single" | "duo">("single");
  const [calendarDuoPartner, setCalendarDuoPartner] = useState("");
  const [note, setNote] = useState("");
  const [preferences, setPreferences] = useState("");
  const [outfit, setOutfit] = useState("");
  const [taboos, setTaboos] = useState("");
  const [healthNotes, setHealthNotes] = useState("");
  const [bookingType, setBookingType] =
    useState<"single" | "duo" | "content">("single");
  const [entryMode, setEntryMode] = useState<"session" | "liegezeit" | "session_liegezeit">("session");
  const liegezeitOnly = entryMode === "liegezeit";
  const hasLiegezeit = entryMode === "session_liegezeit";
  const [duoPartner, setDuoPartner] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [shortSessionPrice, setShortSessionPrice] = useState("");
  const [onsiteMethod, setOnsiteMethod] = useState("Bar");
const [liegezeitDuration, setLiegezeitDuration] = useState("60");
  const [liegezeitFrom, setLiegezeitFrom] = useState("");
  const [liegezeitTo, setLiegezeitTo] = useState("");
  // Minuten zwischen zwei Uhrzeiten (über Mitternacht: z. B. 22:00–08:00 = 600).
  const minutesBetween = (from: string, to: string) => {
    if (!/^\d{2}:\d{2}$/.test(from) || !/^\d{2}:\d{2}$/.test(to)) return null;
    const [fh, fm] = from.split(":").map(Number);
    const [th, tm] = to.split(":").map(Number);
    let diff = th * 60 + tm - (fh * 60 + fm);
    if (diff <= 0) diff += 24 * 60;
    return diff;
  };
  const liegezeitRangeMinutes = liegezeitOnly ? minutesBetween(start, liegezeitTo) : minutesBetween(liegezeitFrom, liegezeitTo);
  const [liegezeitType, setLiegezeitType] = useState<"beaufsichtigt" | "unbeaufsichtigt">("unbeaufsichtigt");
  const [liegezeitSurcharge, setLiegezeitSurcharge] = useState("");
  const [latexSurcharge, setLatexSurcharge] = useState("");
  const [prepPaket, setPrepPaket] = useState<PrepPaket | "">("");
  const [prepAmount, setPrepAmount] = useState("");
  const getContentFn = useServerFn(getSiteContent);
  const prepPricesQ = useQuery({ queryKey: ["site-content", PREP_PRICES_SLUG], queryFn: () => getContentFn({ data: { slug: PREP_PRICES_SLUG } }), staleTime: 5 * 60_000 });
  const prepTodayKey = berlinDateKey(new Date());
  const prepDays = date ? daysBetween(prepTodayKey, date) : 0;
  // Rechner: Preis nach Tagen bis zum Termin, auf 5 € gerundet (bleibt änderbar).
  useEffect(() => {
    if (!prepPaket || !date) { setPrepAmount(""); return; }
    setPrepAmount(String(prepPrice(parsePrepPrices(prepPricesQ.data?.body)[prepPaket], prepDays)));
  }, [prepPaket, date, prepDays, prepPricesQ.data?.body]);
  const [depositExemptionReason, setDepositExemptionReason] = useState<ManualBookingValues["deposit_exemption_reason"]>(null);
  const [depositMethod, setDepositMethod] = useState("Überweisung");
  const [depositPaidAt, setDepositPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [onsitePaidAt, setOnsitePaidAt] = useState("");
  const [depositPending, setDepositPending] = useState(false);
  const [savedAsPending, setSavedAsPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const matchingCustomers = guestName.trim()
    ? customers.filter((customer) => {
        const query = guestName.trim().toLocaleLowerCase("de-DE");
        return [customer.note?.pseudonym, ...customer.names].filter(Boolean).some((name) => String(name).toLocaleLowerCase("de-DE").startsWith(query));
      }).slice(0, 8)
    : [];

  const selectCustomer = (customer: CustomerRow) => {
    const name = customer.note?.pseudonym || customer.names[0] || "";
    const phone = customer.note?.phone || customer.phones[0] || "";
    const profile = {
      vorlieben: customer.note?.vorlieben || customer.booking_profile.vorlieben,
      tabus: customer.note?.tabus || customer.booking_profile.tabus,
      gesundheit: customer.note?.gesundheit || customer.booking_profile.gesundheit,
      safeword: customer.note?.safeword || customer.booking_profile.safeword,
      admin: customer.note?.admin_note || null,
    };
    setGuestName(name);
    setContact(phone);
    setEmail(customer.email ?? "");
    setLanguage(null);
    setContactWay(null);
    setPreferences(profile.vorlieben ?? "");
    setTaboos(profile.tabus ?? "");
    setHealthNotes(profile.gesundheit ?? "");
    setNote([
      profile.safeword ? `Safeword: ${profile.safeword}` : null,
      profile.admin ?? null,
    ].filter(Boolean).join("\n"));
    setCustomerOpen(false);
  };

  useEffect(() => {
    if (!initialCustomer) return;
    selectCustomer(initialCustomer);
    setSource("Homepage-Chat");
  }, [initialCustomer?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(false);

    if (!date) {
      setErr("Bitte ein Datum wählen.");
      return;
    }

    if (!guestName.trim()) {
      setErr("Bitte einen Namen oder Pseudonym angeben.");
      return;
    }

    if (!liegezeitOnly && bookingType === "duo" && !duoPartner.trim()) {
      setErr("Bitte die Duo-Partnerin angeben.");
      return;
    }

    if (!liegezeitOnly && bookingType === "single" && calendarDayType === "duo" && !calendarDuoPartner.trim()) {
      setErr("Bitte die Duo-Partnerin für den Duo-Tag angeben.");
      return;
    }

    const sessionPrice = liegezeitOnly ? 0 : Number(totalAmount.replace(",", "."));
    const surcharge = hasLiegezeit || liegezeitOnly ? Number(liegezeitSurcharge.replace(",", ".")) : 0;
    const latexAmount = liegezeitOnly ? 0 : parseEuroInput(latexSurcharge);
    if (latexSurcharge.trim() && !liegezeitOnly && latexAmount <= 0) {
      setErr("Bitte beim Latex-Aufpreis einen gültigen Betrag eintragen oder das Feld leer lassen.");
      return;
    }
    const prepEuro = liegezeitOnly || !prepPaket ? 0 : parseEuroInput(prepAmount);
    if (prepPaket && !liegezeitOnly && prepDays < 1) {
      setErr("Für die Vorbereitung muss der Termin in der Zukunft liegen.");
      return;
    }
    const total = liegezeitOnly ? surcharge : sessionPrice + surcharge + latexAmount + prepEuro;
    const deposit = Number(depositAmount.replace(",", "."));
    const liegezeitMinutes = liegezeitOnly || hasLiegezeit ? liegezeitRangeMinutes ?? NaN : Number(liegezeitDuration);
    if (hasLiegezeit && (!Number.isInteger(liegezeitMinutes) || liegezeitMinutes < 15)) {
      setErr("Bitte bei der Liegezeit die Uhrzeit von und bis eintragen.");
      return;
    }
    if (!liegezeitOnly && (!Number.isFinite(sessionPrice) || sessionPrice <= 0)) {
      setErr("Bitte den Sessionpreis eintragen.");
      return;
    }
    if (liegezeitOnly && (!Number.isInteger(liegezeitMinutes) || liegezeitMinutes < 15 || liegezeitMinutes > 1440)) {
      setErr("Bitte eine Liegezeit zwischen 15 Minuten und 24 Stunden eintragen.");
      return;
    }
    if ((hasLiegezeit || liegezeitOnly) && (!Number.isFinite(surcharge) || surcharge < 0)) {
      setErr("Bitte einen gültigen Liegezeit-Aufschlag eintragen.");
      return;
    }
    if (!depositExemptionReason && (!Number.isFinite(deposit) || deposit <= 0 || deposit > total)) {
      setErr("Die erhaltene Anzahlung muss größer als 0 € und höchstens so hoch wie der Gesamtpreis sein.");
      return;
    }
    const pendingDeposit = depositPending && !liegezeitOnly;
    if (!pendingDeposit && !depositExemptionReason && (!depositMethod.trim() || !depositPaidAt)) {
      setErr("Bitte Zahlungsart und Eingangsdatum der Anzahlung angeben.");
      return;
    }

    const starts_at = berlinWallTimeToDate(date, start);
    const ends_at = liegezeitOnly
      ? new Date(starts_at.getTime() + liegezeitMinutes * 60_000)
      : berlinWallTimeToDate(date, end, end <= start);

    const fullLocation = room.trim()
      ? `${location} — Raum ${room.trim()}`
      : location;

    try {
      const created = await onCreate({
        starts_at: starts_at.toISOString(),
        ends_at: ends_at.toISOString(),
        location: fullLocation,
        guest_name: guestName.trim(),
        guest_contact: contact.trim() || null,
        guest_email: email.trim() || null,
        language,
        contact_way: contactWay ?? sourceWay(source),
        calendar_day_type: bookingType === "single" ? calendarDayType : bookingType === "duo" ? "duo" : "single",
        calendar_duo_partner:
          bookingType === "duo"
            ? duoPartner.trim()
            : bookingType === "single" && calendarDayType === "duo"
              ? calendarDuoPartner.trim()
              : null,
        source: source.trim() || null,
        internal_note: [
          note.trim() || null,
          liegezeitOnly ? `Liegezeit: ${start}–${liegezeitTo} Uhr` : null,
          latexAmount > 0 ? latexSurchargeLine(latexAmount) : null,
          prepPaket && prepEuro > 0 ? `${prepMessageBlock(prepPaket, prepTodayKey, date, prepEuro)}\n\n${prepSurchargeLine(prepEuro)}` : null,
          hasLiegezeit ? `Liegezeit: ${liegezeitFrom}–${liegezeitTo} Uhr (${liegezeitMinutes} Minuten) · ${liegezeitType} · Aufschlag ${surcharge.toLocaleString("de-DE", { style: "currency", currency: "EUR" })} · Sessionpreis ${sessionPrice.toLocaleString("de-DE", { style: "currency", currency: "EUR" })} · Gesamt ${total.toLocaleString("de-DE", { style: "currency", currency: "EUR" })}` : null,
        ].filter(Boolean).join("\n\n") || null,
        preferences: preferences.trim() || null,
        outfit: outfit.trim() || null,
        taboos: taboos.trim() || null,
        health_notes: healthNotes.trim() || null,
        booking_type: bookingType,
        duo_partner:
          bookingType === "duo" ? duoPartner.trim() : null,
        total_amount: total,
        deposit_amount: depositExemptionReason ? 0 : deposit,
        deposit_method: depositMethod.trim(),
        deposit_paid_at: depositExemptionReason || pendingDeposit ? null : depositPaidAt,
        deposit_exemption_reason: pendingDeposit ? null : depositExemptionReason,
        deposit_pending: pendingDeposit,
        onsite_method: onsiteMethod.trim() || null,
        onsite_paid_at: onsitePaidAt || null,
        liegezeit_only: liegezeitOnly,
        liegezeit_duration_minutes: liegezeitOnly ? liegezeitMinutes : null,
        liegezeit_type: liegezeitOnly ? liegezeitType : null,
      });

      setSavedAsPending(pendingDeposit);
      setOk(true);
      setDepositPending(false);
      setDate("");
      setRoom("");
      setGuestName("");
      setContact("");
      setEmail("");
      setLanguage(null);
      setCalendarDayType("single");
      setCalendarDuoPartner("");
      setNote("");
      setPreferences("");
      setOutfit("");
      setTaboos("");
      setHealthNotes("");
      setBookingType("single");
      setEntryMode("session");
      setDuoPartner("");
      setTotalAmount("");
      setDepositAmount("");
      setShortSessionPrice("");
      setOnsiteMethod("Bar");

      setLiegezeitDuration("60");
      setLiegezeitFrom("");
      setLiegezeitTo("");
      setLiegezeitType("unbeaufsichtigt");
      setLiegezeitSurcharge("");
      setLatexSurcharge("");
      setPrepPaket("");
      setDepositExemptionReason(null);
      setDepositMethod("Überweisung");
      setOnsiteMethod("Bar");
      setOnsitePaidAt("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-[0.7rem] text-vanilla/55 leading-relaxed">
        Externe Sessions werden im Kalender gesperrt. Ein Eintrag „Nur Liegezeit“ wird dokumentiert, ohne Session-Zeit zu reservieren.
      </p>

      <div>
        <label className="eyebrow block mb-2">Was möchtest du eintragen?</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button type="button" onClick={() => setEntryMode("session")} className={entryMode === "session" ? "btn-gold !py-2 !px-3 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"}>Nur Session</button>
          <button type="button" onClick={() => setEntryMode("liegezeit")} className={entryMode === "liegezeit" ? "btn-gold !py-2 !px-3 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"}>Nur Liegezeit</button>
          <button type="button" onClick={() => setEntryMode("session_liegezeit")} className={entryMode === "session_liegezeit" ? "btn-gold !py-2 !px-3 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"}>Session + Liegezeit</button>
        </div>
        {liegezeitOnly && <p className="mt-2 text-xs text-vanilla/55">Die Liegezeit kann parallel zu anderen Sessions eingetragen werden.</p>}
      </div>

      <div className={liegezeitOnly ? "grid grid-cols-2 gap-3" : "grid grid-cols-3 gap-3"}>
        <div className={liegezeitOnly ? "" : "col-span-3 sm:col-span-1"}>
          <label className="eyebrow block mb-1">Datum</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-luxe !py-2"
          />
        </div>

        <div>
          <label className="eyebrow block mb-1">Von</label>
          <input
            type="time"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="input-luxe !py-2"
          />
        </div>

        {liegezeitOnly ? (
          <div>
            <label className="eyebrow block mb-1">Bis</label>
            <input type="time" required value={liegezeitTo} onChange={(e) => setLiegezeitTo(e.target.value)} className="input-luxe !py-2" />
            {liegezeitRangeMinutes != null && <p className="mt-1 text-[0.65rem] text-vanilla/50">Dauer: {liegezeitRangeMinutes} Minuten</p>}
          </div>
        ) : (
          <div>
            <label className="eyebrow block mb-1">Bis</label>
            <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className="input-luxe !py-2" />
          </div>
        )}
      </div>

      <div>
        <label className="eyebrow block mb-1">Standort</label>
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="input-luxe !py-2"
        >
          {studios.map((studio) => <option key={studio.id} value={`${studio.name}, ${studio.address}`}>{studio.name} · {studio.address}</option>)}
        </select>
      </div>

      <div>
        <label className="eyebrow block mb-1">Raum (optional)</label>
        <input
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="z. B. Raum 1, Dungeon, Medizinzimmer …"
          className="input-luxe !py-2"
        />
      </div>

      {!liegezeitOnly && (
        <>
      <div>
        <label className="eyebrow block mb-2">Terminart</label>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setBookingType("single");
              setDuoPartner("");
            }}
            className={
              bookingType === "single"
                ? "btn-gold !py-2 !px-3 !text-[0.65rem]"
                : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
            }
          >
            Einzel
          </button>

          <button
            type="button"
            onClick={() => setBookingType("duo")}
            className={
              bookingType === "duo"
                ? "btn-gold !py-2 !px-3 !text-[0.65rem]"
                : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
            }
          >
            Duo
          </button>

          <button
            type="button"
            onClick={() => {
              setBookingType("content");
              setDuoPartner("");
            }}
            className={
              bookingType === "content"
                ? "btn-gold !py-2 !px-3 !text-[0.65rem]"
                : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
            }
          >
            Content
          </button>
        </div>
      </div>

      {bookingType === "single" && (
        <div className="border border-champagne/20 bg-anthracite/20 p-3 space-y-3">
          <div>
            <label className="eyebrow block mb-2">Darstellung im Kalender</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => { setCalendarDayType("single"); setCalendarDuoPartner(""); }}
                className={calendarDayType === "single" ? "btn-gold !py-2 !px-3 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"}
              >
                Normaler Einzeltermin
              </button>
              <button
                type="button"
                onClick={() => setCalendarDayType("duo")}
                className={calendarDayType === "duo" ? "btn-gold !py-2 !px-3 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-3 !text-[0.65rem]"}
              >
                Einzel an Duo-Tag
              </button>
            </div>
          </div>
          {calendarDayType === "duo" && (
            <div>
              <label className="eyebrow block mb-1">Duo-Partnerin des Tages</label>
              <input
                value={calendarDuoPartner}
                onChange={(e) => setCalendarDuoPartner(e.target.value)}
                placeholder="z. B. Lady Selena"
                className="input-luxe !py-2"
                required
              />
              <p className="mt-1 text-[0.65rem] text-vanilla/45">Der Termin bleibt Einzel und wird öffentlich im Duo-Tagesbalken türkis als nur Einzel markiert.</p>
            </div>
          )}
        </div>
      )}

      {bookingType === "duo" && (
        <div>
          <label className="eyebrow block mb-1">
            Duo-Partnerin / Domina
          </label>
          <input
            value={duoPartner}
            onChange={(e) => setDuoPartner(e.target.value)}
            placeholder="z. B. Lady Selena"
            className="input-luxe !py-2"
            required
          />
        </div>
      )}

        </>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="relative">
          <label className="eyebrow block mb-1">Name / Pseudonym</label>
          <input
            value={guestName}
            onChange={(e) => { setGuestName(e.target.value); setCustomerOpen(true); }}
            onFocus={() => setCustomerOpen(true)}
            placeholder="z. B. Markus / Sklave M."
            className="input-luxe !py-2"
            required
            autoComplete="off"
          />
          {customerOpen && matchingCustomers.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-50 border border-champagne/30 bg-card shadow-xl max-h-64 overflow-y-auto">
              {matchingCustomers.map((customer) => {
                const displayName = customer.note?.pseudonym || customer.names[0] || customer.email;
                return <button key={customer.email} type="button" onClick={() => selectCustomer(customer)} className="block w-full text-left px-3 py-2 border-b border-champagne/10 last:border-0 hover:bg-champagne/10"><span className="block text-sm text-vanilla">{displayName}</span><span className="block text-[0.65rem] text-vanilla/50">{customer.email} · {customer.visits_count} vergangene Termine</span></button>;
              })}
            </div>
          )}
        </div>

        <div>
          <label className="eyebrow block mb-1">Quelle</label>
          <select
            value={source}
            onChange={(e) => { setSource(e.target.value); setContactWay(null); }}
            className="input-luxe !py-2"
          >
            <option>WhatsApp</option>
            <option>Nachrichten (SMS)</option>
            <option>E-Mail</option>
            <option>Telegram</option>
            <option>Instagram</option>
            <option>Twitter</option>
            <option>Homepage-Chat</option>
            <option>Persönlich</option>
            <option>Kollegin</option>
          </select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="eyebrow block mb-1">WhatsApp / Telefon / Telegram (optional)</label>
          <input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="+49 … oder @telegram-handle"
            className="input-luxe !py-2"
            autoComplete="tel"
          />
        </div>
        <div>
          <label className="eyebrow block mb-1">E-Mail-Adresse (optional)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="kunde@example.de"
            className="input-luxe !py-2"
            autoComplete="email"
          />
          <p className="mt-1 text-[0.65rem] text-vanilla/45">Ist der Termin fix, bekommt er sofort eine E-Mail mit seinem Countdown-Link. Ohne E-Mail bekommst du eine fertige Nachricht für WhatsApp oder SMS.</p>
        </div>
        <LanguageChoice email={email} value={language} onChange={setLanguage} />
        <ContactChoice email={email} phone={contact} value={contactWay ?? sourceWay(source)} onChange={setContactWay} />
      </div>

      <div className="border border-champagne/20 bg-anthracite/20 p-4 space-y-4">
        <div>
          <div className="eyebrow text-champagne">Persönliche Angaben</div>
          <p className="mt-1 text-[0.7rem] leading-relaxed text-vanilla/55">
            Diese Angaben werden in der Buchung und zusätzlich in der internen Notiz gespeichert.
          </p>
        </div>
        <div>
          <label className="eyebrow block mb-1">Vorlieben &amp; Wünsche (optional)</label>
          <textarea
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            placeholder="Was ist gewünscht? Welche Vorlieben wurden besprochen?"
            rows={3}
            maxLength={2000}
            className="input-luxe !py-2 resize-y"
          />
        </div>
        <div>
          <label className="eyebrow block mb-1">Outfit / Kleidung (optional)</label>
          <textarea
            value={outfit}
            onChange={(e) => setOutfit(e.target.value)}
            placeholder="Outfit-Wunsch oder passende Kleidung für die Session"
            rows={2}
            maxLength={1000}
            className="input-luxe !py-2 resize-y"
          />
        </div>
        <div>
          <label className="eyebrow block mb-1">Tabus &amp; Grenzen (optional)</label>
          <textarea
            value={taboos}
            onChange={(e) => setTaboos(e.target.value)}
            placeholder="Tabus, klare Grenzen und ausgeschlossene Praktiken"
            rows={3}
            maxLength={2000}
            className="input-luxe !py-2 resize-y"
          />
        </div>
        <div>
          <label className="eyebrow block mb-1">Gesundheitliche Hinweise (optional)</label>
          <textarea
            value={healthNotes}
            onChange={(e) => setHealthNotes(e.target.value)}
            placeholder="Allergien, Verletzungen, Medikamente oder andere wichtige Hinweise"
            rows={3}
            maxLength={2000}
            className="input-luxe !py-2 resize-y"
          />
          <p className="mt-1 text-[0.65rem] text-vanilla/45">Nur im geschützten Adminbereich sichtbar.</p>
        </div>
      </div>

      <div>
        <label className="eyebrow block mb-1">
          Weitere interne Notiz (optional)
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Weitere Absprachen oder organisatorische Hinweise"
          rows={3}
          maxLength={2000}
          className="input-luxe !py-2 resize-y"
        />
      </div>

      {liegezeitOnly ? (
      <div className="border border-champagne/25 bg-champagne/[0.04] p-4 space-y-3">
        <div className="eyebrow text-champagne">Liegezeit ohne Session</div>
        <div><label className="eyebrow block mb-1">Art</label><select value={liegezeitType} onChange={(e) => setLiegezeitType(e.target.value as "beaufsichtigt" | "unbeaufsichtigt")} className="input-luxe !py-2"><option value="unbeaufsichtigt">Unbeaufsichtigt</option><option value="beaufsichtigt">Beaufsichtigt</option></select></div>
        <div><label className="eyebrow block mb-1">Liegezeit-Preis (€)</label><div className="grid grid-cols-4 gap-2 mb-2">{[100, 150, 200, 250].map((amount) => <button key={amount} type="button" onClick={() => setLiegezeitSurcharge(String(amount))} className={liegezeitSurcharge === String(amount) ? "btn-gold !py-2 !px-2 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-2 !text-[0.65rem]"}>{amount} €</button>)}</div><input type="number" min={0} step={10} value={liegezeitSurcharge} onChange={(e) => setLiegezeitSurcharge(e.target.value)} className="input-luxe !py-2" placeholder="Preis, 0 € falls kostenlos" /></div>
        <p className="text-xs text-vanilla/65">Preis: {(Number(liegezeitSurcharge.replace(",", ".")) || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="eyebrow block mb-1">Anzahlungsregel</label><select value={depositExemptionReason ?? ""} onChange={(e) => { const value = e.target.value as ManualBookingValues["deposit_exemption_reason"] | ""; setDepositExemptionReason(value || null); if (value) setDepositAmount("0"); }} className="input-luxe !py-2"><option value="">Normale Anzahlung</option><option value="regular_customer">Keine Anzahlung – Stammkunde</option><option value="trust">Keine Anzahlung – Vertrauensbasis</option><option value="exception">Keine Anzahlung – Ausnahme</option><option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option><option value="spontaneous">Keine Anzahlung – Spontaner Termin</option></select></div>
          <div className={depositExemptionReason === "spontaneous" ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlung Betrag (€)</label><input required={!depositExemptionReason} disabled={Boolean(depositExemptionReason)} inputMode="decimal" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="z. B. 150" className="input-luxe !py-2 disabled:opacity-40" /></div>
          <div className={depositExemptionReason === "spontaneous" ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlungsmethode</label><select disabled={Boolean(depositExemptionReason)} value={depositMethod} onChange={(e) => setDepositMethod(e.target.value)} className="input-luxe !py-2 disabled:opacity-40"><option>Überweisung</option><option>PayPal</option><option>Bar</option><option>Karte</option><option>Sonstige</option></select></div>
          <div className={depositExemptionReason === "spontaneous" ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlung erhalten am</label><input required={!depositExemptionReason} disabled={Boolean(depositExemptionReason)} type="date" value={depositPaidAt} onChange={(e) => setDepositPaidAt(e.target.value)} className="input-luxe !py-2 disabled:opacity-40" /></div>
          <div><label className="eyebrow block mb-1">Restzahlung Betrag (€)</label><div className="input-luxe !py-2 opacity-80">{Math.max(0, (Number(liegezeitSurcharge.replace(",", ".")) || 0) - (depositExemptionReason ? 0 : (Number(depositAmount.replace(",", ".")) || 0))).toLocaleString("de-DE")} €</div></div>
          <div><label className="eyebrow block mb-1">Restzahlung erhalten am</label><input type="date" value={onsitePaidAt} onChange={(e) => setOnsitePaidAt(e.target.value)} className="input-luxe !py-2" /></div>
          <div><label className="eyebrow block mb-1">Restzahlung Zahlungsart</label><select value={onsiteMethod} onChange={(e) => setOnsiteMethod(e.target.value)} className="input-luxe !py-2"><option>Bar</option><option>PayPal</option><option>Überweisung</option><option>Karte</option><option>Sonstige</option></select></div>
        </div>
      </div>
      ) : (
      <div className="border border-champagne/25 bg-champagne/[0.04] p-4 space-y-3">
        <div>
          <div className="eyebrow text-champagne">Preis & Zahlung</div>
          <p className="mt-1 text-[0.7rem] text-vanilla/55">Die Anzahlung wird als bereits erhalten gespeichert (außer bei „Anzahlung fehlt noch“). Der Restbetrag wird automatisch berechnet und ins Kassenbuch übernommen.</p>
        </div>
        <label className="flex items-start gap-3 text-xs text-vanilla/75 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
          <input
            type="checkbox"
            checked={depositPending}
            onChange={(e) => { setDepositPending(e.target.checked); if (e.target.checked) setDepositExemptionReason(null); }}
            className="mt-0.5 accent-[var(--color-champagne)]"
          />
          <span>
            <strong className="text-champagne">Anzahlung fehlt noch</strong> — der Termin ist trotzdem sofort im Kalender belegt. Die Anzahlung bleibt als „offen“ markiert, bis du in der Buchung „Anzahlung eingegangen“ antippst.
          </span>
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><label className="eyebrow block mb-1">Kurzsession</label><select value={shortSessionPrice} onChange={(e) => { const value = e.target.value; setShortSessionPrice(value); if (value) setTotalAmount(value); }} className="input-luxe !py-2"><option value="">Preis auswählen</option><option value="60">60 €</option><option value="75">75 €</option><option value="100">100 €</option></select></div>
          <div><label className="eyebrow block mb-1">Anzahlungsregel</label><select disabled={depositPending} value={depositExemptionReason ?? ""} onChange={(e) => { const value = e.target.value as ManualBookingValues["deposit_exemption_reason"] | ""; setDepositExemptionReason(value || null); if (value) setDepositAmount("0"); }} className="input-luxe !py-2"><option value="">Normale Anzahlung</option><option value="regular_customer">Keine Anzahlung – Stammkunde</option><option value="trust">Keine Anzahlung – Vertrauensbasis</option><option value="exception">Keine Anzahlung – Ausnahme</option><option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option><option value="spontaneous">Keine Anzahlung – Spontaner Termin</option></select></div>
          <div className={shortSessionPrice ? "hidden" : ""}><label className="eyebrow block mb-1">Sessionpreis (€)</label><input required={!shortSessionPrice} inputMode="decimal" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="z. B. 500" className="input-luxe !py-2" /></div>
          {!liegezeitOnly && (
            <div>
              <label className="eyebrow block mb-1">Latex-Aufpreis (€, optional)</label>
              <input inputMode="decimal" value={latexSurcharge} onChange={(e) => setLatexSurcharge(e.target.value)} placeholder="z. B. 50" className="input-luxe !py-2" />
              <p className="mt-1 text-[0.65rem] text-vanilla/50">
                {parseEuroInput(latexSurcharge) > 0
                  ? `Zählt zur Einnahme (in der Restzahlung) · im Kassenbuch: „+ Latex ${formatEuro(parseEuroInput(latexSurcharge))}“`
                  : "Wenn der Gast Latex dazubucht. Wird zur Restzahlung addiert."}
              </p>
            </div>
          )}
          {!liegezeitOnly && (
            <div className="sm:col-span-2 border border-champagne/20 bg-champagne/[0.03] p-3">
              <label className="eyebrow block mb-1">Vorbereitung (optional)</label>
              <select value={prepPaket} onChange={(e) => setPrepPaket(e.target.value as PrepPaket | "")} className="input-luxe !py-2">
                <option value="">Keine Vorbereitung</option>
                {PREP_PACKAGES.map((p) => (
                  <option key={p.key} value={p.key}>{p.key} · {prepMessagesLabel(p.perWeek)}</option>
                ))}
              </select>
              {prepPaket && (
                <div className="mt-2 grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="eyebrow block mb-1">Preis (€)</label>
                    <input inputMode="decimal" value={prepAmount} onChange={(e) => setPrepAmount(e.target.value)} className="input-luxe !py-2" />
                  </div>
                  <p className="text-[0.65rem] text-vanilla/50">
                    {date
                      ? `${prepDays} Tage bis zum Termin · ca. ${prepDates(prepPaket, prepTodayKey, date).length} Nachrichten`
                      : "Bitte zuerst das Datum wählen."}
                  </p>
                </div>
              )}
              <p className="mt-1 text-[0.65rem] text-vanilla/50">
                {prepPaket && parseEuroInput(prepAmount) > 0
                  ? `Zählt zur Einnahme (in der Restzahlung) · im Kassenbuch: „+ Vorbereitung ${formatEuro(parseEuroInput(prepAmount))}“ · Nachrichten-Termine erscheinen im Terminplan`
                  : "Preis wird automatisch nach den Tagen bis zum Termin berechnet (auf 5 € gerundet)."}
              </p>
            </div>
          )}
          {/* LIEGEZEIT_BOOKING_FEATURE */}
      <div className="border border-champagne/25 bg-champagne/[0.03] p-4 space-y-3">
        <label className="flex items-start gap-3 text-xs text-vanilla/75 cursor-pointer">
          <span><strong className="text-champagne">Liegezeit</strong> zusätzlich zur Session</span>
        </label>
        {hasLiegezeit && (
          <div className="space-y-3 border-t border-champagne/15 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="eyebrow block mb-1">Liegezeit von</label>
                <input type="time" required value={liegezeitFrom} onFocus={() => { if (!liegezeitFrom) setLiegezeitFrom(end); }} onChange={(e) => setLiegezeitFrom(e.target.value)} className="input-luxe !py-2" />
              </div>
              <div>
                <label className="eyebrow block mb-1">Liegezeit bis</label>
                <input type="time" required value={liegezeitTo} onChange={(e) => setLiegezeitTo(e.target.value)} className="input-luxe !py-2" />
              </div>
              <div className="col-span-2 -mt-1 text-[0.65rem] text-vanilla/50">
                {liegezeitRangeMinutes != null ? `Dauer: ${liegezeitRangeMinutes} Minuten` : "Dauer wird automatisch berechnet."}
              </div>
              <div>
                <label className="eyebrow block mb-1">Art</label>
                <select value={liegezeitType} onChange={(e) => setLiegezeitType(e.target.value as "beaufsichtigt" | "unbeaufsichtigt")} className="input-luxe !py-2">
                  <option value="unbeaufsichtigt">Unbeaufsichtigt</option>
                  <option value="beaufsichtigt">Beaufsichtigt</option>
                </select>
              </div>
            </div>
            <div>
              <label className="eyebrow block mb-1">Liegezeit-Aufschlag</label>
              <div className="grid grid-cols-4 gap-2 mb-2">
                {[100, 150, 200, 250].map((amount) => (
                  <button key={amount} type="button" onClick={() => setLiegezeitSurcharge(String(amount))} className={liegezeitSurcharge === String(amount) ? "btn-gold !py-2 !px-2 !text-[0.65rem]" : "btn-outline-gold !py-2 !px-2 !text-[0.65rem]"}>{amount} €</button>
                ))}
              </div>
              <input type="number" min={0} step={10} value={liegezeitSurcharge} onChange={(e) => setLiegezeitSurcharge(e.target.value)} className="input-luxe !py-2" placeholder="Eigener Aufschlag" />
            </div>
            <p className="text-xs text-vanilla/65">Gesamtpreis: {(Number(totalAmount.replace(",", ".")) + Number(liegezeitSurcharge.replace(",", ".") || 0)).toLocaleString("de-DE", { style: "currency", currency: "EUR" })}</p>
          </div>
        )}
      </div>

      <div className={depositExemptionReason === "spontaneous" ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlung Betrag (€)</label><input required={!depositExemptionReason} disabled={Boolean(depositExemptionReason)} inputMode="decimal" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="z. B. 150" className="input-luxe !py-2 disabled:opacity-40" /></div><div className={depositExemptionReason === "spontaneous" || depositPending ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlungsmethode</label><select disabled={Boolean(depositExemptionReason)} value={depositMethod} onChange={(e) => setDepositMethod(e.target.value)} className="input-luxe !py-2 disabled:opacity-40"><option>Überweisung</option><option>PayPal</option><option>Bar</option><option>Karte</option><option>Sonstige</option></select></div>
          
          <div className={depositExemptionReason === "spontaneous" || depositPending ? "hidden" : ""}><label className="eyebrow block mb-1">Anzahlung erhalten am</label><input required={!depositExemptionReason && !depositPending} disabled={Boolean(depositExemptionReason)} type="date" value={depositPaidAt} onChange={(e) => setDepositPaidAt(e.target.value)} className="input-luxe !py-2 disabled:opacity-40" /></div><div><label className="eyebrow block mb-1">Restzahlung Betrag (€)</label><div className="input-luxe !py-2 opacity-80">{Math.max(0, (Number(totalAmount.replace(",", ".")) || 0) + (hasLiegezeit ? (Number(liegezeitSurcharge.replace(",", ".")) || 0) : 0) + (liegezeitOnly ? 0 : parseEuroInput(latexSurcharge)) + (liegezeitOnly || !prepPaket ? 0 : parseEuroInput(prepAmount)) - (depositExemptionReason ? 0 : (Number(depositAmount.replace(",", ".")) || 0))).toLocaleString("de-DE")} €</div></div><div><label className="eyebrow block mb-1">Restzahlung erhalten am</label><input type="date" value={onsitePaidAt} onChange={(e) => setOnsitePaidAt(e.target.value)} className="input-luxe !py-2" /></div><div><label className="eyebrow block mb-1">Restzahlung Zahlungsart</label><select value={onsiteMethod} onChange={(e) => setOnsiteMethod(e.target.value)} className="input-luxe !py-2"><option>Bar</option><option>PayPal</option><option>Überweisung</option><option>Karte</option><option>Sonstige</option></select></div>
        </div>
      </div>

      )}

      {err && <div className="text-xs text-destructive">{err}</div>}

      {ok && (
        <div className="text-xs text-green-300">
          {liegezeitOnly
            ? "Liegezeit wurde eingetragen – Session-Zeit bleibt frei."
            : savedAsPending
              ? "Termin wurde eingetragen und im Kalender belegt. Die Anzahlung ist noch offen."
              : "Termin wurde eingetragen und im Kalender gesperrt."}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-gold w-full !py-3"
      >
        <CalendarPlus size={14} />
        {pending
          ? "Wird gespeichert…"
          : liegezeitOnly ? "Nur Liegezeit eintragen" : "Externen Termin eintragen"}
      </button>
    </form>
  );
}
export function useConfirmAmounts(
  mutate: (v: {
    id: string;
    status: "confirmed";
    anzahlung: number;
    bar: number;
  }) => void,
) {
  return (id: string) => {
    const tRaw = window.prompt("Gesamtpreis der Session in € (z. B. 500):", "300");
    if (tRaw === null) return;
    const aRaw = window.prompt("Davon Anzahlung in € (Rest wird bar bezahlt):", "150");
    if (aRaw === null) return;
    const total = Number(tRaw.replace(",", ".")) || 0;
    const anzahlung = Number(aRaw.replace(",", ".")) || 0;
    const bar = Math.max(0, total - anzahlung);
    mutate({
      id,
      status: "confirmed",
      anzahlung,
      bar,
    });
  };
}
