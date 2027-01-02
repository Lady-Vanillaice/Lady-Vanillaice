import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminTabBar, AdminTabPanel, useAdminTab } from "@/components/admin/AdminTabs";
import { setSlotDayType } from "@/lib/slot-day-type.functions";
import { listHiddenDuoNames } from "@/lib/hidden-duo-names.functions";
import { formatMinHours, listSlotMinDurations, minMinutesForDay, setSlotMinDuration } from "@/lib/slot-min-duration.functions";
import { listCalendarSpecials } from "@/lib/calendar-special.functions";
import { listManualBookedSlotIds, setSlotManualBooked } from "@/lib/slot-manual-booked.functions";
import { listTentativeDays, setTentativeDay } from "@/lib/calendar-tentative-days.functions";
import { listMinTotalDays, setMinTotalDay } from "@/lib/calendar-min-total-days.functions";
import { isPrivateLocation, markPrivateLocation, PRIVATE_LOCATION_PUBLIC_TEXT, realLocation } from "@/lib/slot-location";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  createSlot,
  createVacation,
  deleteSlot,
  getCalendarFeedUrl,
  updateSlotBuffer,
  updateSlotTimes,
  setSlotHidden,
} from "@/lib/booking.functions";
import {
  mergeCalendarSlots,
  splitCalendarSlot,
} from "@/lib/calendar-reshape.functions";
import { useState } from "react";
import { freeParts, isCoveredLeftover, mergeBase, mergeRuns, type Range } from "@/lib/calendar-admin-windows";
import { isFreePhase, parsePlan, planPhaseTimes } from "@/lib/session-plan";
import { PageHeader } from "@/components/site/PageHeader";
import { JumpCalendar, scrollToId } from "@/components/admin/JumpCalendar";
import { PartnerSinglesForDay } from "@/components/admin/partner-singles";
import { DuoOverview } from "@/components/admin/duo-overview";
import { PartnerSyncCard } from "@/components/admin/partner-sync-card";
import {
  NewSlotForm,
  StatusBadge,
  type Slot,
} from "@/components/admin/admin-shared";
import {
  Trash2,
  MapPin,
  ArrowLeft,
  Eye,
  EyeOff,
  CalendarPlus,
  Copy,
  Pencil,
  Save,
  X,
  Download,
  Crown,
  Scissors,
  Combine,
  Plus,
  Plane,
  ChevronDown,
} from "lucide-react";
import { exportCalendarImage, saveCanvasAsPng, setImageDuoNames, setImageShareText } from "@/lib/download-image.client";
import { listUpcomingSlots } from "@/lib/public-booking.functions";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { DEFAULT_STUDIOS, listStudios, type StudioOption } from "@/lib/studio.functions";
import { CalendarSpecialsAdmin } from "@/components/admin/calendar-specials-admin";
import { CalendarCamAdmin } from "@/components/admin/calendar-cam-admin";
import { CalendarWaitlistAdmin } from "@/components/admin/calendar-waitlist-admin";
import { CamInterestAdmin } from "@/components/admin/cam-interest-admin";

const BOOKING_LINK = "https://lady-vanillaice.com/buchung";

// Ein Zeitfenster, das um 23:59 beginnt, ist eine Nacht-Verlängerung ab 0:00 Uhr
// (siehe „Zeitfenster anlegen“) und wird als 00:00 angezeigt.
function slotStartHm(value: string) {
  const hm = format(new Date(value), "HH:mm");
  return hm === "23:59" ? "00:00" : hm;
}

function rangeLabel(range: Range) {
  return `${slotStartHm(new Date(range.s).toISOString())}–${format(new Date(range.e), "HH:mm")}`;
}

function berlinDayKey(value: string | Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export const Route = createFileRoute("/_authenticated/admin/kalender")({
  head: () => ({
    meta: [
      { title: "Kalender — Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminKalenderPage,
});

// Versteckte Duo-Namen (nur Admin): Tag → Name der Kollegin.
function useHiddenDuoNames() {
  const listHiddenFn = useServerFn(listHiddenDuoNames);
  return useQuery({ queryKey: ["hidden-duo-names"], queryFn: () => listHiddenFn() });
}

function AdminKalenderPage() {
  const qc = useQueryClient();
  const hiddenDuoNamesQ = useHiddenDuoNames();
  const hiddenDuoNames: Record<string, string> = hiddenDuoNamesQ.data ?? {};
  const createSlotFn = useServerFn(createSlot);
  const createVacationFn = useServerFn(createVacation);
  const deleteSlotFn = useServerFn(deleteSlot);
  const updateSlotTimesFn = useServerFn(updateSlotTimes);
  const splitCalendarSlotFn = useServerFn(splitCalendarSlot);
  const mergeCalendarSlotsFn = useServerFn(mergeCalendarSlots);
  const listStudiosFn = useServerFn(listStudios);
  const studiosQ = useQuery({ queryKey: ["admin-studios"], queryFn: () => listStudiosFn() });
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [splittingSlotId, setSplittingSlotId] = useState<string | null>(null);
  // Tage im Tab „Zeitfenster“ sind zugeklappt; per Tippen auf den Tageskopf aufklappen.
  const [openDays, setOpenDays] = useState<Set<string>>(() => new Set());
  const toggleDay = (dayKey: string) =>
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayKey)) next.delete(dayKey);
      else next.add(dayKey);
      return next;
    });

  const slotsQ = useQuery({
    queryKey: ["admin-slots"],
    queryFn: async (): Promise<Slot[]> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from("availability_slots")
        .select(
          "id, starts_at, ends_at, location, is_duo, is_content_shoot, duo_partner, status, buffer_minutes, is_hidden, availability_slot_admin_meta(internal_note)",
        )
        .gt("ends_at", nowIso)
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) => {
        const meta = row.availability_slot_admin_meta as
          | { internal_note: string | null }
          | { internal_note: string | null }[]
          | null;
        const metaRow = Array.isArray(meta) ? (meta[0] ?? null) : meta;
        return {
          id: row.id,
          starts_at: row.starts_at,
          ends_at: row.ends_at,
          location: row.location,
          is_duo: row.is_duo,
          is_content_shoot: row.is_content_shoot,
          duo_partner: row.duo_partner,
          status: row.status,
          internal_note: metaRow?.internal_note ?? null,
          buffer_minutes: row.buffer_minutes ?? 30,
          is_hidden: (row as { is_hidden?: boolean }).is_hidden ?? false,
        } as Slot;
      });
    },
  });

  const createMut = useMutation({
    mutationFn: (input: {
      starts_at: string;
      ends_at: string;
      location: string;
      is_duo?: boolean;
      is_content_shoot?: boolean;
      duo_partner?: string | null;
      internal_note?: string | null;
      buffer_minutes?: number;
      is_hidden?: boolean;
    }) => createSlotFn({ data: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-slots"] }),
  });

  const vacationMut = useMutation({
    mutationFn: (input: { starts_at: string; ends_at: string }) =>
      createVacationFn({ data: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-slots"] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteSlotFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-slots"] }),
  });

  const updateTimesMut = useMutation({
    mutationFn: (v: { id: string; starts_at: string; ends_at: string; location?: string }) =>
      updateSlotTimesFn({ data: v }),
    onSuccess: () => {
      setEditingSlotId(null);
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
    },
  });

  const splitMut = useMutation({
    mutationFn: (value: { slot_id: string; split_ats: string[] }) =>
      splitCalendarSlotFn({ data: value }),
    onSuccess: (result) => {
      setSplittingSlotId(null);
      alert(result.message);
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
    },
  });

  const mergeMut = useMutation({
    mutationFn: async (value: { day_key: string; runs: string[][]; visible: boolean }) => {
      for (const slot_ids of value.runs) {
        await mergeCalendarSlotsFn({ data: { day_key: value.day_key, slot_ids, visible: value.visible } });
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
    },
    onError: (error) =>
      alert(
        error instanceof Error
          ? error.message
          : "Die Zeitfenster konnten nicht zusammengeführt werden.",
      ),
  });

  const updateBufferFn = useServerFn(updateSlotBuffer);
  const bufferMut = useMutation({
    mutationFn: (v: { id: string; buffer_minutes: number }) =>
      updateBufferFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-slots"] }),
  });

  const listManualBookedFn = useServerFn(listManualBookedSlotIds);
  const manualBookedQ = useQuery({
    queryKey: ["admin-manual-booked-slots"],
    queryFn: () => listManualBookedFn(),
  });
  const manualBookedIds = new Set(manualBookedQ.data ?? []);
  const setManualBookedFn = useServerFn(setSlotManualBooked);
  const manualBookedMut = useMutation({
    mutationFn: (v: { ids: string[]; booked: boolean }) => setManualBookedFn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-manual-booked-slots"] });
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
    },
    onError: (error) =>
      alert(error instanceof Error ? error.message : "„Belegt“ konnte nicht gespeichert werden."),
  });

  const listTentativeFn = useServerFn(listTentativeDays);
  const tentativeQ = useQuery({
    queryKey: ["calendar-tentative-days"],
    queryFn: () => listTentativeFn(),
  });
  const tentativeDays = new Set(tentativeQ.data ?? []);
  const setTentativeFn = useServerFn(setTentativeDay);
  const tentativeMut = useMutation({
    mutationFn: (v: { date: string; tentative: boolean }) => setTentativeFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar-tentative-days"] }),
  });

  const listMinTotalFn = useServerFn(listMinTotalDays);
  const minTotalQ = useQuery({
    queryKey: ["calendar-min-total-days"],
    queryFn: () => listMinTotalFn(),
  });
  const minTotalDays = new Map((minTotalQ.data ?? []).map((d) => [d.date, d.reached]));
  const setMinTotalFn = useServerFn(setMinTotalDay);
  const minTotalMut = useMutation({
    mutationFn: (v: { date: string; on: boolean }) => setMinTotalFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar-min-total-days"] }),
    onError: (error) =>
      alert(error instanceof Error ? error.message : "„Erst ab 3 Std.“ konnte nicht gespeichert werden."),
  });

  const listMinDurationsFn = useServerFn(listSlotMinDurations);
  const minDurationsQ = useQuery({
    queryKey: ["slot-min-durations"],
    queryFn: () => listMinDurationsFn(),
  });
  const setMinDurationFn = useServerFn(setSlotMinDuration);
  const minDurationMut = useMutation({
    mutationFn: (v: { id: string; minutes: number | null }) => setMinDurationFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["slot-min-durations"] }),
  });

  const setHiddenFn = useServerFn(setSlotHidden);
  const hiddenMut = useMutation({
    mutationFn: (v: { id: string; is_hidden: boolean }) =>
      setHiddenFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-slots"] }),
  });

  // Termine, die Zeit in den Zeitfenstern belegen. Abgesagte, abgelehnte und
  // nach 24 Std. nicht angezahlte zählen nicht, ihre Zeit erscheint wieder.
  const busyQ = useQuery({
    queryKey: ["admin-slots", "busy"],
    queryFn: async (): Promise<Range[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select("requested_start, duration_minutes, status, updated_at, admin_note, anzahlung_paid")
        .in("status", ["pending", "waiting_deposit", "confirmed"])
        .not("slot_id", "is", null)
        .not("duration_minutes", "is", null)
        .gte("requested_start", new Date(Date.now() - 24 * 60 * 60_000).toISOString());
      if (error) throw error;
      return (data ?? []).flatMap((booking) => {
        if (!booking.requested_start || !booking.duration_minutes) return [];
        const expired =
          booking.status === "waiting_deposit" &&
          !booking.anzahlung_paid &&
          Boolean(booking.updated_at) &&
          new Date(booking.updated_at).getTime() + 24 * 60 * 60_000 <= Date.now();
        if (expired) return [];
        const plan = parsePlan(booking.admin_note);
        if (plan) {
          return planPhaseTimes(booking.requested_start, plan)
            .filter((phase) => !isFreePhase(phase))
            .map((phase) => ({ s: phase.s, e: phase.e }));
        }
        const s = new Date(booking.requested_start).getTime();
        return [{ s, e: s + booking.duration_minutes * 60_000 }];
      });
    },
  });
  const busyRanges = busyQ.data ?? [];
  // Belegte Zeiten sind ausgeblendet, bis sie hier ausdrücklich eingeblendet werden.
  const [showBooked, setShowBooked] = useState(false);

  const allSlots = slotsQ.data ?? [];
  const vacationSlots = allSlots.filter((slot) => slot.location === "__URLAUB__");
  const regularSlots = allSlots.filter((slot) => slot.location !== "__URLAUB__");

  // Im Tab „Zeitfenster“ nur noch freie (offene) Zeitfenster zeigen.
  // Gebuchte/reservierte Zeitfenster stehen im Terminplan. Wird ein Termin
  // storniert, ist sein Zeitfenster wieder offen und erscheint hier erneut.
  const openSlots = regularSlots.filter((slot) => slot.status === "open");
  const mergeableSlots = openSlots.filter((slot) => !isCoveredLeftover(slot, openSlots));
  const isTaken = (slot: Slot) => manualBookedIds.has(slot.id) || freeParts(slot, busyRanges).length === 0;
  const takenCount = mergeableSlots.filter(isTaken).length;
  const availableSlots = mergeableSlots.filter((slot) => showBooked || !isTaken(slot));

  const startMerge = (dayKey: string) => {
    const daySlots = openSlots.filter((slot) => berlinDayKey(slot.starts_at) === dayKey);
    const locked = daySlots.filter((slot) => manualBookedIds.has(slot.id));
    const candidates = daySlots.filter(
      (slot) => !manualBookedIds.has(slot.id) && !isCoveredLeftover(slot, daySlots),
    );
    const visibleOnes = candidates.filter((slot) => !slot.is_hidden);
    const hiddenOnes = candidates.filter((slot) => slot.is_hidden);
    let runs = mergeRuns(candidates, locked);
    let visible = visibleOnes.length > 0;
    if (visibleOnes.length > 0 && runs.some((run) => run.some((slot) => slot.is_hidden))) {
      const times = hiddenOnes
        .map((slot) => `${slotStartHm(slot.starts_at)}–${format(new Date(slot.ends_at), "HH:mm")}`)
        .join(", ");
      if (!confirm(`Unsichtbar ist gerade: ${times} Uhr.\n\nOK = mit verbinden und öffentlich zeigen.\nAbbrechen = unsichtbar lassen und nicht mit verbinden.`)) {
        runs = mergeRuns(visibleOnes, [...locked, ...hiddenOnes]);
      }
    } else if (visibleOnes.length === 0) {
      visible = false;
    }
    if (runs.length === 0) {
      alert("Es bleibt nur ein Zeitfenster übrig, da gibt es nichts zu verbinden. Es wurde nichts geändert.");
      return;
    }
    const lines = runs.map((run) => {
      const base = mergeBase(run);
      const end = Math.max(...run.map((slot) => new Date(slot.ends_at).getTime()));
      const mixed = run.some(
        (slot) =>
          slot.location !== base.location ||
          slot.is_duo !== base.is_duo ||
          slot.duo_partner !== base.duo_partner ||
          slot.is_content_shoot !== base.is_content_shoot,
      );
      const kind = base.is_content_shoot
        ? "Content"
        : base.is_duo
          ? base.duo_partner?.startsWith("OPTIONAL_DUO::") ? "Flex" : "Duo"
          : "Single";
      return `${slotStartHm(run[0].starts_at)}–${format(new Date(end), "HH:mm")} Uhr${mixed ? `\nDie Einstellungen sind unterschiedlich. Es gelten die vom längsten Zeitfenster: ${kind}, ${realLocation(base.location)}.` : ""}`;
    });
    if (confirm(`Verbinden zu:\n${lines.join("\n")}\n\nTermine bleiben unverändert. Lücken dazwischen werden buchbar.`)) {
      mergeMut.mutate({ day_key: dayKey, runs: runs.map((run) => run.map((slot) => slot.id)), visible });
    }
  };
  const bookedCountByDay = new Map<string, number>();
  for (const slot of regularSlots) {
    if (slot.status === "open") continue;
    const key = berlinDayKey(slot.starts_at);
    bookedCountByDay.set(key, (bookedCountByDay.get(key) ?? 0) + 1);
  }
  const slotsByDay = new Map<string, Slot[]>();
  for (const slot of availableSlots) {
    // Ein Zeitfenster gehört immer zum Berliner Starttag, auch wenn es
    // nach Mitternacht am Folgetag endet.
    const dayKey = berlinDayKey(slot.starts_at);
    slotsByDay.set(dayKey, [...(slotsByDay.get(dayKey) ?? []), slot]);
  }
  const groupedSlots = [...slotsByDay.entries()].map(([dayKey, slots]) => ({
    dayKey,
    date: new Date(`${dayKey}T12:00:00.000Z`),
    slots,
  }));

  const calendarTabs = [
    { id: "termine", label: "Zeitfenster", badge: availableSlots.length || null },
    { id: "duo", label: "Duo", badge: new Set(regularSlots.filter((slot) => slot.is_duo).map((slot) => berlinDayKey(slot.starts_at))).size || null },
    { id: "neu", label: "Neu anlegen" },
    { id: "urlaub", label: "Urlaub", badge: vacationSlots.length || null },
    { id: "specials", label: "Specials & Cam" },
    { id: "warteliste", label: "Warteliste" },
    { id: "bild", label: "Als Bild" },
  ];
  const [calendarTab, setCalendarTab] = useAdminTab("kalender", calendarTabs, "termine");

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={
          <>
            Kalender &amp;{" "}
            <em className="font-script gold-text not-italic">Termine</em>
          </>
        }
        intro="Verfügbarkeiten pflegen und externe Termine eintragen."
      />
      <section className="py-16">
        <div className="container-luxe max-w-3xl">
          <div className="mb-8 flex flex-wrap gap-3 items-center">
            <Link
              to="/admin"
              className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]"
            >
              <ArrowLeft size={12} /> Zum Admin-Bereich
            </Link>
            <CalendarSubscribeButton />
          </div>

          <AdminTabBar tabs={calendarTabs} active={calendarTab} onChange={setCalendarTab} />

          <AdminTabPanel when="bild" active={calendarTab}>
            <FreeSlotImageExport
              slots={regularSlots}
              loading={slotsQ.isLoading}
            />
          </AdminTabPanel>

          <AdminTabPanel when="duo" active={calendarTab}>
            <div className="mb-6">
              <PartnerSyncCard />
            </div>
            <DuoOverview
              slots={regularSlots}
              hiddenDuoNames={hiddenDuoNames}
              onJumpToDay={(dayKey) => {
                setCalendarTab("termine");
                setOpenDays((prev) => new Set(prev).add(dayKey));
                setTimeout(() => scrollToId(`kalender-tag-${dayKey}`), 150);
              }}
            />
          </AdminTabPanel>

          <AdminTabPanel when="neu" active={calendarTab}>
            <NewSlotForm
              onCreate={async (v) => {
                const result = await createMut.mutateAsync(v);
                setCalendarTab("termine");
                return result;
              }}
              pending={createMut.isPending}
              studios={studiosQ.data}
            />
          </AdminTabPanel>

          <AdminTabPanel when="urlaub" active={calendarTab}>
            <VacationForm
              vacations={vacationSlots}
              pending={vacationMut.isPending || deleteMut.isPending}
              onCreate={(v) => vacationMut.mutateAsync(v)}
              onDelete={(id) => deleteMut.mutateAsync(id)}
            />
          </AdminTabPanel>

          <AdminTabPanel when="specials" active={calendarTab}>
            <CalendarSpecialsAdmin />
            <CalendarCamAdmin />
          </AdminTabPanel>

          <AdminTabPanel when="warteliste" active={calendarTab}>
            <CalendarWaitlistAdmin />
            <CamInterestAdmin />
          </AdminTabPanel>

          <AdminTabPanel when="termine" active={calendarTab}>
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => setCalendarTab("neu")}
              className="btn-outline-gold w-full justify-center"
            >
              + Neues Zeitfenster anlegen
            </button>
            {groupedSlots.length > 0 && (
              <JumpCalendar
                todayKey={berlinDayKey(new Date())}
                marks={new Map(groupedSlots.map((group) => [group.dayKey, group.slots.length]))}
                onPick={(dayKey) => {
                  // Tag aufklappen und hinscrollen.
                  setOpenDays((prev) => new Set(prev).add(dayKey));
                  scrollToId(`kalender-tag-${dayKey}`);
                }}
              />
            )}
            {takenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowBooked((value) => !value)}
                aria-expanded={showBooked}
                className="flex w-full items-center justify-between gap-3 border border-champagne/15 bg-card px-4 py-3 text-left text-sm text-vanilla/70"
              >
                <span>
                  {takenCount} belegte {takenCount === 1 ? "Zeit" : "Zeiten"} {showBooked ? "eingeblendet" : "ausgeblendet"}
                </span>
                <span className="shrink-0 text-xs text-champagne">{showBooked ? "Ausblenden" : "Anzeigen"}</span>
              </button>
            )}
            {(slotsQ.isLoading || manualBookedQ.isLoading || busyQ.isLoading) && (
              <p className="text-vanilla/50 text-sm">Lade…</p>
            )}
            {!slotsQ.isLoading && availableSlots.length === 0 && (
              <p className="text-vanilla/50 text-sm border border-dashed border-champagne/20 p-6 text-center">
                {takenCount > 0 ? "Alle Zeitfenster sind belegt." : "Noch keine Zeitfenster angelegt."}
              </p>
            )}
            {groupedSlots.map((group) => (
              <section
                key={group.dayKey}
                id={`kalender-tag-${group.dayKey}`}
                className="scroll-mt-24 border border-champagne/15 bg-card"
              >
                <PartnerSinglesForDay dayKey={group.dayKey} className="p-3 pb-0" />
                <header className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-end sm:justify-between ${openDays.has(group.dayKey) ? "border-b border-champagne/15" : ""}`}>
                  <button
                    type="button"
                    onClick={() => toggleDay(group.dayKey)}
                    aria-expanded={openDays.has(group.dayKey)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <ChevronDown
                      size={20}
                      className={`shrink-0 text-champagne transition-transform ${openDays.has(group.dayKey) ? "rotate-180" : ""}`}
                    />
                    <span className="min-w-0">
                      <span className="eyebrow block text-champagne">
                        {format(group.date, "EEEE", { locale: de })}
                      </span>
                      <span className="font-display block text-xl text-vanilla">
                        {format(group.date, "dd.MM.yyyy", { locale: de })}
                      </span>
                      <span className="mt-0.5 block text-xs text-vanilla/60">
                        {group.slots
                          .flatMap((slot) => {
                            const parts = freeParts(slot, busyRanges);
                            return parts.length
                              ? parts
                              : [{ s: new Date(slot.starts_at).getTime(), e: new Date(slot.ends_at).getTime() }];
                          })
                          .map(rangeLabel)
                          .join(" · ")}
                        {group.slots.some((slot) => slot.is_duo) && (
                          <span className="text-champagne"> · Duo</span>
                        )}
                        {(bookedCountByDay.get(group.dayKey) ?? 0) > 0 && (
                          <span className="text-champagne"> · {bookedCountByDay.get(group.dayKey)} gebucht (ausgeblendet)</span>
                        )}
                        {group.slots.some((slot) => manualBookedIds.has(slot.id)) && (
                          <span className="text-vanilla"> · {group.slots.every((slot) => manualBookedIds.has(slot.id)) ? "öffentlich belegt" : "teilweise öffentlich belegt"}</span>
                        )}
                        {group.slots.some((slot) => slot.is_hidden) && (
                          <span className="text-vanilla/45"> · unsichtbar</span>
                        )}
                      </span>
                    </span>
                  </button>
                  <div className="flex w-full flex-col items-end gap-2 sm:w-auto sm:shrink-0">
                    <div className="flex flex-wrap justify-end gap-2">
                    {(() => {
                      const allBooked = group.slots.every((slot) => manualBookedIds.has(slot.id));
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            manualBookedMut.mutate({
                              ids: openSlots
                                .filter((slot) => berlinDayKey(slot.starts_at) === group.dayKey)
                                .map((slot) => slot.id),
                              booked: !allBooked,
                            })
                          }
                          disabled={manualBookedMut.isPending || manualBookedQ.isLoading}
                          aria-pressed={allBooked}
                          title={
                            allBooked
                              ? "Tag wieder freigeben: öffentlich wieder buchbar"
                              : "Ganzen Tag öffentlich als belegt anzeigen, ohne Termin einzutragen"
                          }
                          className={`border px-2.5 py-1.5 text-[0.6rem] uppercase tracking-[0.18em] transition disabled:opacity-40 ${
                            allBooked
                              ? "border-bordeaux bg-bordeaux/50 text-vanilla"
                              : "border-champagne/40 text-champagne hover:bg-champagne/10"
                          }`}
                        >
                          {allBooked ? "Tag belegt ✓" : "Tag als belegt zeigen"}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() =>
                        tentativeMut.mutate({
                          date: group.dayKey,
                          tentative: !tentativeDays.has(group.dayKey),
                        })
                      }
                      disabled={tentativeMut.isPending || tentativeQ.isLoading}
                      aria-pressed={tentativeDays.has(group.dayKey)}
                      title={
                        tentativeDays.has(group.dayKey)
                          ? "Hinweis „vorläufig“ wieder entfernen"
                          : "Öffentlich anzeigen: Vorläufige Termine, noch nicht fix – Anfragen trotzdem erwünscht"
                      }
                      className={`border px-2.5 py-1.5 text-[0.6rem] uppercase tracking-[0.18em] transition disabled:opacity-40 ${
                        tentativeDays.has(group.dayKey)
                          ? "border-amber-400 bg-amber-500/25 text-vanilla"
                          : "border-champagne/40 text-champagne hover:bg-champagne/10"
                      }`}
                    >
                      {tentativeDays.has(group.dayKey) ? "Vorläufig ✓" : "Vorläufig"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        minTotalMut.mutate({ date: group.dayKey, on: !minTotalDays.has(group.dayKey) })
                      }
                      disabled={minTotalMut.isPending || minTotalQ.isLoading}
                      aria-pressed={minTotalDays.has(group.dayKey)}
                      title={
                        minTotalDays.has(group.dayKey)
                          ? "Tag findet wieder normal statt, Hinweis entfernen"
                          : "Öffentlich anzeigen: Dieser Tag findet erst ab insgesamt 3 Stunden Buchung statt"
                      }
                      className={`border px-2.5 py-1.5 text-[0.6rem] uppercase tracking-[0.18em] transition disabled:opacity-40 ${
                        minTotalDays.has(group.dayKey)
                          ? "border-champagne bg-champagne/25 text-vanilla"
                          : "border-champagne/40 text-champagne hover:bg-champagne/10"
                      }`}
                    >
                      {minTotalDays.has(group.dayKey) ? "Erst ab 3 Std. ✓" : "Erst ab 3 Std."}
                    </button>
                    </div>
                    {minTotalDays.has(group.dayKey) && (
                      <p className="text-right text-xs text-champagne">
                        {minTotalDays.get(group.dayKey)
                          ? "3 Stunden sind gebucht, der Tag findet statt. Kunden sehen keinen Hinweis mehr."
                          : "Noch keine 3 Stunden fest gebucht. Kunden sehen den Hinweis."}
                      </p>
                    )}
                    <p className="text-xs text-vanilla/55">
                      {group.slots.length}{" "}
                      {group.slots.length === 1 ? "Zeitfenster" : "Zeitfenster"}{" "}
                      an diesem Tag
                    </p>
                    {openDays.has(group.dayKey) && group.slots.filter((slot) => !manualBookedIds.has(slot.id)).length >= 2 && (
                      <button
                        type="button"
                        onClick={() => startMerge(group.dayKey)}
                        disabled={mergeMut.isPending || splitMut.isPending}
                        className="btn-outline-gold !py-2 !px-3 !text-[0.58rem] max-w-full whitespace-normal text-center disabled:opacity-40"
                      >
                        <Combine size={13} className="shrink-0" />
                        {mergeMut.isPending
                          ? "Wird verbunden…"
                          : "Zeitfenster zusammenführen"}
                      </button>
                    )}
                  </div>
                </header>
                {openDays.has(group.dayKey) && (
                <div className="divide-y divide-champagne/10">
                  {group.slots.map((s) => {
                    const durationMinutes = Math.round(
                      (new Date(s.ends_at).getTime() -
                        new Date(s.starts_at).getTime()) /
                        (5 * 60_000),
                    ) * 5;
                    const durationLabel =
                      durationMinutes >= 60
                        ? `${Math.floor(durationMinutes / 60)} Std.${durationMinutes % 60 ? ` ${durationMinutes % 60} Min.` : ""}`
                        : `${durationMinutes} Min.`;
                    return (
                      <div
                        key={s.id}
                        className={`p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 ${
                          s.is_hidden ? "bg-anthracite/25 opacity-85" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-vanilla font-medium flex flex-wrap items-center gap-2">
                            <span className="text-[0.6rem] uppercase tracking-[0.2em] text-champagne/70 mr-1">
                              Zeitfenster
                            </span>
                            <span>
                              {slotStartHm(s.starts_at)}
                              {" – "}
                              {format(new Date(s.ends_at), "HH:mm", {
                                locale: de,
                              })}
                            </span>
                            <span className="text-xs text-vanilla/45">
                              ({durationLabel})
                            </span>
                            {s.is_duo && (s.duo_partner?.replace("OPTIONAL_DUO::", "").trim() || hiddenDuoNames[berlinDayKey(s.starts_at)]) && (
                              <span className="text-champagne">
                                · mit {s.duo_partner?.replace("OPTIONAL_DUO::", "").trim() || hiddenDuoNames[berlinDayKey(s.starts_at)]}
                                {!s.duo_partner?.replace("OPTIONAL_DUO::", "").trim() && (
                                  <span className="text-xs text-vanilla/45"> (versteckt)</span>
                                )}
                              </span>
                            )}
                            {minDurationsQ.data?.[s.id] && (
                              <span className="inline-flex items-center gap-1 text-[0.6rem] uppercase tracking-[0.2em] px-2 py-0.5 bg-champagne text-background">
                                Mind. {formatMinHours(minDurationsQ.data[s.id])}
                              </span>
                            )}
                            {manualBookedIds.has(s.id) && (
                              <span className="inline-flex items-center gap-1 text-[0.6rem] uppercase tracking-[0.2em] px-2 py-0.5 bg-bordeaux/60 text-vanilla">
                                Öffentlich belegt
                              </span>
                            )}
                            {s.is_hidden && (
                              <span className="inline-flex items-center gap-1 text-[0.6rem] uppercase tracking-[0.2em] px-2 py-0.5 bg-bordeaux/40 text-vanilla">
                                <EyeOff size={11} /> Unsichtbar
                              </span>
                            )}
                          </div>
                          {(() => {
                            const parts = freeParts(s, busyRanges);
                            const whole = parts.length === 1 && parts[0].e - parts[0].s === new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime();
                            return whole ? null : (
                              <div className="mt-1 text-xs text-champagne">
                                {parts.length ? `Noch frei: ${parts.map(rangeLabel).join(" · ")}` : "Komplett gebucht"}
                              </div>
                            );
                          })()}
                          <div className="text-[0.7rem] text-vanilla/45 mt-0.5 italic">
                            Kein einzelner Buchungsslot — Kunden wählen darin
                            Startzeit und Dauer frei ab 30 Min.
                          </div>
                          <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-vanilla/65">
                            <span className="text-[0.6rem] uppercase tracking-[0.2em] text-champagne/80">Mindestbuchung</span>
                            <select
                              value={String(minDurationsQ.data?.[s.id] ?? "")}
                              disabled={minDurationMut.isPending || minDurationsQ.isLoading}
                              onChange={(e) =>
                                minDurationMut.mutate({
                                  id: s.id,
                                  minutes: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              className="input-luxe !w-auto !py-1 !px-2 text-xs"
                            >
                              <option value="">Keine</option>
                              {[60, 90, 120, 150, 180, 240, 300, 360].map((m) => (
                                <option key={m} value={m}>
                                  mind. {formatMinHours(m)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <DayTypeEditor
                            key={`${s.id}-${s.is_duo}-${s.duo_partner ?? ""}-${hiddenDuoNames[berlinDayKey(s.starts_at)] ?? ""}`}
                            slotId={s.id}
                            isDuo={Boolean(s.is_duo)}
                            duoPartner={s.duo_partner ?? null}
                            hiddenPartner={hiddenDuoNames[berlinDayKey(s.starts_at)] ?? null}
                            onSaved={() => {
                              qc.invalidateQueries({ queryKey: ["admin-slots"] });
                              qc.invalidateQueries({ queryKey: ["hidden-duo-names"] });
                              qc.invalidateQueries({ queryKey: ["public-slots"] });
                            }}
                          />
                          <div className="text-xs text-vanilla/55 mt-1 flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1 min-w-0">
                              <MapPin size={11} />{" "}
                              <span className="truncate">{realLocation(s.location)}{isPrivateLocation(s.location) ? " (versteckt)" : ""}</span>
                            </span>
                            {realLocation(s.location) && (
                              <label
                                className="inline-flex items-center gap-1.5 cursor-pointer"
                                title="Haken an: Studio steht im öffentlichen Kalender. Haken aus: Studio nur im Admin, öffentlich steht „Ort wird nach der Buchungsbestätigung bekannt gegeben“."
                              >
                                <input
                                  type="checkbox"
                                  checked={!isPrivateLocation(s.location)}
                                  disabled={updateTimesMut.isPending}
                                  onChange={(e) =>
                                    updateTimesMut.mutate({
                                      id: s.id,
                                      starts_at: new Date(s.starts_at).toISOString(),
                                      ends_at: new Date(s.ends_at).toISOString(),
                                      location: markPrivateLocation(realLocation(s.location) as string, !e.target.checked),
                                    })
                                  }
                                />
                                {isPrivateLocation(s.location) ? <EyeOff size={12} /> : <Eye size={12} />}
                                Studio im Kalender anzeigen
                              </label>
                            )}
                            {s.is_duo && (
                              <span className="text-champagne uppercase tracking-[0.2em]">
                                {s.duo_partner?.startsWith("OPTIONAL_DUO::") ? "Flex" : "Nur Duo"}
                              </span>
                            )}
                            {s.is_content_shoot && (
                              <span className="text-champagne uppercase tracking-[0.2em]">
                                Content
                              </span>
                            )}
                            <StatusBadge status={s.status} />
                            <label
                              className="inline-flex items-center gap-1.5 text-vanilla/60"
                              title="Mindestpause zwischen zwei Buchungen innerhalb dieses Fensters"
                            >
                              Puffer
                              <input
                                type="number"
                                min={0}
                                max={240}
                                step={15}
                                defaultValue={s.buffer_minutes ?? 30}
                                onBlur={(e) => {
                                  const v = Math.max(
                                    0,
                                    Math.min(240, Number(e.target.value) || 0),
                                  );
                                  if (v !== (s.buffer_minutes ?? 30))
                                    bufferMut.mutate({
                                      id: s.id,
                                      buffer_minutes: v,
                                    });
                                }}
                                className="w-16 bg-anthracite/40 border border-champagne/20 px-2 py-0.5 text-vanilla text-xs"
                              />
                              Min
                            </label>
                          </div>
                          {editingSlotId === s.id && (
                            <SlotTimeEditor
                              slot={s}
                              studios={studiosQ.data}
                              pending={updateTimesMut.isPending}
                              onCancel={() => setEditingSlotId(null)}
                              onSave={(value) =>
                                updateTimesMut.mutateAsync({
                                  id: s.id,
                                  ...value,
                                })
                              }
                            />
                          )}
                          {splittingSlotId === s.id && (
                            <SlotSplitEditor
                              slot={s}
                              pending={splitMut.isPending}
                              onCancel={() => setSplittingSlotId(null)}
                              onSave={(splitAts) =>
                                splitMut.mutateAsync({
                                  slot_id: s.id,
                                  split_ats: splitAts,
                                })
                              }
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-1 sm:shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              manualBookedMut.mutate({
                                ids: [s.id],
                                booked: !manualBookedIds.has(s.id),
                              })
                            }
                            disabled={manualBookedMut.isPending || manualBookedQ.isLoading}
                            className={`mr-1 border px-2.5 py-1.5 text-[0.6rem] uppercase tracking-[0.18em] transition disabled:opacity-40 ${
                              manualBookedIds.has(s.id)
                                ? "border-bordeaux bg-bordeaux/50 text-vanilla"
                                : "border-champagne/40 text-champagne hover:bg-champagne/10"
                            }`}
                            aria-pressed={manualBookedIds.has(s.id)}
                            title={
                              manualBookedIds.has(s.id)
                                ? "Wieder frei: öffentlich wieder buchbar"
                                : "Öffentlich als belegt anzeigen"
                            }
                          >
                            {manualBookedIds.has(s.id) ? "Belegt ✓" : "Belegt"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlotId(null);
                              setSplittingSlotId(
                                splittingSlotId === s.id ? null : s.id,
                              );
                            }}
                            disabled={splitMut.isPending || mergeMut.isPending}
                            className="text-vanilla/50 hover:text-champagne transition p-2 disabled:opacity-40"
                            aria-label="Zeitfenster trennen"
                            title="Zeitfenster an mehreren Uhrzeiten trennen"
                          >
                            <Scissors size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setSplittingSlotId(null);
                              setEditingSlotId(
                                editingSlotId === s.id ? null : s.id,
                              );
                            }}
                            disabled={updateTimesMut.isPending}
                            className="text-vanilla/50 hover:text-champagne transition p-2"
                            aria-label="Zeitfenster bearbeiten"
                            title="Beginn oder Ende ändern"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() =>
                              hiddenMut.mutate({
                                id: s.id,
                                is_hidden: !s.is_hidden,
                              })
                            }
                            disabled={hiddenMut.isPending}
                            className="text-vanilla/50 hover:text-champagne transition p-2"
                            aria-label={
                              s.is_hidden
                                ? "Sichtbar schalten"
                                : "Unsichtbar schalten"
                            }
                            title={
                              s.is_hidden
                                ? "Öffentlich sichtbar schalten"
                                : "Unsichtbar schalten"
                            }
                          >
                            {s.is_hidden ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </button>
                          <button
                            onClick={() => {
                              if (confirm("Dieses Zeitfenster löschen?"))
                                deleteMut.mutate(s.id);
                            }}
                            className="text-vanilla/40 hover:text-destructive transition p-2"
                            aria-label="Löschen"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}
              </section>
            ))}
          </div>
          </AdminTabPanel>
        </div>
      </section>
    </>
  );
}

function SlotSplitEditor({
  slot,
  pending,
  onSave,
  onCancel,
}: {
  slot: Slot;
  pending: boolean;
  onSave: (splitAts: string[]) => Promise<unknown>;
  onCancel: () => void;
}) {
  const startMs = new Date(slot.starts_at).getTime();
  const endMs = new Date(slot.ends_at).getTime();
  const inputFormat = "yyyy-MM-dd'T'HH:mm";
  const midpoint = new Date(
    Math.round((startMs + endMs) / 2 / (15 * 60_000)) * 15 * 60_000,
  );
  const [splitTimes, setSplitTimes] = useState([format(midpoint, inputFormat)]);
  const [error, setError] = useState<string | null>(null);

  function addSplitTime() {
    setSplitTimes((current) => {
      const used = current
        .map((value) => new Date(value).getTime())
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      const candidate = Math.min(
        endMs - 30 * 60_000,
        (used.at(-1) ?? startMs) + 30 * 60_000,
      );
      if (
        candidate <= startMs ||
        candidate >= endMs ||
        used.includes(candidate)
      )
        return current;
      return [...current, format(new Date(candidate), inputFormat)];
    });
  }

  async function save() {
    setError(null);
    const parsed = splitTimes
      .map((value) => new Date(value).getTime())
      .sort((a, b) => a - b);
    if (parsed.some((value) => !Number.isFinite(value))) {
      setError("Bitte nur gültige Trennzeiten auswählen.");
      return;
    }
    const unique = [...new Set(parsed)];
    const boundaries = [startMs, ...unique, endMs];
    if (unique.length !== parsed.length) {
      setError("Jede Trennzeit darf nur einmal vorkommen.");
      return;
    }
    if (
      boundaries.some(
        (value, index) =>
          index > 0 && value - boundaries[index - 1] < 30 * 60_000,
      )
    ) {
      setError("Jedes neue Zeitfenster muss mindestens 30 Minuten lang sein.");
      return;
    }
    try {
      await onSave(unique.map((value) => new Date(value).toISOString()));
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Das Zeitfenster konnte nicht getrennt werden.",
      );
    }
  }

  return (
    <div className="mt-4 border border-champagne/25 bg-anthracite/30 p-4">
      <div className="eyebrow text-champagne mb-2">Zeitfenster trennen</div>
      <p className="mb-3 text-[0.68rem] leading-relaxed text-vanilla/55">
        Lege eine oder mehrere Trennzeiten fest. Buchungen bleiben bei ihrer
        bisherigen Uhrzeit und werden dem passenden neuen Zeitfenster
        zugeordnet.
      </p>
      <div className="space-y-2">
        {splitTimes.map((splitAt, index) => (
          <div key={`${index}-${splitAt}`} className="flex items-center gap-2">
            <input
              type="datetime-local"
              value={splitAt}
              min={format(new Date(startMs + 30 * 60_000), inputFormat)}
              max={format(new Date(endMs - 30 * 60_000), inputFormat)}
              step={900}
              onChange={(event) =>
                setSplitTimes((current) =>
                  current.map((value, itemIndex) =>
                    itemIndex === index ? event.target.value : value,
                  ),
                )
              }
              className="input-luxe !py-2 max-w-xs"
              aria-label={`Trennzeit ${index + 1}`}
            />
            {splitTimes.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setSplitTimes((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
                disabled={pending}
                className="p-2 text-vanilla/45 hover:text-destructive"
                aria-label={`Trennzeit ${index + 1} entfernen`}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addSplitTime}
        disabled={pending}
        className="mt-3 btn-outline-gold !py-2 !px-3 !text-[0.62rem]"
      >
        <Plus size={12} /> Weitere Trennzeit
      </button>
      <p className="mt-2 text-[0.65rem] text-vanilla/45">
        Mindestens 30 Minuten pro Abschnitt. Trennzeiten dürfen nicht in
        Buchungen oder deren Puffer liegen.
      </p>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="btn-gold !py-2 !px-3 !text-[0.65rem]"
        >
          <Scissors size={12} />{" "}
          {pending
            ? "Wird getrennt…"
            : `In ${splitTimes.length + 1} Zeitfenster trennen`}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
        >
          <X size={12} /> Abbrechen
        </button>
      </div>
    </div>
  );
}

type ExportChoice = "day" | "month" | "year" | "all" | "calendar";

function FreeSlotImageExport({
  slots,
  loading,
}: {
  slots: Slot[];
  loading: boolean;
}) {
  const freeSlots = slots.filter(
    (slot) =>
      slot.status === "open" &&
      !slot.is_hidden &&
      new Date(slot.ends_at).getTime() > Date.now(),
  );
  const dayKeys = [
    ...new Set(
      freeSlots.map((slot) => format(new Date(slot.starts_at), "yyyy-MM-dd")),
    ),
  ].sort();
  const monthKeys = [...new Set(dayKeys.map((day) => day.slice(0, 7)))].sort();
  const years = [
    ...new Set(monthKeys.map((month) => Number(month.slice(0, 4)))),
  ].sort((a, b) => a - b);
  const [choice, setChoice] = useState<ExportChoice>("all");
  const [year, setYear] = useState<number>(
    years[0] ?? new Date().getFullYear(),
  );
  const monthsForYear = monthKeys.filter(
    (month) => Number(month.slice(0, 4)) === year,
  );
  const [monthKey, setMonthKey] = useState<string>(monthKeys[0] ?? "");
  const [dayKey, setDayKey] = useState<string>(dayKeys[0] ?? "");
  const [exporting, setExporting] = useState(false);
  // Abfrage vor dem Download: welche Duo-/Flex-Namen sollen aufs Bild?
  const [nameAsk, setNameAsk] = useState<Array<{ dayKey: string; flex: boolean; name: string; include: boolean; hidden: boolean }> | null>(null);
  const [visibleNamesForAsk, setVisibleNamesForAsk] = useState<Record<string, string>>({});
  const hiddenNamesQ = useHiddenDuoNames();
  const listPublicSlots = useServerFn(listUpcomingSlots);
  const publicCalendarQ = useQuery({ queryKey: ["public-slots", "admin-image-export"], queryFn: () => listPublicSlots(), enabled: choice === "calendar" });
  const listMinDurationsForImage = useServerFn(listSlotMinDurations);
  const imageMinDurationsQ = useQuery({ queryKey: ["slot-min-durations"], queryFn: () => listMinDurationsForImage() });
  const listSpecialsForImage = useServerFn(listCalendarSpecials);
  const imageSpecialsQ = useQuery({ queryKey: ["calendar-specials"], queryFn: () => listSpecialsForImage() });
  const imageSpecialDays = new Set((imageSpecialsQ.data ?? []).map((special) => special.date));

  const activeMonth = monthsForYear.includes(monthKey)
    ? monthKey
    : (monthsForYear[0] ?? "");
  const daysForMonth = dayKeys.filter((day) => day.startsWith(`${activeMonth}-`));
  const activeDay = daysForMonth.includes(dayKey) ? dayKey : (daysForMonth[0] ?? "");

  // Offene Zeitfenster der aktuellen Auswahl.
  function slotsInSelection() {
    return freeSlots.filter((slot) => {
      const key = format(new Date(slot.starts_at), "yyyy-MM-dd");
      if (choice === "day") return key === activeDay;
      if (choice === "month" || choice === "calendar") return key.startsWith(`${activeMonth}-`);
      if (choice === "year") return key.startsWith(`${year}-`);
      return true;
    });
  }

  // Beim Teilen fürs WhatsApp-Status geht nur der Buchungslink mit (Wunsch 20.12.2026: keine Texte).
  const [statusCopied, setStatusCopied] = useState(false);
  function statusTextFor(_names: Record<string, string>) {
    return BOOKING_LINK;
  }
  function visibleNamesInSelection() {
    return Object.fromEntries(duoDaysInSelection().filter((day) => day.name && !day.hidden).map((day) => [day.dayKey, day.name]));
  }

  // Duo-/Flex-Tage der aktuellen Auswahl (für die Namensfrage).
  function duoDaysInSelection() {
    const selected = slotsInSelection();
    const byDay = new Map<string, { dayKey: string; flex: boolean; name: string; include: boolean; hidden: boolean }>();
    for (const slot of selected) {
      if (!slot.is_duo) continue;
      const dayKey = berlinDayKey(slot.starts_at);
      const visible = slot.duo_partner?.replace("OPTIONAL_DUO::", "").trim() ?? "";
      const hiddenName = hiddenNamesQ.data?.[dayKey] ?? "";
      const existing = byDay.get(dayKey);
      if (existing) {
        if (!existing.name && (visible || hiddenName)) Object.assign(existing, { name: visible || hiddenName, hidden: !visible && Boolean(hiddenName) });
        continue;
      }
      byDay.set(dayKey, {
        dayKey,
        flex: Boolean(slot.duo_partner?.startsWith("OPTIONAL_DUO::")),
        name: visible || hiddenName,
        include: false,
        hidden: !visible && Boolean(hiddenName),
      });
    }
    return [...byDay.values()].sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  }

  async function downloadCalendarGrid(gridNames: Record<string, string> = {}) {
    if (!activeMonth) throw new Error("Bitte einen Monat auswählen.");
    const [selectedYear, selectedMonth] = activeMonth.split("-").map(Number);
    const firstWeekday = (new Date(selectedYear, selectedMonth - 1, 1).getDay() + 6) % 7;
    const monthDays = new Date(selectedYear, selectedMonth, 0).getDate();
    const publicSlots = publicCalendarQ.data ?? [];
    if (publicCalendarQ.isLoading || publicCalendarQ.isError) throw new Error("Kalenderdaten sind noch nicht verfügbar.");
    const publicByDay = new Map(publicSlots.map((slot) => [format(new Date(slot.starts_at), "yyyy-MM-dd"), slot]));
    const rows = Math.ceil((firstWeekday + monthDays) / 7);
    const canvas = document.createElement("canvas");
    canvas.width = 1120;
    canvas.height = 290 + rows * 134 + 80;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Bild konnte nicht erstellt werden.");
    ctx.fillStyle = "#17120f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#514237";
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e5c48c";
    ctx.font = "58px Georgia, serif";
    ctx.fillText(format(new Date(selectedYear, selectedMonth - 1, 15), "LLLL yyyy", { locale: de }), 560, 152);
    const labels = ["MO", "DI", "MI", "DO", "FR", "SA", "SO"];
    ctx.font = "23px Arial, sans-serif";
    ctx.fillStyle = "#9c9188";
    labels.forEach((label, index) => ctx.fillText(label, 84 + index * 136 + 68, 245));
    const today = format(new Date(), "yyyy-MM-dd");
    for (let day = 1; day <= monthDays; day++) {
      const key = activeMonth + "-" + String(day).padStart(2, "0");
      const index = firstWeekday + day - 1;
      const x = 84 + (index % 7) * 136;
      const y = 290 + Math.floor(index / 7) * 134;
      const daySlot = publicByDay.get(key);
      const booked = Boolean(daySlot?.is_fully_booked && !daySlot?.is_vacation);
      const vacation = Boolean(daySlot?.is_vacation);
      const available = Boolean(daySlot && !booked && !vacation);
      const past = key < today;
      if (!past && (booked || vacation || available)) {
        ctx.fillStyle = vacation ? "#3c281c" : booked ? "#371b23" : "#27231d";
        ctx.fillRect(x + 5, y + 5, 126, 124);
        ctx.strokeStyle = vacation ? "#9b6133" : booked ? "#70313f" : "#b89b6b";
        ctx.strokeRect(x + 5, y + 5, 126, 124);
      }
      ctx.fillStyle = past ? "#4c4642" : "#e7d5bd";
      ctx.font = "40px Georgia, serif";
      ctx.fillText(String(day), x + 68, y + 65);
      if (!past && (booked || vacation)) {
        ctx.font = "18px Arial, sans-serif";
        ctx.fillText(vacation ? "URLAUB" : "BELEGT", x + 68, y + 100);
      } else if (!past && available) {
        // Markierungen oben im Tag wie im öffentlichen Kalender (Schrift passt sich der Breite an).
        const dayLabels = [
          imageSpecialDays.has(key) ? "SPECIAL" : "",
          daySlot?.is_duo ? (daySlot.duo_partner?.startsWith("OPTIONAL_DUO::") ? "FLEX" : "DUO") : "",
          daySlot?.is_content_shoot ? "CONTENT" : "",
        ].filter(Boolean);
        if (dayLabels.length) {
          ctx.textAlign = "center";
          ctx.fillStyle = "#e5c48c";
          const labelText = dayLabels.join(" · ");
          let labelSize = 14;
          ctx.font = `bold ${labelSize}px Arial, sans-serif`;
          while (labelSize > 9 && ctx.measureText(labelText).width > 116) {
            labelSize -= 1;
            ctx.font = `bold ${labelSize}px Arial, sans-serif`;
          }
          ctx.fillText(labelText, x + 68, y + 27);
        }
        const gridName = gridNames[key]?.trim();
        if (gridName) {
          // Name der Kollegin (nur wenn beim Download ausgewählt).
          ctx.textAlign = "center";
          ctx.fillStyle = "#e5c48c";
          const nameText = "mit " + gridName;
          let nameSize = 13;
          ctx.font = `bold ${nameSize}px Arial, sans-serif`;
          while (nameSize > 8 && ctx.measureText(nameText).width > 116) {
            nameSize -= 1;
            ctx.font = `bold ${nameSize}px Arial, sans-serif`;
          }
          ctx.fillText(nameText, x + 68, y + 86);
        }
        const dayMinMinutes = minMinutesForDay(imageMinDurationsQ.data, daySlot as any);
        if (dayMinMinutes != null) {
          // Extra-Zeit mit Mindestbuchung unten im Tag, z. B. „EXTRA · ab 3h“.
          ctx.textAlign = "center";
          ctx.fillStyle = "#e5c48c";
          ctx.font = "bold 14px Arial, sans-serif";
          ctx.fillText("EXTRA · ab " + (dayMinMinutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + "h", x + 68, y + 121);
        }
        ctx.fillStyle = "#e5c48c";
        ctx.beginPath();
        ctx.arc(x + 68, y + 100, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    await saveCanvasAsPng(canvas, "lady-vanilla-ice-monatskalender-" + activeMonth + ".png");
  }

  function startDownload() {
    if (freeSlots.length === 0 && choice !== "calendar") return;
    const duoDays = duoDaysInSelection();
    // Sichtbare Namen kommen ohne Frage aufs Bild.
    const visibleNames = Object.fromEntries(duoDays.filter((day) => day.name && !day.hidden).map((day) => [day.dayKey, day.name]));
    // Nur bei versteckten Namen wird gefragt.
    const hiddenDays = duoDays.filter((day) => day.hidden);
    if (hiddenDays.length) {
      setVisibleNamesForAsk(visibleNames);
      setNameAsk(hiddenDays.map((day) => ({ ...day, include: true })));
      return;
    }
    void downloadImage(visibleNames);
  }

  async function downloadImage(names: Record<string, string>) {
    if (freeSlots.length === 0 && choice !== "calendar") return;
    setNameAsk(null);
    setExporting(true);
    setImageDuoNames(names);
    // Text gleich in die Zwischenablage (falls WhatsApp ihn nicht automatisch übernimmt) und beim Teilen mitgeben.
    const shareText = statusTextFor(names);
    setImageShareText(shareText);
    if (shareText.trim()) {
      navigator.clipboard?.writeText(shareText).then(() => setStatusCopied(true), () => setStatusCopied(false));
    }
    try {
      if (choice === "calendar") {
        await downloadCalendarGrid(names);
      } else if (choice === "day") {
        if (!activeDay) throw new Error("Für diesen Monat gibt es keinen offenen Tag.");
        await exportCalendarImage({ type: "day", dayKey: activeDay });
      } else if (choice === "month") {
        if (!activeMonth)
          throw new Error("Für dieses Jahr gibt es keinen offenen Monat.");
        await exportCalendarImage({ type: "month", monthKey: activeMonth });
      } else if (choice === "year") {
        await exportCalendarImage({ type: "year", year });
      } else {
        await exportCalendarImage({ type: "all" });
      }
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Das Bild konnte nicht gespeichert werden.",
      );
    } finally {
      setImageDuoNames({});
      setImageShareText("");
      setExporting(false);
    }
  }

  return (
    <section className="mt-8 border border-champagne/35 bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2 text-champagne">
        <Crown size={19} strokeWidth={1.4} />
        <h2 className="font-display text-2xl">Freie Termine als Bild</h2>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-vanilla/55">
        Wähle einen einzelnen Tag, einen Monat, ein Jahr oder alle offenen Termine und lade das Bild
        direkt herunter.
      </p>

      <div className="mt-5 grid gap-3">
        <label className="block text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/55">
          Export auswählen
        </label>
        <select
          className="input-luxe"
          value={choice}
          onChange={(event) => setChoice(event.target.value as ExportChoice)}
        >
          <option value="day">Einzelner Tag</option>
          <option value="month">Einzelner Monat</option>
          <option value="calendar">Monatskalender als Bild (wie auf der Webseite)</option>
          <option value="year">Ganzes Jahr</option>
          <option value="all">Alle offenen Termine</option>
        </select>

        {choice !== "all" && (
          <select
            className="input-luxe"
            value={year}
            onChange={(event) => {
              const nextYear = Number(event.target.value);
              setYear(nextYear);
              const nextMonth = monthKeys.find(
                (month) => Number(month.slice(0, 4)) === nextYear,
              );
              if (nextMonth) setMonthKey(nextMonth);
            }}
          >
            {(years.length ? years : [new Date().getFullYear()]).map(
              (availableYear) => (
                <option key={availableYear} value={availableYear}>
                  {availableYear}
                </option>
              ),
            )}
          </select>
        )}

        {(choice === "month" || choice === "day" || choice === "calendar") && (
          <select
            className="input-luxe"
            value={activeMonth}
            onChange={(event) => { setMonthKey(event.target.value); const firstDay = dayKeys.find((day) => day.startsWith(`${event.target.value}-`)); if (firstDay) setDayKey(firstDay); }}
          >
            {monthsForYear.map((month) => (
              <option key={month} value={month}>
                {format(new Date(`${month}-15T12:00:00`), "MMMM yyyy", {
                  locale: de,
                })}
              </option>
            ))}
          </select>
        )}

        {choice === "day" && (
          <select className="input-luxe" value={activeDay} onChange={(event) => setDayKey(event.target.value)}>
            {daysForMonth.map((day) => (
              <option key={day} value={day}>
                {format(new Date(`${day}T12:00:00`), "EEEE, dd.MM.yyyy", { locale: de })}
              </option>
            ))}
          </select>
        )}

        <div className="border border-champagne/25 bg-anthracite/20 p-4 space-y-2">
          <label className="block text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/55">
            Link für den WhatsApp-Status
          </label>
          <p className="text-sm text-vanilla break-all">{BOOKING_LINK}</p>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(BOOKING_LINK).then(() => setStatusCopied(true), () => alert("Kopieren ging nicht. Bitte Link markieren und kopieren."));
            }}
            className="btn-outline-gold !py-2 !px-3 !text-[0.6rem]"
          >
            📋 Link kopieren
          </button>
          <p className="text-[0.7rem] text-vanilla/50">
            {statusCopied
              ? "✅ Link ist kopiert. Falls er in WhatsApp nicht schon drinsteht: ins Textfeld tippen und einfügen."
              : "Beim Teilen geht nur dieser Buchungslink mit (anklickbar) und wird zusätzlich kopiert."}
          </p>
        </div>

        {nameAsk ? (
          <div className="border border-champagne/40 bg-anthracite/30 p-4 space-y-3">
            <p className="text-sm text-vanilla">Versteckter Duo-Name: Soll er mit aufs Bild?</p>
            <p className="text-xs text-vanilla/55">
              Mit Haken kommt der Name aufs Bild, ohne Haken steht nur Duo bzw. Flex drauf. Im Kalender bleibt der Name versteckt.
            </p>
            {nameAsk.map((entry, index) => (
              <div key={entry.dayKey} className="flex flex-wrap items-center gap-2 text-xs text-vanilla/75">
                <label className="inline-flex items-center gap-2 cursor-pointer min-w-[11rem]">
                  <input
                    type="checkbox"
                    checked={entry.include}
                    onChange={(event) => setNameAsk((prev) => prev?.map((item, i) => (i === index ? { ...item, include: event.target.checked } : item)) ?? null)}
                  />
                  <span>
                    {format(new Date(`${entry.dayKey}T12:00:00`), "EEE dd.MM.", { locale: de })} · {entry.flex ? "Flex" : "Duo"}
                    {" · mit "}<strong className="text-champagne">{entry.name}</strong>
                  </span>
                </label>
              </div>
            ))}
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void downloadImage({ ...visibleNamesForAsk, ...Object.fromEntries(nameAsk.filter((entry) => entry.include).map((entry) => [entry.dayKey, entry.name])) })}
                className="btn-gold w-full !py-3 !text-[0.65rem]"
              >
                <Download size={14} /> Mit Namen herunterladen
              </button>
              <button
                type="button"
                onClick={() => void downloadImage(visibleNamesForAsk)}
                className="btn-outline-gold w-full !py-3 !text-[0.65rem]"
              >
                Ohne versteckte Namen
              </button>
            </div>
            <button type="button" onClick={() => setNameAsk(null)} className="text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/50 hover:text-vanilla">
              Abbrechen
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={startDownload}
            disabled={loading || exporting || (choice === "calendar" ? publicCalendarQ.isLoading : freeSlots.length === 0)}
            className="btn-gold w-full !py-3 !text-[0.65rem] disabled:opacity-40"
          >
            <Download size={14} />
            {exporting ? "Bild wird erstellt…" : "Bild herunterladen"}
          </button>
        )}
      </div>

      {!loading && freeSlots.length === 0 && (
        <p className="mt-3 text-xs text-vanilla/50">
          Aktuell sind keine offenen, sichtbaren Termine vorhanden.
        </p>
      )}
    </section>
  );
}

function VacationForm({
  vacations,
  pending,
  onCreate,
  onDelete,
}: {
  vacations: Slot[];
  pending: boolean;
  onCreate: (value: { starts_at: string; ends_at: string }) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!from || !to) return;
    if (to < from) {
      alert("Das Bis-Datum darf nicht vor dem Von-Datum liegen.");
      return;
    }
    const endExclusive = new Date(`${to}T00:00:00.000Z`);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
    await onCreate({
      starts_at: `${from}T00:00:00.000Z`,
      ends_at: endExclusive.toISOString(),
    });
    setFrom("");
    setTo("");
  }

  return (
    <section className="mb-8 border border-champagne/25 bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Plane size={17} className="text-champagne" />
        <div>
          <div className="eyebrow text-champagne">Urlaub</div>
          <p className="text-xs text-vanilla/50 mt-1">
            Der Zeitraum wird im öffentlichen Kalender als Urlaub markiert und ist nicht buchbar.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
        <label className="text-xs text-vanilla/65">
          <span className="block mb-1 uppercase tracking-[0.16em] text-[0.6rem]">Von</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full bg-anthracite/40 border border-champagne/20 px-3 py-2 text-vanilla"
            required
          />
        </label>
        <label className="text-xs text-vanilla/65">
          <span className="block mb-1 uppercase tracking-[0.16em] text-[0.6rem]">Bis</span>
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
            className="w-full bg-anthracite/40 border border-champagne/20 px-3 py-2 text-vanilla"
            required
          />
        </label>
        <button
          type="submit"
          disabled={pending || !from || !to}
          className="btn-gold !py-2.5 !px-4 !text-[0.65rem] disabled:opacity-40"
        >
          <Plane size={13} /> Urlaub eintragen
        </button>
      </form>

      {vacations.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-champagne/15 pt-4">
          <div className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45">
            Eingetragene Urlaubszeiten
          </div>
          {vacations.map((vacation) => {
            const inclusiveEnd = new Date(new Date(vacation.ends_at).getTime() - 24 * 60 * 60_000);
            return (
              <div
                key={vacation.id}
                className="flex items-center justify-between gap-3 border border-champagne/15 bg-anthracite/25 px-3 py-2"
              >
                <span className="text-sm text-vanilla/80">
                  {format(new Date(vacation.starts_at), "dd.MM.yyyy", { locale: de })}
                  {" – "}
                  {format(inclusiveEnd, "dd.MM.yyyy", { locale: de })}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (confirm("Diesen Urlaubszeitraum löschen?")) void onDelete(vacation.id);
                  }}
                  className="text-vanilla/45 hover:text-bordeaux p-2 disabled:opacity-40"
                  aria-label="Urlaub löschen"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function SlotTimeEditor({
  slot,
  studios = DEFAULT_STUDIOS,
  pending,
  onSave,
  onCancel,
}: {
  slot: Slot;
  studios?: StudioOption[];
  pending: boolean;
  onSave: (value: { starts_at: string; ends_at: string; location?: string }) => Promise<unknown>;
  onCancel: () => void;
}) {
  const currentLocation = realLocation(slot.location) ?? "";
  const studioValues = studios.map((studio) => `${studio.name}, ${studio.address}`);
  const [location, setLocation] = useState(currentLocation);
  const [hideLocation, setHideLocation] = useState(isPrivateLocation(slot.location));
  const startDate = new Date(slot.starts_at);
  const endDate = new Date(slot.ends_at);
  const [date, setDate] = useState(format(startDate, "yyyy-MM-dd"));
  const [start, setStart] = useState(format(startDate, "HH:mm"));
  const [end, setEnd] = useState(format(endDate, "HH:mm"));
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const startsAt = new Date(`${date}T${start}:00`);
    const endsAt = new Date(`${date}T${end}:00`);
    if (end <= start) endsAt.setDate(endsAt.getDate() + 1);
    try {
      await onSave({
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        location: location.trim() ? markPrivateLocation(location.trim(), hideLocation) : undefined,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Zeitfenster konnte nicht gespeichert werden.",
      );
    }
  }

  return (
    <div className="mt-4 border border-champagne/25 bg-anthracite/30 p-4">
      <div className="eyebrow text-champagne mb-3">Zeitfenster bearbeiten</div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/45 mb-1">
            Datum
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-luxe !py-2"
          />
        </div>
        <div>
          <label className="block text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/45 mb-1">
            Von
          </label>
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="input-luxe !py-2"
          />
        </div>
        <div>
          <label className="block text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/45 mb-1">
            Bis
          </label>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="input-luxe !py-2"
          />
        </div>
      </div>
      <p className="mt-2 text-[0.65rem] text-vanilla/45">
        Liegt „Bis“ vor „Von“, endet das Zeitfenster automatisch am folgenden
        Tag.
      </p>
      <div className="mt-4">
        <label className="block text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/45 mb-1">
          Ort / Studio
        </label>
        <select
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="input-luxe !py-2"
        >
          {currentLocation && !studioValues.includes(currentLocation) && (
            <option value={currentLocation}>{currentLocation}</option>
          )}
          {studios.map((studio) => (
            <option key={studio.id} value={`${studio.name}, ${studio.address}`}>
              {studio.name} · {studio.address}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3">
        <label className="flex items-start gap-3 text-xs text-vanilla/70 cursor-pointer border border-champagne/15 bg-anthracite/30 p-3">
          <input
            type="checkbox"
            checked={!hideLocation}
            onChange={(e) => setHideLocation(!e.target.checked)}
            className="mt-0.5 accent-[var(--color-champagne)]"
          />
          <span>
            <span className="text-champagne">Studio im Kalender anzeigen</span> — Haken aus: auf der Homepage steht dann „{PRIVATE_LOCATION_PUBLIC_TEXT.de}“. Du siehst das Studio weiterhin hier im Admin.
          </span>
        </label>
      </div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="btn-gold !py-2 !px-3 !text-[0.65rem]"
        >
          <Save size={12} /> {pending ? "Speichert…" : "Speichern"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
        >
          <X size={12} /> Abbrechen
        </button>
      </div>
    </div>
  );
}

function CalendarSubscribeButton() {
  const getUrl = useServerFn(getCalendarFeedUrl);
  const [url, setUrl] = useState<string | null>(null);
  const [webcalUrl, setWebcalUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    const { token } = await getUrl();
    const host = window.location.hostname;
    const isProd =
      host === "lady-vanillaice.com" || host === "www.lady-vanillaice.com";
    const base = isProd
      ? window.location.origin
      : "https://lady-vanillaice.com";
    const feed = `${base}/api/public/calendar/${token}.ics`;
    const webcalFeed = feed.replace(/^https?:\/\//, "webcal://");
    setUrl(feed);
    setWebcalUrl(webcalFeed);
  }

  async function copyUrl() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked by the browser; the URL remains selectable.
    }
  }
  if (!url) {
    return (
      <button
        type="button"
        onClick={load}
        className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]"
      >
        Kalender-Feed (iCal) anzeigen
      </button>
    );
  }
  return (
    <div className="flex-1 min-w-0 text-xs text-vanilla/70 border border-champagne/20 p-3 bg-card space-y-3">
      <div className="flex flex-wrap gap-2">
        {webcalUrl && (
          <button
            type="button"
            onClick={() => {
              window.location.href = webcalUrl;
            }}
            className="btn-gold !py-2 !px-3 !text-[0.65rem]"
          >
            <CalendarPlus size={13} /> In Apple Kalender öffnen
          </button>
        )}
        <button
          onClick={copyUrl}
          className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
        >
          <Copy size={13} /> Vollständige URL kopieren
        </button>
      </div>
      {webcalUrl && (
        <div className="space-y-2">
          <div className="text-vanilla/60">
            Farbig getrennt: Apple Kalender kann Farben nur pro Kalender. Abonniere dafür beide
            und stelle in Apple Kalender Single auf Rot und Duo auf Orange (Kalender antippen → Farbe).
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                window.location.href = webcalUrl.replace(/\.ics$/, "/single.ics");
              }}
              className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
            >
              <span className="w-2 h-2 rounded-full bg-red-600 inline-block" /> Nur Single abonnieren
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = webcalUrl.replace(/\.ics$/, "/duo.ics");
              }}
              className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]"
            >
              <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" /> Nur Duo abonnieren
            </button>
          </div>
        </div>
      )}
      <div>
        <div className="text-champagne mb-1">
          Abo-URL {copied && <span className="text-vanilla/50">· kopiert</span>}
        </div>
        <div className="font-mono break-all text-vanilla/80 select-all">
          {url}
        </div>
      </div>
      <div className="text-vanilla/50">
        Am iPhone am besten direkt „In Apple Kalender öffnen“ antippen. Beim
        manuellen Einfügen muss die URL mit https://lady-vanillaice.com
        beginnen.
      </div>
    </div>
  );
}


/** Tagesart nachträglich ändern: gilt für alle Zeitfenster des Tages. */
function DayTypeEditor({
  slotId,
  isDuo,
  duoPartner,
  hiddenPartner,
  onSaved,
}: {
  slotId: string;
  isDuo: boolean;
  duoPartner: string | null;
  hiddenPartner: string | null;
  onSaved: () => void;
}) {
  const initialMode = !isDuo ? "single" : duoPartner?.startsWith("OPTIONAL_DUO::") ? "single_or_duo" : "duo";
  const visiblePartner = duoPartner?.replace("OPTIONAL_DUO::", "") ?? "";
  const initialHidden = isDuo && !visiblePartner && Boolean(hiddenPartner);
  const initialPartner = visiblePartner || (isDuo ? hiddenPartner ?? "" : "");
  const [mode, setMode] = useState<"single" | "single_or_duo" | "duo">(initialMode);
  const [partner, setPartner] = useState(initialPartner);
  const [hidePartner, setHidePartner] = useState(initialHidden);
  const [saved, setSaved] = useState(false);
  const setDayTypeFn = useServerFn(setSlotDayType);
  const mut = useMutation({
    mutationFn: (hideOverride?: boolean) =>
      setDayTypeFn({ data: { id: slotId, mode, partner: mode === "single" ? null : partner.trim() || null, hide_partner: hideOverride ?? hidePartner } }),
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      onSaved();
    },
  });
  const dirty = mode !== initialMode || (mode !== "single" && (partner.trim() !== initialPartner || (Boolean(partner.trim()) && hidePartner !== initialHidden)));
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-vanilla/65">
      <span className="text-[0.6rem] uppercase tracking-[0.2em] text-champagne/80">Tagesart</span>
      <select
        value={mode}
        onChange={(e) => setMode(e.target.value as typeof mode)}
        className="input-luxe !w-auto !py-1 !px-2 text-xs"
      >
        <option value="single">Single</option>
        <option value="single_or_duo">Flex (Single oder Duo)</option>
        <option value="duo">Nur Duo</option>
      </select>
      {mode !== "single" && (
        <input
          value={partner}
          onChange={(e) => setPartner(e.target.value)}
          placeholder="Name der Kollegin (optional)"
          maxLength={80}
          className="input-luxe !w-40 !py-1 !px-2 text-xs"
        />
      )}
      {mode !== "single" && partner.trim() && (
        <label className="inline-flex items-center gap-1.5 cursor-pointer" title="Haken an: Name steht im öffentlichen Kalender. Haken aus: Name nur im Admin, öffentlich steht nur Duo/Flex. Beim Kalenderbild wirst du dann gefragt, ob der Name mit drauf soll.">
          <input
            type="checkbox"
            checked={!hidePartner}
            disabled={mut.isPending}
            onChange={(e) => {
              const hide = !e.target.checked;
              setHidePartner(hide);
              // Nur der Haken geändert: sofort speichern (wie beim Studio-Haken)
              if (mode === initialMode && partner.trim() === initialPartner) mut.mutate(hide);
            }}
          />
          {hidePartner ? <EyeOff size={12} /> : <Eye size={12} />}
          Name im Kalender anzeigen
        </label>
      )}
      {dirty && (
        <button
          type="button"
          disabled={mut.isPending}
          onClick={() => mut.mutate(undefined)}
          className="border border-champagne/40 px-2.5 py-1 text-[0.6rem] uppercase tracking-[0.18em] text-champagne hover:bg-champagne/10 disabled:opacity-40"
        >
          {mut.isPending ? "Speichere…" : "Für ganzen Tag speichern"}
        </button>
      )}
      {saved && <span className="text-green-300">✓ für den ganzen Tag gespeichert</span>}
      {mut.error && <span className="text-bordeaux">{(mut.error as Error).message}</span>}
    </div>
  );
}
