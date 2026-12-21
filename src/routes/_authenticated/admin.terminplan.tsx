import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { listLongtermClients, updateLongtermEntry, listLongtermTaskIdeas, saveLongtermTaskIdea, rerollLongtermTaskIdea, type LongtermClient } from "@/lib/longterm.functions";
import { planLongtermTasks, formatTaskDate } from "@/lib/longterm-tasks";
import { createCashBookEntry } from "@/lib/cashbook.functions";
import { listPreparationClients, listPreparationRequests, setPreparationRequestStatus } from "@/lib/preparation.functions";
import { PREP_PACKAGES, PREP_PRICES_SLUG, daysBetween, parsePrepPrices, prepPrice, prepDates, prepIdeaKunde, prepMessagesLabel, prepPackage, whatsappNumber, type PrepClient } from "@/lib/preparation";
import { getSiteContent, upsertSiteContent } from "@/lib/site-content.functions";
import { parseSessionType } from "@/lib/session-type";
import { currentPartStart, isFreePhase, parsePlan, phaseDisplay, planPhaseTimes } from "@/lib/session-plan";
import { realLocation } from "@/lib/slot-location";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/site/PageHeader";
import { ArrowLeft, CalendarPlus, Download, Crown, Users } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { ManualBookingForm, type ManualBookingValues } from "@/components/admin/admin-shared";
import { CustomContentForm } from "@/components/admin/custom-content-form";
import { JumpCalendar, scrollToId } from "@/components/admin/JumpCalendar";
import { saveCanvasAsPng } from "@/lib/download-image.client";
import { createManualBooking } from "@/lib/booking.functions";
import { listBookingSessionClosures } from "@/lib/booking-session-closure.functions";
import { SessionClosureControls } from "@/components/admin/SessionClosureControls";
import { listCustomers, type CustomerRow } from "@/lib/customers.functions";
import { listStudios } from "@/lib/studio.functions";
import { BiSessionForm, type BiSessionValues } from "@/components/admin/bi-session-form";
import { createBiSession } from "@/lib/bi-session.functions";
import { parseBiSessionPartner } from "@/lib/bi-session";

export const Route = createFileRoute("/_authenticated/admin/terminplan")({
  head: () => ({ meta: [{ title: "Terminplan — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: TerminplanPage,
});

type Entry = {
  id: string;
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

function berlinDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function TerminplanPage() {
  const qc = useQueryClient();
  const listClosures = useServerFn(listBookingSessionClosures);
  const closuresQ = useQuery({ queryKey: ["booking-session-closures"], queryFn: () => listClosures() });
  const closures = new Map((closuresQ.data ?? []).map(item => [item.booking_id, item]));
  const createManualBookingFn = useServerFn(createManualBooking);
  const createBiSessionFn = useServerFn(createBiSession);
  const biSessionMut = useMutation({
    mutationFn: (input: BiSessionValues) => createBiSessionFn({ data: input }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-terminplan"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-bookings"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-slots"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["cashbook"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["customers"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["public-slots"], refetchType: "all" }),
      ]);
    },
  });
  const listCustomersFn = useServerFn(listCustomers);
  const listStudiosFn = useServerFn(listStudios);
  const studiosQ = useQuery({ queryKey: ["admin-studios"], queryFn: () => listStudiosFn() });
  const customersQ = useQuery({ queryKey: ["customers"], queryFn: () => listCustomersFn() });
  const manualMut = useMutation({
    mutationFn: (input: ManualBookingValues) => createManualBookingFn({
      data: {
        ...input,
        deposit_exemption_reason: input.deposit_exemption_reason === "spontaneous" ? "exception" : input.deposit_exemption_reason,
      },
    }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-terminplan"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-bookings"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-slots"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["cashbook"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["customers"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["public-slots"], refetchType: "all" }),
      ]);
    },
  });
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
  const upcoming = (q.data ?? []).filter((e) => berlinDayKey(e.calendar_day_start) >= todayKey);
  const past = (q.data ?? []).filter((e) => berlinDayKey(e.calendar_day_start) < todayKey).reverse();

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
          <PreparationOverview />
          <LongtermOverview />
          <JumpCalendar
            todayKey={todayKey}
            marks={new Map(groups.map((g) => [g.dayKey, g.items.length]))}
            onPick={(dayKey) => scrollToId(`terminplan-tag-${dayKey}`)}
          />

          <details className="mb-8 bg-card border border-champagne/25">
            <summary className="cursor-pointer px-5 py-4 text-sm text-vanilla/80 hover:text-champagne flex items-center gap-2">
              <CalendarPlus size={16} className="text-champagne" />
              Neuen externen Termin eintragen
            </summary>
            <div className="p-5 border-t border-champagne/15">
              <ManualBookingForm onCreate={(values) => manualMut.mutateAsync(values)} pending={manualMut.isPending} customers={customersQ.data ?? []} studios={studiosQ.data} />
            </div>
          </details>

          <details className="mb-8 bg-card border border-champagne/25">
            <summary className="cursor-pointer px-5 py-4 text-sm text-vanilla/80 hover:text-champagne flex items-center gap-2">
              <Users size={16} className="text-champagne" />
              Bi-Session eintragen (2 Kunden gleichzeitig)
            </summary>
            <div className="p-5 border-t border-champagne/15">
              <BiSessionForm onCreate={(values) => biSessionMut.mutateAsync(values)} pending={biSessionMut.isPending} customers={customersQ.data ?? []} studios={studiosQ.data} />
            </div>
          </details>

          <details className="mb-8 bg-card border border-champagne/25">
            <summary className="cursor-pointer px-5 py-4 text-sm text-vanilla/80 hover:text-champagne flex items-center gap-2">
              <Crown size={16} className="text-champagne" />
              Custom Content eintragen
            </summary>
            <div className="p-5 border-t border-champagne/15">
              <CustomContentForm
                onCreate={(values) => manualMut.mutateAsync(values)}
                pending={manualMut.isPending}
                studios={studiosQ.data}
              />
            </div>
          </details>

          {q.isLoading && <p className="text-vanilla/50 text-sm">Lade…</p>}
          {!q.isLoading && groups.length === 0 && (
            <p className="text-vanilla/50 text-sm border border-dashed border-champagne/20 p-6 text-center">
              Keine bestätigten Termine.
            </p>
          )}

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
        ? "LIEGEZEIT · KEINE SESSION"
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

  // Sessions vor dem 29.10.2026 gelten als bereits abgeschlossen (Altbestand).
  const berlinDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(e.start));
  const isLegacyCompleted = berlinDay < "2026-10-29";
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

        <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-champagne">
          {!e.is_liegezeit_only ? <span>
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
    ["Notiz", withNote ? customer.note?.admin_note?.trim() || null : null],
  ];
  return items.filter((item): item is [string, string] => Boolean(item[1]));
}

/** Ganz oben im Terminplan: laufende Langzeiterziehungen mit Laufzeit-Ende. */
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

function LongtermOverview() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const listFn = useServerFn(listLongtermClients);
  const q = useQuery({ queryKey: ["longterm-clients"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const todayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const daysLeft = (bis: string) => Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86_400_000);
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  // Abgelaufene ausblenden (Wunsch 18.12.2026): nur laufende Langzeiterziehungen zeigen.
  const rows = (q.data ?? []).filter((c) => daysLeft(c.bis) >= 0);
  if (q.isLoading) return null;
  // Niemand drin: zugeklappt, damit der Terminplan aufgeräumt bleibt.
  if (rows.length === 0) {
    return (
      <details className="mb-8 border border-champagne/40 bg-champagne/[0.06]">
        <summary className="eyebrow cursor-pointer px-4 py-3 text-champagne">Langzeiterziehung</summary>
        <p className="px-4 pb-4 text-xs text-vanilla/50">Gerade läuft keine Langzeiterziehung. Sobald jemand drin ist, ist dieser Bereich automatisch offen.</p>
      </details>
    );
  }
  // Gemeinsame Aufgaben-Tage aller laufenden Kunden (nächste 14 Tage).
  const horizon = new Date(Date.parse(`${todayKey}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = new Map<string, string[]>();
  for (const c of rows) {
    for (const d of planLongtermTasks(c, todayKey).dates) {
      if (d < todayKey || d > horizon) continue;
      upcoming.set(d, [...(upcoming.get(d) ?? []), c.kunde]);
    }
  }
  const upcomingDays = [...upcoming.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <details open className="mb-8 border border-champagne/40 bg-champagne/[0.06] p-4">
      <summary className="eyebrow mb-3 cursor-pointer text-champagne">Langzeiterziehung ({rows.length})</summary>
      {upcomingDays.length > 0 && (
        <div className="mb-3 border-b border-champagne/20 pb-3">
          <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/50">Nächste Aufgaben-Tage (Erinnerung kommt am Tag per E-Mail)</div>
          <div className="space-y-0.5 text-sm">
            {upcomingDays.map(([d, names]) => (
              <div key={d} className={d === todayKey ? "text-amber-200" : "text-vanilla/80"}>
                <span className="inline-block w-24 font-medium">{d === todayKey ? "Heute" : formatTaskDate(d)}</span>
                {names.join(", ")}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
        {rows.map((c) => {
          const left = daysLeft(c.bis);
          const tone = left < 0 ? "text-bordeaux" : left <= 3 ? "text-amber-200" : "text-vanilla/70";
          return (
            <details key={c.id} className="border-b border-champagne/10 pb-2 last:border-0 last:pb-0">
              <summary className="cursor-pointer py-1 marker:text-champagne">
                <span className="font-medium text-vanilla">{c.kunde}</span>
                <span className="ml-2 text-xs uppercase tracking-[0.14em] text-champagne">{c.paket}</span>
                <span className={`mt-0.5 block pl-4 text-xs ${tone}`}>
                  bis {fmt(c.bis)}
                  {left < 0 ? " · abgelaufen" : left === 0 ? " · endet heute" : ` · noch ${left} ${left === 1 ? "Tag" : "Tage"}`}
                </span>
              </summary>
              <div className="space-y-2 pb-1 pl-4 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-vanilla/60">{c.summe.toLocaleString("de-DE")} €{c.summe !== c.betrag ? " gesamt" : ""}</span>
                  <button
                    type="button"
                    onClick={() => setEditingId(editingId === c.id ? null : c.id)}
                    className="border border-champagne/40 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10"
                  >
                    {editingId === c.id ? "Schließen" : "Bearbeiten"}
                  </button>
                </div>
                {editingId === c.id && <LongtermEditForm client={c} onDone={() => setEditingId(null)} />}
                <LongtermTaskDates client={c} todayKey={todayKey} />
              </div>
            </details>
          );
        })}
      </div>
    </details>
  );
}

/** Aufgaben-Termine eines Kunden passend zum Paket – Termin antippen = Idee notieren. */
function LongtermTaskDates({ client, todayKey }: { client: LongtermClient; todayKey: string }) {
  const ideasFn = useServerFn(listLongtermTaskIdeas);
  const ideasQ = useQuery({ queryKey: ["longterm-task-ideas"], queryFn: () => ideasFn(), staleTime: 60_000 });
  const plan = planLongtermTasks(client, todayKey);
  const nextDate = plan.dates.find((d) => d >= todayKey) ?? null;
  const [openDate, setOpenDate] = useState<string | null>(nextDate);
  if (!plan.dates.length && !plan.meta) return null;
  const ideas = (ideasQ.data ?? {}) as Record<string, string>;
  const ideaFor = (d: string) => ideas[`${client.kunde.trim().toLowerCase()}|${d}`] ?? "";
  const next = plan.dates.find((d) => d >= todayKey);
  return (
    <div className="w-full text-xs">
      <div className="text-vanilla/60">
        Aufgaben: {plan.done} von {plan.total} erledigt{next ? ` · nächste ${next === todayKey ? "heute" : formatTaskDate(next)}` : ""}
      </div>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Die Aufgaben stehen schon automatisch drin. Tag antippen: lesen, ändern, „Neue Aufgabe“ oder per WhatsApp schicken.</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {plan.dates.map((d) => {
          const has = Boolean(ideaFor(d));
          return (
            <button
              key={d}
              type="button"
              onClick={() => setOpenDate(openDate === d ? null : d)}
              className={`border px-1.5 py-0.5 ${openDate === d ? "bg-champagne/20 " : ""}${d === todayKey ? "border-amber-200 text-amber-200" : d < todayKey ? "border-champagne/10 text-vanilla/35" : "border-champagne/30 text-vanilla/80"}`}
            >
              {formatTaskDate(d)}{has ? " ✎" : ""}
            </button>
          );
        })}
      </div>
      {openDate && !ideasQ.isLoading && <LongtermIdeaEditor key={openDate} kunde={client.kunde} date={openDate} initial={ideaFor(openDate)} onDone={() => setOpenDate(null)} reroll phone={ideas[`__phone__|${client.kunde.trim().toLowerCase()}`] ?? ""} />}
    </div>
  );
}

function LongtermIdeaEditor({ kunde, date, initial, onDone, label, reroll, phone }: { kunde: string; date: string; initial: string; onDone: () => void; label?: string; reroll?: boolean; phone?: string }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveLongtermTaskIdea);
  const [text, setText] = useState(initial);
  const isPrep = kunde.startsWith("vorbereitung:");
  const waNumber = whatsappNumber(phone);
  // Texte kommen erst nach dem Öffnen vom Server: leeres Feld dann nachfüllen.
  useEffect(() => { setText((current) => (current.trim() ? current : initial)); }, [initial]);
  const rerollFn = useServerFn(rerollLongtermTaskIdea);
  const rerollMut = useMutation({
    mutationFn: () => rerollFn({ data: { kunde, date } }),
    onSuccess: async (res) => {
      setText(res.text);
      await qc.invalidateQueries({ queryKey: ["longterm-task-ideas"] });
    },
  });
  const mut = useMutation({
    mutationFn: () => saveFn({ data: { kunde, date, text } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["longterm-task-ideas"] });
      onDone();
    },
  });
  return (
    <div className="mt-2 border border-champagne/25 bg-card p-2">
      <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-champagne">{isPrep ? "Nachricht" : reroll ? "Aufgabe" : "Idee"} für {formatTaskDate(date)} · {label ?? kunde}</div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={text.length > 200 ? 9 : 3}
        maxLength={4000}
        placeholder="z. B. Foto vom geputzten Bad schicken"
        className="input-luxe w-full text-sm normal-case tracking-normal"
      />
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Speichern"}
        </button>
        {reroll && (
          <button type="button" disabled={rerollMut.isPending} onClick={() => rerollMut.mutate()} className="border border-champagne/40 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10 disabled:opacity-40">
            {rerollMut.isPending ? "Sucht…" : isPrep ? "Neue Nachricht" : "Neue Aufgabe"}
          </button>
        )}
        {text.trim() && (
          <a
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(text.trim())}`}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-emerald-400/50 px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-emerald-300 hover:bg-emerald-400/10"
          >
            {waNumber ? `WhatsApp an ${(label ?? kunde).split(" ")[0]}` : isPrep ? "WhatsApp Nachricht teilen" : "WhatsApp Aufgabe teilen"}
          </a>
        )}
        {reroll && !waNumber && (
          <span className="text-[0.6rem] text-vanilla/45">Keine Handynummer gespeichert – im Kunden-Eintrag eintragen, dann geht der Text direkt an ihn.</span>
        )}
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
        {rerollMut.error && <span className="text-bordeaux">{(rerollMut.error as Error).message}</span>}
      </div>
    </div>
  );
}

/* ---------- Vorbereitung (Zusatz zur Session) ---------- */

function PreparationOverview() {
  const listFn = useServerFn(listPreparationClients);
  const q = useQuery({ queryKey: ["preparation-clients"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const requestsFn = useServerFn(listPreparationRequests);
  const requestsQ = useQuery({ queryKey: ["preparation-requests"], queryFn: () => requestsFn(), refetchInterval: 5 * 60_000 });
  const openRequests = (requestsQ.data ?? []).filter((r) => r.status === "open").length;
  const todayKey = berlinDayKey(new Date());
  // Nach der Session noch 3 Tage zeigen, dann verschwindet der Eintrag.
  const rows = (q.data ?? []).filter((c) => c.sessionKey >= new Date(Date.parse(`${todayKey}T12:00:00Z`) - 3 * 86_400_000).toISOString().slice(0, 10));
  const horizon = new Date(Date.parse(`${todayKey}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = new Map<string, string[]>();
  for (const c of rows) {
    for (const d of prepDates(c.paket, c.ab, c.sessionKey)) {
      if (d < todayKey || d > horizon) continue;
      upcoming.set(d, [...(upcoming.get(d) ?? []), c.kunde]);
    }
  }
  const upcomingDays = [...upcoming.entries()].sort(([a], [b]) => a.localeCompare(b));
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  // Niemand drin (keine laufende Vorbereitung, keine offene Anfrage): zugeklappt.
  if (q.isLoading || requestsQ.isLoading) return null;
  if (rows.length === 0 && openRequests === 0) {
    return (
      <details className="mb-8 border border-champagne/40 bg-champagne/[0.06]">
        <summary className="eyebrow cursor-pointer px-4 py-3 text-champagne">Vorbereitung</summary>
        <div className="px-4 pb-4">
          <p className="mb-2 text-xs text-vanilla/50">Gerade läuft keine Vorbereitung. Sie erscheint hier, sobald du eine Buchung mit Vorbereitung bestätigst oder eine Anfrage als bezahlt markierst. Dann ist dieser Bereich automatisch offen.</p>
          <PreparationPriceForm />
        </div>
      </details>
    );
  }
  return (
    <div className="mb-8 border border-champagne/40 bg-champagne/[0.06] p-4">
      <div className="eyebrow mb-3 text-champagne">Vorbereitung</div>
      <PreparationRequests />
      {upcomingDays.length > 0 && (
        <div className="mb-3 border-b border-champagne/20 pb-3">
          <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/50">Nächste Nachrichten-Tage (Erinnerung kommt am Tag per E-Mail)</div>
          <div className="space-y-0.5 text-sm">
            {upcomingDays.map(([d, names]) => (
              <div key={d} className={d === todayKey ? "text-amber-200" : "text-vanilla/80"}>
                <span className="inline-block w-24 font-medium">{d === todayKey ? "Heute" : formatTaskDate(d)}</span>
                {names.join(", ")}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
        {rows.map((c) => (
          <div key={c.bookingId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-champagne/15 pb-2 last:border-0">
            {c.source === "anfrage" ? (
              <span className="font-medium text-vanilla">{c.kunde} <span className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/45">· später gebucht</span></span>
            ) : (
              <Link to="/admin/buchung/$id" params={{ id: c.bookingId }} className="font-medium text-vanilla hover:text-champagne">{c.kunde}</Link>
            )}
            <div className="text-xs text-vanilla/70">
              {c.paket} · {prepMessagesLabel(prepPackage(c.paket).perWeek)}{c.preis ? ` · ${c.preis} €` : ""}
            </div>
            <div className={`w-full text-xs ${c.sessionKey <= todayKey ? "text-amber-200" : "text-vanilla/60"}`}>
              Session am {fmt(c.sessionKey)}{c.phone ? ` · WhatsApp ${c.phone}` : ""}
            </div>
            <PreparationDates client={c} todayKey={todayKey} />
          </div>
        ))}
      </div>
      <PreparationPriceForm />
    </div>
  );
}

function PreparationDates({ client, todayKey }: { client: PrepClient; todayKey: string }) {
  const ideasFn = useServerFn(listLongtermTaskIdeas);
  const ideasQ = useQuery({ queryKey: ["longterm-task-ideas"], queryFn: () => ideasFn(), staleTime: 60_000 });
  const dates = prepDates(client.paket, client.ab, client.sessionKey);
  const [openDate, setOpenDate] = useState<string | null>(dates.find((d) => d >= todayKey) ?? null);
  if (!dates.length) return null;
  const ideaKunde = prepIdeaKunde(client.bookingId);
  const ideas = (ideasQ.data ?? {}) as Record<string, string>;
  const ideaFor = (d: string) => ideas[`${ideaKunde.toLowerCase()}|${d}`] ?? "";
  const done = dates.filter((d) => d < todayKey).length;
  const next = dates.find((d) => d >= todayKey);
  return (
    <details className="w-full text-xs">
      <summary className="cursor-pointer text-vanilla/60 hover:text-champagne">
        Nachrichten: {done} von {dates.length} geschickt{next ? ` · nächste ${next === todayKey ? "heute" : formatTaskDate(next)}` : ""}
      </summary>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Die Texte stehen schon automatisch drin, passend zu seinen Vorlieben und Tabus. Lesen, ändern, „Neue Nachricht“ oder direkt per WhatsApp schicken.</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {dates.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setOpenDate(openDate === d ? null : d)}
            className={`border px-1.5 py-0.5 ${openDate === d ? "bg-champagne/20 " : ""}${d === todayKey ? "border-amber-200 text-amber-200" : d < todayKey ? "border-champagne/10 text-vanilla/35" : "border-champagne/30 text-vanilla/80"}`}
          >
            {formatTaskDate(d)}{ideaFor(d) ? " ✎" : ""}
          </button>
        ))}
      </div>
      {openDate && (
        <LongtermIdeaEditor key={openDate} kunde={ideaKunde} label={client.kunde} date={openDate} initial={ideaFor(openDate)} onDone={() => setOpenDate(null)} reroll phone={client.phone || ideas[`__phone__|${ideaKunde.toLowerCase()}`] || ""} />
      )}
    </details>
  );
}

/** Spätere Anfragen über die Seite /vorbereitung: erst nach Zahlung startet die Vorbereitung. */
function PreparationRequests() {
  const listFn = useServerFn(listPreparationRequests);
  const q = useQuery({ queryKey: ["preparation-requests"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 });
  const open = (q.data ?? []).filter((r) => r.status === "open");
  const [payingId, setPayingId] = useState<string | null>(null);
  if (!open.length) return null;
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  return (
    <div className="mb-3 border-b border-champagne/20 pb-3">
      <div className="mb-1 text-[0.6rem] uppercase tracking-[0.16em] text-amber-200">Neue Anfragen – Zahlung noch offen ({open.length})</div>
      <div className="space-y-2">
        {open.map((r) => (
          <div key={r.id} className="border border-amber-200/30 bg-amber-200/[0.04] p-2 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium text-vanilla">{r.name}</span>
              <span className="text-vanilla/70">{r.paket} · {r.preis} € (angefragt)</span>
            </div>
            <div className="text-vanilla/60">
              Session am {fmt(r.sessionDate)} · WhatsApp {r.phone}{r.email ? ` · ${r.email}` : ""}
            </div>
            {r.message && <div className="mt-1 whitespace-pre-wrap text-vanilla/55">„{r.message}“</div>}
            {payingId === r.id ? (
              <PreparationPaidForm request={r} onDone={() => setPayingId(null)} />
            ) : (
              <PreparationRequestActions id={r.id} onPaid={() => setPayingId(r.id)} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function PreparationRequestActions({ id, onPaid }: { id: string; onPaid: () => void }) {
  const qc = useQueryClient();
  const setFn = useServerFn(setPreparationRequestStatus);
  const mut = useMutation({
    mutationFn: () => setFn({ data: { id, status: "delete" } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["preparation-requests"] }),
  });
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" onClick={onPaid} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem]">Bezahlt – Vorbereitung starten</button>
      <button
        type="button"
        disabled={mut.isPending}
        onClick={() => { if (window.confirm("Anfrage wirklich löschen?")) mut.mutate(); }}
        className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-bordeaux"
      >
        Löschen
      </button>
      {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
    </div>
  );
}

function PreparationPaidForm({ request, onDone }: { request: { id: string; name: string; paket: string; preis: number; sessionDate: string }; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const setFn = useServerFn(setPreparationRequestStatus);
  const pricesFn = useServerFn(getSiteContent);
  const pricesQ = useQuery({ queryKey: ["site-content", PREP_PRICES_SLUG], queryFn: () => pricesFn({ data: { slug: PREP_PRICES_SLUG } }) });
  const [datum, setDatum] = useState(() => berlinDayKey(new Date()));
  // Preis ab dem Zahlungstag neu berechnen (zahlt er später, wird es günstiger).
  const suggested = prepPrice(parsePrepPrices(pricesQ.data?.body)[prepPackage(request.paket).key], Math.max(0, daysBetween(datum, request.sessionDate)));
  const [betrag, setBetrag] = useState<string | null>(null);
  const [zahlungsart, setZahlungsart] = useState("PayPal");
  const amountText = betrag ?? String(suggested);
  const mut = useMutation({
    mutationFn: async () => {
      const amount = Number(amountText.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (datum >= request.sessionDate) throw new Error("Das Zahlungsdatum muss vor der Session liegen.");
      const notiz = `Paket ${request.paket} · Session am ${request.sessionDate.split("-").reverse().join(".")}`;
      await createFn({ data: { studio: "Vorbereitung", datum, kunde: request.name, anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz } });
      await setFn({ data: { id: request.id, status: "paid", paidAt: datum, preis: amount } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["preparation-requests"] }),
        qc.invalidateQueries({ queryKey: ["preparation-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55";
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      <label className={field}>Bezahlt am<input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Betrag (€)<input inputMode="decimal" value={amountText} onChange={(e) => setBetrag(e.target.value)} className="input-luxe mt-1 w-full" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe mt-1 w-full">
          <option>PayPal</option><option>Überweisung</option><option>Bar</option><option>Karte</option><option>Sonstige</option>
        </select>
      </label>
      <div className="col-span-3 text-[0.65rem] text-vanilla/45">Preis ab Zahlungstag: {suggested} € · kommt ins Kassenbuch als „Vorbereitung“, die Nachrichten-Tage starten ab dem Zahlungstag.</div>
      <div className="col-span-3 flex items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Zahlung speichern"}
        </button>
        <button type="button" onClick={onDone} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-vanilla">Abbrechen</button>
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </div>
  );
}

function PreparationPriceForm() {
  const qc = useQueryClient();
  const getFn = useServerFn(getSiteContent);
  const saveFn = useServerFn(upsertSiteContent);
  const q = useQuery({ queryKey: ["site-content", PREP_PRICES_SLUG], queryFn: () => getFn({ data: { slug: PREP_PRICES_SLUG } }) });
  const current = parsePrepPrices(q.data?.body);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const values = draft ?? Object.fromEntries(PREP_PACKAGES.map((p) => [p.key, String(current[p.key])]));
  const mut = useMutation({
    mutationFn: () => {
      const out: Record<string, number> = {};
      for (const p of PREP_PACKAGES) {
        const n = Number(String(values[p.key] ?? "").replace(/\D/g, ""));
        if (!Number.isFinite(n) || n <= 0) throw new Error(`Bitte einen Preis für ${p.key} eingeben.`);
        out[p.key] = Math.round(n);
      }
      return saveFn({ data: { slug: PREP_PRICES_SLUG, body: JSON.stringify(out) } });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["site-content", PREP_PRICES_SLUG] });
      setDraft(null);
    },
  });
  return (
    <details className="mt-3 border-t border-champagne/20 pt-3 text-xs">
      <summary className="cursor-pointer text-vanilla/60 hover:text-champagne">
        Preise pro Woche: {PREP_PACKAGES.map((p) => `${p.key} ${current[p.key]} €`).join(" · ")}
      </summary>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {PREP_PACKAGES.map((p) => (
          <label key={p.key} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/55">
            {p.key} (€/Woche)
            <input
              inputMode="numeric"
              value={values[p.key] ?? ""}
              onChange={(e) => setDraft({ ...values, [p.key]: e.target.value.replace(/\D/g, "") })}
              className="input-luxe mt-1 w-full"
            />
          </label>
        ))}
      </div>
      <div className="mt-1 text-[0.65rem] text-vanilla/45">Im Kalender wird der Preis nach den Tagen bis zum Termin berechnet und auf 5 € gerundet.</div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" disabled={mut.isPending || !draft} onClick={() => mut.mutate()} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem] disabled:opacity-40">
          {mut.isPending ? "Speichert…" : "Preise speichern"}
        </button>
        {mut.isSuccess && !draft && <span className="text-champagne">Gespeichert</span>}
        {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </details>
  );
}

function LongtermEditForm({ client, onDone }: { client: LongtermClient; onDone: () => void }) {
  const qc = useQueryClient();
  const updateFn = useServerFn(updateLongtermEntry);
  const [kunde, setKunde] = useState(client.kunde);
  const [paket, setPaket] = useState(client.paket);
  const [betrag, setBetrag] = useState(String(client.betrag).replace(".", ","));
  const [zahlungsart, setZahlungsart] = useState(client.zahlungsart ?? "");
  const [bis, setBis] = useState(client.bis);
  const [notiz, setNotiz] = useState(client.notiz);
  const startDone = planLongtermTasks(client, new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date())).done;
  const [erledigt, setErledigt] = useState(String(startDone));
  const mut = useMutation({
    mutationFn: () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Bitte einen gültigen Betrag eingeben.");
      if (!kunde.trim()) throw new Error("Bitte einen Namen eingeben.");
      if (!bis) throw new Error("Bitte „Laufzeit bis“ eintragen.");
      const done = Number(erledigt);
      const aufgabenErledigt = Number.isInteger(done) && done >= 0 && done !== startDone ? done : null;
      return updateFn({ data: { id: client.id, kunde: kunde.trim(), paket, betrag: amount, zahlungsart: zahlungsart || null, bis, notiz, aufgabenErledigt } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["longterm-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45";
  return (
    <div className="mt-2 w-full grid grid-cols-2 gap-2 border border-champagne/25 bg-card p-3">
      <label className={`${field} col-span-2`}>Name<input value={kunde} onChange={(e) => setKunde(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal" /></label>
      <label className={field}>Paket
        <select value={paket} onChange={(e) => setPaket(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          {["Basis", "Intensiv", "Premium", "Individuell"].map((p) => <option key={p}>{p}</option>)}
          {!["Basis", "Intensiv", "Premium", "Individuell"].includes(paket) && <option>{paket}</option>}
        </select>
      </label>
      <label className={field}>Betrag (€)<input inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          <option value="">—</option>
          {["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].map((m) => <option key={m}>{m}</option>)}
          {zahlungsart && !["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].includes(zahlungsart) && <option>{zahlungsart}</option>}
        </select>
      </label>
      <label className={field}>Laufzeit bis<input type="date" value={bis} onChange={(e) => setBis(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={`${field} col-span-2`}>Aufgaben schon erledigt<input inputMode="numeric" value={erledigt} onChange={(e) => setErledigt(e.target.value.replace(/\D/g, ""))} className="input-luxe w-full mt-1" /></label>
      <label className={`${field} col-span-2`}>Notiz<input value={notiz} onChange={(e) => setNotiz(e.target.value)} maxLength={500} className="input-luxe w-full mt-1 normal-case tracking-normal" /></label>
      <div className="col-span-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
          {mut.isPending ? "Speichere…" : "Speichern"}
        </button>
        <button type="button" onClick={onDone} className="text-xs text-vanilla/50 underline">Abbrechen</button>
        {mut.error && <span className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
      <LongtermTopUpForm client={client} onDone={onDone} />
    </div>
  );
}

/** Upgrade / Nachzahlung: eigene Kassenbuch-Zahlung mit eigenem Datum, gleiche Laufzeit. */
function LongtermTopUpForm({ client, onDone }: { client: LongtermClient; onDone: () => void }) {
  const qc = useQueryClient();
  const createFn = useServerFn(createCashBookEntry);
  const packages = ["Basis", "Intensiv", "Premium", "Individuell"];
  const tierIndex = ["Basis", "Intensiv", "Premium"].indexOf(client.paket);
  const [paket, setPaket] = useState(tierIndex >= 0 && tierIndex < 2 ? packages[tierIndex + 1] : client.paket);
  const [betrag, setBetrag] = useState("");
  const [datum, setDatum] = useState(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()));
  const [zahlungsart, setZahlungsart] = useState(client.zahlungsart ?? "");
  const [bis, setBis] = useState(client.bis);
  const mut = useMutation({
    mutationFn: () => {
      const amount = Number(betrag.replace(/\s|€/g, "").replace(",", "."));
      if (!Number.isFinite(amount) || amount <= 0) throw new Error("Bitte den nachgezahlten Betrag eingeben.");
      if (!zahlungsart) throw new Error("Bitte eine Zahlungsart auswählen.");
      if (!datum) throw new Error("Bitte das Zahlungsdatum eintragen.");
      if (!bis || bis < datum) throw new Error("„Laufzeit bis“ darf nicht vor dem Zahlungsdatum liegen.");
      const [y, m, d] = bis.split("-");
      const what = paket !== client.paket ? `Upgrade ${client.paket} → ${paket}` : "Nachzahlung";
      const notiz = [`Paket ${paket}`, `Laufzeit bis ${d}.${m}.${y}`, what].join(" · ");
      return createFn({ data: { studio: "Langzeiterziehung", datum, kunde: client.kunde, anzahlung: amount, anzahlung_method: zahlungsart, anzahlung_datum: datum, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["longterm-clients"] }),
        qc.invalidateQueries({ queryKey: ["cashbook"] }),
      ]);
      onDone();
    },
  });
  const field = "text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45";
  return (
    <div className="col-span-2 mt-2 grid grid-cols-2 gap-2 border-t border-champagne/20 pt-3">
      <div className="col-span-2 eyebrow text-champagne">Upgrade / Nachzahlung</div>
      <p className="col-span-2 text-[0.7rem] text-vanilla/55">Für eine zusätzliche Zahlung, z. B. wenn auf ein höheres Paket gewechselt wird. Sie erscheint im Kassenbuch mit eigenem Datum. Die alte Zahlung bleibt unverändert.</p>
      <label className={field}>Neues Paket
        <select value={paket} onChange={(e) => setPaket(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          {packages.map((p) => <option key={p}>{p}</option>)}
          {!packages.includes(paket) && <option>{paket}</option>}
        </select>
      </label>
      <label className={field}>Nachgezahlt (€)<input inputMode="decimal" placeholder="z. B. 100" value={betrag} onChange={(e) => setBetrag(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Bezahlt am<input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <label className={field}>Zahlungsart
        <select value={zahlungsart} onChange={(e) => setZahlungsart(e.target.value)} className="input-luxe w-full mt-1 normal-case tracking-normal">
          <option value="">—</option>
          {["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].map((m) => <option key={m}>{m}</option>)}
          {zahlungsart && !["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"].includes(zahlungsart) && <option>{zahlungsart}</option>}
        </select>
      </label>
      <label className={`${field} col-span-2`}>Laufzeit bis<input type="date" value={bis} onChange={(e) => setBis(e.target.value)} className="input-luxe w-full mt-1" /></label>
      <div className="col-span-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
          {mut.isPending ? "Speichere…" : "Nachzahlung speichern"}
        </button>
        {mut.error && <span className="text-xs text-bordeaux">{(mut.error as Error).message}</span>}
      </div>
    </div>
  );
}
