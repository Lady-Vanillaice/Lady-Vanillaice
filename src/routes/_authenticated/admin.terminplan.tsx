import { isAwaitingConfirmation } from "@/lib/partner-sync";
import { PartnerSinglesForDay, PartnerSinglesOtherDays } from "@/components/admin/partner-singles";
import { PrepBanner } from "@/components/admin/prep-banner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { parseSessionType } from "@/lib/session-type";
import { currentPartStart, isFreePhase, parsePlan, phaseDisplay, planPhaseTimes } from "@/lib/session-plan";
import { realLocation } from "@/lib/slot-location";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/site/PageHeader";
import { ArrowLeft, Download, Crown } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { TerminplanTiles } from "@/components/admin/terminplan-tiles";
import { berlinDayKey } from "@/lib/berlin-day";
import { JumpCalendar, scrollToId } from "@/components/admin/JumpCalendar";
import { saveCanvasAsPng } from "@/lib/download-image.client";
import { listBookingSessionClosures } from "@/lib/booking-session-closure.functions";
import { SessionClosureControls } from "@/components/admin/SessionClosureControls";
import { listCustomers, type CustomerRow } from "@/lib/customers.functions";
import { parseBiSessionPartner } from "@/lib/bi-session";

export const Route = createFileRoute("/_authenticated/admin/terminplan")({
  head: () => ({ meta: [{ title: "Terminplan — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: TerminplanPage,
});

type Entry = {
  id: string;
  status: string;
  start: string;
  calendar_day_start: string;
  end: string | null;
  guest_name: string;
  guest_email: string | null;
  guest_phone: string | null;
  duration: string | null;
  duration_minutes: number | null;
  location: string | null;
  location_address: string | null;
  is_duo: boolean;
  duo_partner: string | null;
  is_content_shoot: boolean;
  admin_note: string | null;
  guest_wish: string | null;
  anzahlung_paid: boolean | null;
  deposit_exemption_reason: string | null;
  anzahlung: number | null;
  bar: number | null;
  cash_received_at: string | null;
  is_liegezeit_only: boolean;
};

function hasNoDeposit(entry: Pick<Entry, "deposit_exemption_reason" | "anzahlung" | "bar">) {
  return Boolean(entry.deposit_exemption_reason) || (Number(entry.anzahlung ?? 0) === 0 && Number(entry.bar ?? 0) > 0);
}

/** Sessions vor dem 29.10.2026 gelten als bereits abgeschlossen (Altbestand). */
function isLegacyCompletedSession(start: string) {
  return berlinDayKey(start) < "2026-10-29";
}

function TerminplanPage() {
  const listClosures = useServerFn(listBookingSessionClosures);
  const closuresQ = useQuery({ queryKey: ["booking-session-closures"], queryFn: () => listClosures() });
  const closures = new Map((closuresQ.data ?? []).map(item => [item.booking_id, item]));
  const q = useQuery({
    queryKey: ["admin-terminplan"],
    queryFn: async (): Promise<Entry[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select(
          "id, status, slot_id, guest_name, guest_email, guest_phone, duration, duration_minutes, requested_start, admin_note, anzahlung_paid, deposit_exemption_reason, anzahlung, bar, cash_received_at, message, studio_override, studio_address_override, availability_slots(starts_at, ends_at, location, location_address, is_duo, duo_partner, is_content_shoot)",
        )
        .in("status", ["confirmed", "rescheduling", "waiting_deposit"]);
      if (error) throw error;
      // Aus „wartet auf Anzahlung“ nur selbst eingetragene Termine mit
      // „Anzahlung fehlt noch“ zeigen (noch ohne Kalender-Slot).
      const visibleBookings = (data ?? []).filter((b: any) =>
        // Auch wenn später Single/Duo geändert wurde (dabei bekommt der Termin einen Slot).
        b.status !== "waiting_deposit" || /Manuell durch Admin eingetragen/.test(b.message ?? ""),
      );
      const rows = visibleBookings.map((b) => {
        const slot = Array.isArray(b.availability_slots)
          ? b.availability_slots[0]
          : (b.availability_slots as {
              starts_at: string;
              ends_at: string;
              location: string;
              location_address: string | null;
              is_duo: boolean;
              duo_partner: string | null;
              is_content_shoot: boolean;
            } | null);
        const start = b.requested_start ?? slot?.starts_at ?? null;
        if (!start) return null;
        const isLiegezeitOnly = b.duration?.startsWith("Nur Liegezeit") ?? false;
        const liegezeitMinutes = isLiegezeitOnly
          ? Number(b.duration?.match(/(\d+) Minuten/)?.[1] ?? 0)
          : null;
        const durationMinutes = b.duration_minutes ?? (liegezeitMinutes || null);
        const end = durationMinutes
          ? new Date(new Date(start).getTime() + durationMinutes * 60_000).toISOString()
          : (slot?.ends_at ?? null);
        return {
          id: b.id,
          status: b.status,
          start,
          // Termine nach Mitternacht bleiben im Terminplan dem Starttag
          // ihres ursprünglichen Kalender-Zeitfensters zugeordnet.
          calendar_day_start: slot?.starts_at ?? start,
          end,
          guest_name: b.guest_name,
          guest_email: b.guest_email,
          guest_phone: b.guest_phone,
          duration: b.duration,
          duration_minutes: durationMinutes,
          is_liegezeit_only: isLiegezeitOnly,
          location: b.studio_override?.trim() || realLocation(slot?.location) || null,
          location_address: b.studio_address_override?.trim() || slot?.location_address || null,
          is_duo: parseSessionType(b.admin_note)?.isDuo ?? slot?.is_duo ?? false,
          duo_partner: parseSessionType(b.admin_note)
            ? parseSessionType(b.admin_note)?.partner ?? null
            : slot?.duo_partner?.replace("OPTIONAL_DUO::", "") ?? null,
          is_content_shoot: slot?.is_content_shoot ?? false,
          admin_note: b.admin_note,
          guest_wish: b.message,
          anzahlung_paid: b.anzahlung_paid,
          deposit_exemption_reason: b.deposit_exemption_reason,
          anzahlung: b.anzahlung != null ? Number(b.anzahlung) : null,
          bar: b.bar != null ? Number(b.bar) : null,
          cash_received_at: b.cash_received_at,
        } as Entry;
      });
      return rows
        .filter((r): r is Entry => r !== null)
        .sort((a, b) => {
          // Ist ein Teil eines Ablaufs vorbei, rutscht der Gast zur Uhrzeit seines nächsten Teils.
          const now = Date.now();
          const ta = currentPartStart(a.start, a.admin_note, now)?.s ?? new Date(a.start).getTime();
          const tb = currentPartStart(b.start, b.admin_note, now)?.s ?? new Date(b.start).getTime();
          return ta - tb;
        });
    },
    refetchInterval: 60_000,
  });

  const todayKey = berlinDayKey(new Date());
  // Termine früherer Tage bleiben rot in der Liste, bis „Session abschließen“
  // ausgefüllt ist (Wunsch 22.12.2026). Erst dann zählen sie als vergangen.
  // Solange die Abschlüsse nicht geladen sind, gilt kein Termin als offen.
  const isUnfinished = (e: Entry) =>
    closuresQ.data !== undefined &&
    e.status !== "rescheduling" &&
    !closures.has(e.id) &&
    !isLegacyCompletedSession(e.start);
  const isPastDay = (e: Entry) => berlinDayKey(e.calendar_day_start) < todayKey;
  const upcoming = (q.data ?? []).filter((e) => !isPastDay(e) || isUnfinished(e));
  const past = (q.data ?? []).filter((e) => isPastDay(e) && !isUnfinished(e)).reverse();
  const unfinishedCount = upcoming.filter(isPastDay).length;

  const groups: { dayKey: string; day: Date; items: Entry[] }[] = [];
  for (const e of upcoming) {
    const dayKey = berlinDayKey(e.calendar_day_start);
    const last = groups[groups.length - 1];
    if (last?.dayKey === dayKey) last.items.push(e);
    else groups.push({
      dayKey,
      // Mittags-UTC verhindert Datumsverschiebungen bei der reinen Anzeige.
      day: new Date(`${dayKey}T12:00:00.000Z`),
      items: [e],
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={<>Mein <em className="font-script gold-text not-italic">Terminplan</em></>}
        intro="Alle bestätigten Termine chronologisch — nach Tag und Uhrzeit sortiert."
      />
      <section className="py-16">
        <div className="container-luxe max-w-3xl">
          {/* Pfeil zurück zum Admin ganz oben (Wunsch 18.12.2026). */}
          <div className="mb-6">
            <Link to="/admin" className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]">
              <ArrowLeft size={14} /> Zum Admin-Bereich
            </Link>
          </div>
          <TerminplanTiles />
          <JumpCalendar
            todayKey={todayKey}
            marks={new Map(groups.map((g) => [g.dayKey, g.items.length]))}
            onPick={(dayKey) => scrollToId(`terminplan-tag-${dayKey}`)}
          />

          {q.isLoading && <p className="text-vanilla/50 text-sm">Lade…</p>}
          {!q.isLoading && groups.length === 0 && (
            <p className="text-vanilla/50 text-sm border border-dashed border-champagne/20 p-6 text-center">
              Keine bestätigten Termine.
            </p>
          )}

          {unfinishedCount > 0 && (
            <p className="mb-6 border border-red-400/60 bg-red-950/45 p-4 text-sm text-red-100">
              {unfinishedCount === 1 ? "1 Termin ist" : `${unfinishedCount} Termine sind`} noch nicht abgeschlossen. Trage bei „Session abschließen“ alles ein, dann {unfinishedCount === 1 ? "wird er grün und wandert" : "werden sie grün und wandern"} zu „Vergangene Termine“.
            </p>
          )}

          <PartnerSinglesOtherDays shownDays={groups.map((g) => g.dayKey)} />

          <div className="space-y-8">
            {groups.map((g) => (
              <div key={g.dayKey} id={`terminplan-tag-${g.dayKey}`} className="scroll-mt-24">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-champagne/20 pb-3">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <div className="font-display text-2xl text-champagne">
                      {format(g.day, "EEEE", { locale: de })}
                    </div>
                    <div className="text-sm text-vanilla/60">
                      {format(g.day, "dd. MMMM yyyy", { locale: de })}
                    </div>
                  </div>
                  <div className="flex flex-col items-start gap-2">
                    <DayPlanDownloadButton day={g.day} items={g.items} />
                    <DayPlanDownloadButton day={g.day} items={g.items} withProfiles />
                  </div>
                </div>
                <PartnerSinglesForDay dayKey={g.dayKey} className="mb-2" />
                <div className="space-y-2">
                  {g.items.map((e) => (
                    <EntryCard key={e.id} e={e} closure={closures.get(e.id)} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {past.length > 0 && (
            <details className="mt-16">
              <summary className="cursor-pointer text-xs uppercase tracking-[0.2em] text-vanilla/55 hover:text-champagne">
                Vergangene Termine ({past.length})
              </summary>
              <div className="mt-4 space-y-2 opacity-60">
                {past.map((e) => (
                  <EntryCard key={e.id} e={e} closure={closures.get(e.id)} />
                ))}
              </div>
            </details>
          )}
        </div>
      </section>
    </>
  );
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.replace(/\r/g, "").split("\n");
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      if (lines.length > 0) lines.push("");
      continue;
    }
    let line = words[0];
    for (const word of words.slice(1)) {
      const candidate = `${line} ${word}`;
      if (ctx.measureText(candidate).width <= maxWidth) line = candidate;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines.length > 0 ? lines : ["—"];
}

function DayPlanDownloadButton({ day, items, withProfiles = false }: { day: Date; items: Entry[]; withProfiles?: boolean }) {
  const queryClient = useQueryClient();
  const listCustomersFn = useServerFn(listCustomers);
  async function downloadDayPlan() {
    const width = 1200;
    const side = 62;
    const contentWidth = width - side * 2;
    const canvas = document.createElement("canvas");
    const measure = canvas.getContext("2d");
    if (!measure) return;

    // Zweiter Knopf (Wunsch 19.12.2026): Tagesplan inkl. Vorlieben & Tabus je Kunde.
    let profiles: Array<Array<[string, string]>> = items.map(() => []);
    if (withProfiles) {
      try {
        const list = (await queryClient.fetchQuery({ queryKey: ["customers"], queryFn: () => listCustomersFn(), staleTime: 5 * 60_000 })) as CustomerRow[];
        profiles = items.map((entry) => customerProfileItems(list ?? [], entry.guest_email, entry.guest_name, false));
      } catch {
        alert("Die Kundendaten konnten nicht geladen werden. Bitte nochmal versuchen.");
        return;
      }
    }
    const profileTextWidth = contentWidth - 56 - 60;
    const profileLines = profiles.map((list) => {
      measure.font = "21px Arial, sans-serif";
      return list.map(([label, value]) => [label, wrapCanvasText(measure, value, profileTextWidth)] as [string, string[]]);
    });
    const profileHeight = (index: number) => {
      if (!withProfiles) return 0;
      const blocks = profileLines[index];
      if (blocks.length === 0) return 70;
      return 34 + blocks.reduce((sum, [, lines]) => sum + 30 + lines.length * 29 + 12, 0);
    };

    const rowHeights = items.map((_, index) => 220 + profileHeight(index));
    const headerHeight = 340;
    const footerHeight = 112;
    const height = Math.max(
      780,
      headerHeight + rowHeights.reduce((sum, value) => sum + value, 0) + footerHeight,
    );

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const background = "#0b0b0c";
    const card = "#12100e";
    const gold = "#d8b676";
    const softGold = "#8f7448";
    const vanilla = "#f4ead8";
    const muted = "#a99d8d";

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width / 2, 80, 20, width / 2, 100, width * 0.8);
    glow.addColorStop(0, "rgba(216,182,118,0.14)");
    glow.addColorStop(1, "rgba(11,11,12,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(side, side, width - side * 2, height - side * 2);
    ctx.strokeStyle = softGold;
    ctx.lineWidth = 1;
    ctx.strokeRect(side + 14, side + 14, width - (side + 14) * 2, height - (side + 14) * 2);

    const crownX = width / 2;
    const crownY = 122;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(crownX - 48, crownY + 20);
    ctx.lineTo(crownX - 58, crownY - 28);
    ctx.lineTo(crownX - 22, crownY - 2);
    ctx.lineTo(crownX, crownY - 40);
    ctx.lineTo(crownX + 22, crownY - 2);
    ctx.lineTo(crownX + 58, crownY - 28);
    ctx.lineTo(crownX + 48, crownY + 20);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(crownX - 46, crownY + 36);
    ctx.lineTo(crownX + 46, crownY + 36);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = gold;
    ctx.font = '44px Georgia, "Times New Roman", serif';
    ctx.fillText("LADY VANILLA ICE", width / 2, 236);
    ctx.fillStyle = vanilla;
    ctx.font = '25px Arial, sans-serif';
    ctx.fillText(withProfiles ? "T A G E S P L A N  ·  V O R L I E B E N  &  T A B U S" : "T A G E S P L A N", width / 2, 278);
    ctx.fillStyle = muted;
    ctx.font = '22px Arial, sans-serif';
    ctx.fillText(
      format(day, "EEEE, dd. MMMM yyyy", { locale: de }),
      width / 2,
      314,
    );

    let y = headerHeight;
    items.forEach((entry, index) => {
      const rowHeight = rowHeights[index];
      const start = new Date(entry.start);
      const end = entry.end ? new Date(entry.end) : null;
      const duration = entry.duration_minutes
        ? `${entry.duration_minutes} Min. · ${(entry.duration_minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std.`
        : entry.duration || "—";
      const appointmentType = entry.is_liegezeit_only
        ? entry.is_duo
          ? `LIEGEZEIT · DUO · ${entry.duo_partner?.trim() || "Partnerin"}`
          : "LIEGEZEIT · KEINE SESSION"
        : entry.is_duo
          ? `DUO · ${entry.duo_partner?.trim() || "Partnerin"}`
          : entry.duration === "Custom Content"
            ? "CUSTOM CONTENT"
            : entry.is_content_shoot
              ? "CONTENT"
              : "SINGLE";

      ctx.fillStyle = card;
      ctx.fillRect(side + 28, y, contentWidth - 56, rowHeight - 18);
      ctx.strokeStyle = "rgba(216,182,118,0.34)";
      ctx.lineWidth = 1;
      ctx.strokeRect(side + 28, y, contentWidth - 56, rowHeight - 18);

      const left = side + 58;
      const right = width - side - 58;
      ctx.textAlign = "left";
      ctx.fillStyle = vanilla;
      ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
      ctx.fillText(entry.guest_name, left, y + 48);

      ctx.textAlign = "right";
      ctx.fillStyle = gold;
      ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(appointmentType, right, y + 43);

      ctx.textAlign = "left";
      ctx.fillStyle = gold;
      ctx.font = 'bold 25px Arial, sans-serif';
      const time = end
        ? `${format(start, "HH:mm")} – ${format(end, "HH:mm")} Uhr`
        : `${format(start, "HH:mm")} Uhr`;
      ctx.fillText(time, left, y + 91);

      ctx.fillStyle = muted;
      ctx.font = '21px Arial, sans-serif';
      ctx.fillText(`Dauer: ${duration}`, left, y + 127);
      ctx.fillText(`Studio: ${entry.location || "—"}`, left, y + 161);

      ctx.textAlign = "right";
      ctx.fillStyle = entry.anzahlung_paid || hasNoDeposit(entry) ? "#9fc8a8" : "#e0b26d";
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText(
        hasNoDeposit(entry)
          ? "Keine Anzahlung vereinbart"
          : `Anzahlung: ${(entry.anzahlung ?? 0).toLocaleString("de-DE")} € · ${entry.anzahlung_paid ? "BEZAHLT" : "OFFEN"}`,
        right,
        y + 113,
      );
      ctx.fillStyle = vanilla;
      ctx.fillText(`Bar: ${(entry.bar ?? 0).toLocaleString("de-DE")} €`, right, y + 151);

      if (withProfiles) {
        let py = y + 196;
        ctx.strokeStyle = "rgba(216,182,118,0.25)";
        ctx.beginPath();
        ctx.moveTo(left, py);
        ctx.lineTo(right, py);
        ctx.stroke();
        py += 34;
        ctx.textAlign = "left";
        const blocks = profileLines[index];
        if (blocks.length === 0) {
          ctx.fillStyle = muted;
          ctx.font = "italic 20px Arial, sans-serif";
          ctx.fillText("Keine Vorlieben oder Tabus hinterlegt", left, py + 4);
        }
        for (const [label, lines] of blocks) {
          const important = IMPORTANT_PROFILE_LABELS.has(label);
          ctx.fillStyle = important ? "#e07a7a" : gold;
          ctx.font = "bold 16px Arial, sans-serif";
          ctx.fillText(label.toUpperCase(), left, py);
          py += 30;
          ctx.fillStyle = vanilla;
          ctx.font = "21px Arial, sans-serif";
          for (const line of lines) {
            ctx.fillText(line, left, py);
            py += 29;
          }
          py += 12;
        }
      }

      y += rowHeight;
    });

    ctx.textAlign = "center";
    ctx.fillStyle = softGold;
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText("INTERNE TAGESÜBERSICHT · LADY-VANILLAICE.COM", width / 2, height - 70);

    try {
      await saveCanvasAsPng(
        canvas,
        `lady-vanilla-ice-tagesplan${withProfiles ? "-vorlieben-tabus" : ""}-${format(day, "yyyy-MM-dd")}.png`,
      );
    } catch (error) {
      alert(error instanceof Error ? error.message : "Das Bild konnte nicht gespeichert werden.");
    }
  }

  return (
    <button
      type="button"
      onClick={downloadDayPlan}
      className="btn-outline-gold !py-2 !px-3 !text-[0.6rem] shrink-0"
      title={withProfiles ? "Tagesplan mit Vorlieben und Tabus der Kunden als Bild herunterladen" : "Alle Informationen dieses Tages als Bild herunterladen"}
    >
      <Crown size={12} />
      <Download size={12} />
      {withProfiles ? "Tagesplan Vorlieben & Tabus als Bild" : "Tagesplan als Bild"}
    </button>
  );
}

function EntryCard({ e, closure }: { e: Entry; closure?: { report_decision: string } }) {
  const duration = e.duration_minutes
    ? `${e.duration_minutes} Minuten (${(e.duration_minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std.)`
    : (e.duration ?? "—");
  const startTime = format(new Date(e.start), "HH:mm");
  const endTime = e.end ? format(new Date(e.end), "HH:mm") : null;
  const timeRange = endTime ? `${startTime}–${endTime} Uhr` : `${startTime} Uhr`;

  const isLegacyCompleted = isLegacyCompletedSession(e.start);
  const isCompleted = Boolean(closure) || isLegacyCompleted;
  const isPastSession = (e.end ? new Date(e.end).getTime() : new Date(e.start).getTime()) <= Date.now();

  return (
    <div className={isCompleted ? "border border-green-500/60 bg-green-950/35 p-4" : isPastSession ? "border border-red-400/60 bg-red-950/45 p-4" : "border border-champagne/15 bg-card p-4"}>
    <Link
      to="/admin/buchung/$id"
      params={{ id: e.id }}
      className="block hover:text-champagne transition"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-lg text-vanilla">{e.guest_name}</span>
          {isAwaitingConfirmation(e.admin_note) ? <span className="border border-amber-300/70 bg-amber-300/10 px-2 py-1 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-amber-200">Noch bestätigen</span> : null}
          {e.is_liegezeit_only ? <span className="border border-champagne bg-champagne/15 px-2 py-1 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-champagne">Liegezeit · keine Session</span> : null}
          {parseBiSessionPartner(e.admin_note) ? <span className="border border-purple-300/60 bg-purple-900/30 px-2 py-1 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-purple-100">Bi-Session · mit {parseBiSessionPartner(e.admin_note)}</span> : null}
          <span
            className={`text-[0.5rem] uppercase tracking-[0.16em] px-1.5 py-0.5 ${
              e.anzahlung_paid || hasNoDeposit(e)
                ? "bg-green-700/30 text-green-200"
                : "bg-amber-700/30 text-amber-200"
            }`}
          >
            {hasNoDeposit(e) ? "Keine Anzahlung" : e.anzahlung_paid ? "Anzahlung ok" : "Anzahlung offen"}
          </span>
        </div>

        <PrepBanner message={e.guest_wish} adminNote={e.admin_note} start={e.start} />

        <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-champagne">
          {!e.is_liegezeit_only || e.is_duo ? <span>
            {e.is_duo
              ? `Duo – mit ${e.duo_partner?.trim() || "Partnerin"}`
              : "Single"}
          </span> : null}
          {e.is_content_shoot ? (
            <span className="border border-champagne/30 px-1.5 py-0.5 text-vanilla/80">
              {e.duration === "Custom Content" ? "Custom Content" : "Content"}
            </span>
          ) : null}
        </div>

        <div className="text-sm text-vanilla/75">
          <span className="text-vanilla/50">Zeit:</span> {timeRange}
        </div>
        {(() => {
          const plan = parsePlan(e.admin_note);
          if (!plan) return null;
          const now = Date.now();
          const times = planPhaseTimes(e.start, plan);
          const next = currentPartStart(e.start, e.admin_note, now);
          return (
            <div className="border-l-2 border-champagne/50 pl-3 space-y-1 text-sm">
              {next && (
                <div className="mb-1 inline-block bg-champagne px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-background">
                  {next.s <= now ? "Jetzt" : "Weiter um"} {next.from} Uhr · {phaseDisplay(next)}
                </div>
              )}
              {times.map((p, i) => (
                <div
                  key={i}
                  className={`${p.e <= now ? "line-through opacity-45 " : ""}${isFreePhase(p) ? "text-purple-200" : p.kind === "session" ? "text-vanilla/85" : "text-champagne"}`}
                >
                  {p.from}–{p.to} Uhr · {phaseDisplay(p)}
                </div>
              ))}
            </div>
          );
        })()}
        <div className="text-sm text-vanilla/75">
          <span className="text-vanilla/50">Dauer:</span> {duration}
        </div>
        <div className="text-sm text-vanilla/75">
          <span className="text-vanilla/50">Anzahlung:</span>{" "}
          {(e.anzahlung ?? 0).toLocaleString("de-DE")} €
        </div>
        <div className="text-sm text-vanilla/75">
          <span className="text-vanilla/50">Restzahlung:</span>{" "}
          {(e.bar ?? 0).toLocaleString("de-DE")} €
          {e.cash_received_at && (e.bar ?? 0) > 0 ? <span className="ml-2 text-green-300">✓ bezahlt {format(new Date(e.cash_received_at), "dd.MM.")}</span> : null}
        </div>
      </div>
    </Link>
    <CustomerQuickInfo email={e.guest_email} name={e.guest_name} />
    <SessionClosureControls bookingId={e.id} completed={isCompleted} reportDecision={closure?.report_decision ?? (isLegacyCompleted ? "without_report" : undefined)} amount={e.bar ?? 0} paidAt={e.cash_received_at} paymentMethod={e.admin_note?.match(/\[RESTZAHLUNG:\s*([^\]]+)\]/i)?.[1]?.trim() ?? e.admin_note?.match(/(?:^|\n)Vor Ort Zahlungsmethode:\s*([^\n]+)/)?.[1]?.trim() ?? null} guestEmail={e.guest_email} sessionStart={e.start} sessionPlace={e.location} isDuo={e.is_duo} duoPartner={e.duo_partner} />
    </div>
  );
}


const IMPORTANT_PROFILE_LABELS = new Set(["Safeword", "Tabus", "Sonderregeln"]);

/** Kunden-Info (Safeword, Tabus, Vorlieben …) passend zu einem Termin suchen. */
function customerProfileItems(list: CustomerRow[], email: string | null, name: string | null | undefined, withNote: boolean): Array<[string, string]> {
  const key = (email ?? "").trim().toLowerCase();
  const nameKey = (name ?? "").trim().toLowerCase();
  const hasInfo = (c: CustomerRow) => Boolean(c.note || c.booking_profile?.tabus || c.booking_profile?.safeword);
  const customer =
    (key ? list.find((c) => c.email?.toLowerCase() === key && hasInfo(c)) : undefined) ??
    (nameKey.length >= 2
      ? list.find((c) => hasInfo(c) && (c.note?.pseudonym?.trim().toLowerCase() === nameKey || c.names.some((n) => n.trim().toLowerCase() === nameKey)))
      : undefined);
  if (!customer) return [];
  // Technische Zusatzdaten aus der Buchungsnachricht abschneiden.
  const clean = (value: string | null | undefined) => (value ?? "").split(/\s*[—-]+\s*Technische Buchungsdaten/i)[0].trim() || null;
  const pick = (field: "tabus" | "safeword" | "vorlieben" | "gesundheit") => clean(customer.note?.[field]) || clean(customer.booking_profile?.[field]) || null;
  const items: Array<[string, string | null]> = [
    ["Safeword", pick("safeword")],
    ["Tabus", pick("tabus")],
    ["Sonderregeln", customer.note?.special_rules?.trim() || null],
    ["Gesundheit", pick("gesundheit")],
    ["Vorlieben", pick("vorlieben")],
    ["Spezielle Wünsche", withNote ? customer.note?.wuensche?.trim() || null : null],
    ["Notiz", withNote ? customer.note?.admin_note?.trim() || null : null],
  ];
  return items.filter((item): item is [string, string] => Boolean(item[1]));
}

/** Aufklappbare Kunden-Info unter einem Termin. */
function CustomerQuickInfo({ email, name }: { email: string | null; name?: string | null }) {
  const listCustomersFn = useServerFn(listCustomers);
  const q = useQuery({ queryKey: ["customers"], queryFn: () => listCustomersFn(), staleTime: 5 * 60_000 });
  const list = (q.data as CustomerRow[] | undefined) ?? [];
  const filled = customerProfileItems(list, email, name, true).map(([label, value]) => [label, value, IMPORTANT_PROFILE_LABELS.has(label)] as [string, string, boolean]);
  if (!filled.length) return null;
  return (
    <details className="mt-3 border border-champagne/25 bg-background/40">
      <summary className="cursor-pointer px-3 py-2 text-[0.65rem] uppercase tracking-[0.16em] text-champagne">
        Kunden-Info
      </summary>
      <div className="space-y-2 px-3 pb-3 text-sm">
        {filled.map(([label, value, important]) => (
          <div key={label}>
            <div className={`text-[0.6rem] uppercase tracking-[0.16em] ${important ? "text-bordeaux" : "text-vanilla/50"}`}>{label}</div>
            <div className="whitespace-pre-wrap text-vanilla/85">{value}</div>
          </div>
        ))}
        <Link to="/admin/kunden" className="inline-block text-[0.65rem] uppercase tracking-[0.14em] text-champagne/80 hover:text-champagne">Kundenkartei öffnen →</Link>
      </div>
    </details>
  );
}
