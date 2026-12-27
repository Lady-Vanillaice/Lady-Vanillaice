import { PrepBanner } from "@/components/admin/prep-banner";
import { CustomPartnerEditor } from "@/components/admin/custom-partner-editor";
import { PartnerConfirmCard } from "@/components/admin/partner-confirm";
import { createFileRoute, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { parseSessionType } from "@/lib/session-type";
import { SessionPlanEditor } from "@/components/admin/SessionPlanEditor";
import { berlinMinutesToMs, isFreePhase, parsePlan, phaseDisplay, planBlockingRanges, planPhaseTimes, planToOffsets, planTotalMinutes, setPlanInNote, type PlanPhase } from "@/lib/session-plan";
import { formatEuro, parseEuroInput, parseLatexSurcharge, setLatexSurchargeInNote } from "@/lib/latex-surcharge";
import { parseLiegezeitSurcharge, setLiegezeitSurchargeInNote } from "@/lib/liegezeit-surcharge";
import { parsePrepBlock, parsePrepSurcharge, setPrepSurchargeInNote } from "@/lib/preparation";
import { realLocation } from "@/lib/slot-location";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  getBookingDetail,
  updateBookingStatus,
  updateBookingNote,
  updateBookingSchedule,
  updateBookingStudio,
  updateBookingType,
  updateBookingPayment,
  deleteBooking,
  markDepositPaid,
  updateDepositPaidDate,
  sendPaymentReminder,
  sendPersonalMessage,
  sendContentdrehReply,
  previewPersonalMessage,
  retryEmail,
} from "@/lib/booking.functions";
import { ContactWayField, useContact } from "@/components/admin/customer-contact-field";
import { messageApp, messageLink, phoneWay } from "@/lib/customer-contact";
import { MessageAppButton, MessageAppPreview } from "@/components/admin/personal-message-app";
import { CustomerLanguageField, useCustomerLanguage } from "@/components/admin/customer-language-field";
import { firstName, whatsappNumber } from "@/lib/countdown-share";
import { MESSAGE_TEMPLATES, contactText, fixedAppointmentTextEn, reviewText } from "@/lib/customer-texts";
import { AppointmentBadges, AppointmentPanel, SentEmailItem, SentEmailList } from "@/components/admin/appointment-messages";
import { offerCountdown } from "@/components/admin/countdown-offer";
import { PrivateBookingLocation } from "@/components/admin/PrivateBookingLocation";
import { PageHeader } from "../../components/site/PageHeader";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  Euro,
  History,
  AlertCircle,
  Trash2,
  Circle,
  Hourglass,
  UserRound,
  ArrowRight,
} from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { DEFAULT_STUDIOS, listStudios } from "@/lib/studio.functions";
import { updateBookingOnsitePayment } from "@/lib/rest-payment.functions";
import { sessionPriceForMinutes } from "@/lib/session-pricing";

export const Route = createFileRoute("/_authenticated/admin/buchung/$id")({
  head: () => ({
    meta: [
      { title: "Buchungsdetails — Lady Vanilla Ice" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: BookingDetailPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen pt-40 text-center text-vanilla/70">
      <AlertCircle className="mx-auto mb-3 text-bordeaux" />
      {error.message}
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen pt-40 text-center text-vanilla/70">
      Buchung nicht gefunden.
    </div>
  ),
});

const PREPARATION_ITEMS = [
  "Studio gebucht",
  "Duo-Partnerin bestätigt",
  "Anzahlung geprüft",
  "Adresse verschickt",
  "Outfit und Material vorbereitet",
] as const;

function BookingDetailPage() {
  const { id } = Route.useParams();
  console.log("BOOKING ID:", id);
  const router = useRouter();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchDetail = useServerFn(getBookingDetail);
  const updateStatus = useServerFn(updateBookingStatus);
  const saveNote = useServerFn(updateBookingNote);
  const saveSchedule = useServerFn(updateBookingSchedule);
  const saveStudio = useServerFn(updateBookingStudio);
  const listStudiosFn = useServerFn(listStudios);
  const saveBookingType = useServerFn(updateBookingType);
  const savePayment = useServerFn(updateBookingPayment);
  const updateOnsitePaymentFn = useServerFn(updateBookingOnsitePayment);
  const markDepositPaidFn = useServerFn(markDepositPaid);
  const updateDepositPaidDateFn = useServerFn(updateDepositPaidDate);
  const sendPaymentReminderFn = useServerFn(sendPaymentReminder);
  const sendPersonalMessageFn = useServerFn(sendPersonalMessage);
  const previewPersonalMessageFn = useServerFn(previewPersonalMessage);
  const sendContentdrehReplyFn = useServerFn(sendContentdrehReply);
  const deleteBookingFn = useServerFn(deleteBooking);

  const deleteMut = useMutation({
    mutationFn: () => deleteBookingFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      navigate({ to: "/admin" });
    },
  });

  const detailQ = useQuery({
    queryKey: ["admin-booking-detail", id],
    queryFn: () => fetchDetail({ data: { id } }),
  });
  const studiosQ = useQuery({ queryKey: ["admin-studios"], queryFn: () => listStudiosFn() });
  const studioOptions = studiosQ.data ?? DEFAULT_STUDIOS;
  const customerLang = useCustomerLanguage({ bookingId: id }).data?.lang ?? "de";
  const { way: contactWay, email: contactEmail } = useContact({ bookingId: id });

  const [note, setNote] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [confirmationNote, setConfirmationNote] = useState("");

// Terminart
const [bookingType, setBookingType] =
  useState<"single" | "duo">("single");

const [isContentShoot, setIsContentShoot] = useState(false);
  const [duoPartner, setDuoPartner] = useState("");
const [bookingTypeSaved, setBookingTypeSaved] = useState(false);

// Termin-Überschreibung
const [overrideDate, setOverrideDate] = useState("");
  const [overrideTime, setOverrideTime] = useState(""); // hh:mm
  const [overrideDuration, setOverrideDuration] = useState<string>(""); // minutes as string
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [studioName, setStudioName] = useState("");
  const [studioAddress, setStudioAddress] = useState("");
  const [studioSaved, setStudioSaved] = useState(false);

  // Zahlung
  const [paymentTotalInput, setPaymentTotalInput] = useState<string>("");
  const [anzahlungInput, setAnzahlungInput] = useState<string>("");
  const [anzahlungMethod, setAnzahlungMethod] = useState<string>("");
  const [barInput, setBarInput] = useState<string>("");
  const [latexInput, setLatexInput] = useState<string>("");
  const [liegezeitInput, setLiegezeitInput] = useState<string>("");
  const [prepInput, setPrepInput] = useState<string>("");
  const [restPaymentMethod, setRestPaymentMethod] = useState<string>("Bar");
  const [barPaidDate, setBarPaidDate] = useState<string>("");
  const [shortSessionPrice, setShortSessionPrice] = useState<string>("");
  const [depositExemptionReason, setDepositExemptionReason] = useState<string>("");
  const [anzahlungPaidDate, setAnzahlungPaidDate] = useState<string>("");
  const [paymentSaved, setPaymentSaved] = useState(false);
  const [depositPartnerEnabled, setDepositPartnerEnabled] = useState<boolean>(false);
  const [depositPartnerName, setDepositPartnerName] = useState<string>("");
  const [depositPartnerAmount, setDepositPartnerAmount] = useState<string>("");
  const [depositPartnerPayment, setDepositPartnerPayment] = useState<string>("");
  const [includeDepositInfo, setIncludeDepositInfo] = useState<boolean>(false);

  // Content-Dreh Antwort
  const [cdrProposedDate, setCdrProposedDate] = useState("");
  const [cdrPrice, setCdrPrice] = useState("");
  const [cdrDeposit, setCdrDeposit] = useState("");
  const [cdrMessage, setCdrMessage] = useState("");

  const [activeTab, setActiveTab] = useState<"overview" | "communication" | "schedule" | "notes" | "payment" | "history">("overview");

  function preparationDone(item: string) {
    return note.split("\n").some((line) => line.trim() === `[x] ${item}`);
  }

  function togglePreparation(item: string) {
    setNote((current) => {
      const lines = current.split("\n").filter((line) => line.trim() !== `[x] ${item}`);
      if (!preparationDoneFrom(current, item)) lines.push(`[x] ${item}`);
      return lines.filter(Boolean).join("\n");
    });
  }

  function preparationDoneFrom(value: string, item: string) {
    return value.split("\n").some((line) => line.trim() === `[x] ${item}`);
  }


  useEffect(() => {
    if (detailQ.data?.booking) {
      const b = detailQ.data.booking as {
  admin_note: string | null;
  confirmation_note: string | null;
  requested_start: string | null;
  duration_minutes: number | null;
  anzahlung: number | string | null;
  anzahlung_method: string | null;
  anzahlung_paid_at: string | null;
  deposit_exemption_reason: string | null;
  bar: number | string | null;
  restzahlung_method: string | null;
  cash_received_at: string | null;
  availability_slots?: {
    location?: string | null;
    location_address?: string | null;
    is_duo?: boolean | null;
    is_content_shoot?: boolean | null;
    duo_partner?: string | null;
  } | null;
  studio_override?: string | null;
  studio_address_override?: string | null;
};
      setNote(b.admin_note ?? "");
      { const latex = parseLatexSurcharge(b.admin_note); setLatexInput(latex ? String(latex).replace(".", ",") : ""); }
      { const lz = parseLiegezeitSurcharge(b.admin_note); setLiegezeitInput(lz ? String(lz).replace(".", ",") : ""); }
      { const prep = parsePrepSurcharge(b.admin_note); setPrepInput(prep ? String(prep).replace(".", ",") : ""); }
      setConfirmationNote(b.confirmation_note ?? "");
setBookingType(
  (parseSessionType(b.admin_note)?.isDuo ?? b.availability_slots?.is_duo) ? "duo" : "single"
);

setIsContentShoot(
  b.availability_slots?.is_content_shoot ?? false
);

setDuoPartner(parseSessionType(b.admin_note) ? parseSessionType(b.admin_note)?.partner ?? "" : (b.availability_slots?.duo_partner ?? "").replace("OPTIONAL_DUO::", ""));
      if (b.requested_start) {
        const d = new Date(b.requested_start);
        const pad = (n: number) => String(n).padStart(2, "0");
        setOverrideDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
        setOverrideTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
      } else {
        setOverrideDate("");
        setOverrideTime("");
      }
      setOverrideDuration(b.duration_minutes ? String(b.duration_minutes) : "");
      setPaymentTotalInput(String((Number(b.anzahlung) + Number(b.bar)) > 0 ? Number(b.anzahlung) + Number(b.bar) : sessionPriceForMinutes(b.duration_minutes) ?? 0));
      setAnzahlungInput(b.anzahlung != null ? String(b.anzahlung) : "0");
      setAnzahlungMethod(b.anzahlung_method ?? "");
      setDepositExemptionReason(b.deposit_exemption_reason ?? "");
      setAnzahlungPaidDate(
  b.anzahlung_paid_at
    ? String(b.anzahlung_paid_at).slice(0, 10)
    : "",
);
      setBarInput(b.bar != null ? String(b.bar) : "0");
      setRestPaymentMethod(b.restzahlung_method ?? "Bar");
      setBarPaidDate(b.cash_received_at ? String(b.cash_received_at).slice(0, 10) : "");
      setStudioName(b.studio_override?.trim() || realLocation(b.availability_slots?.location) || "");
      setStudioAddress(b.studio_address_override?.trim() || b.availability_slots?.location_address || "");
    }
  }, [detailQ.data?.booking?.id]);

  const noteMut = useMutation({
    mutationFn: () => saveNote({ data: { id, admin_note: note } }),
    onSuccess: () => {
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    },
  });

  const scheduleMut = useMutation({
    mutationFn: () => {
      let iso: string | null = null;
      if (overrideDate && overrideTime) {
        const local = new Date(`${overrideDate}T${overrideTime}:00`);
        if (isNaN(local.getTime())) throw new Error("Ungültiges Datum/Uhrzeit");
        iso = local.toISOString();
      }
      const dur = overrideDuration.trim() ? Number(overrideDuration) : null;
      if (dur !== null && (!Number.isFinite(dur) || dur < 15 || dur > 24 * 60)) {
        throw new Error("Dauer muss zwischen 15 und 1440 Minuten liegen.");
      }
      return saveSchedule({ data: { id, requested_start: iso, duration_minutes: dur } });
    },
    onSuccess: (saved) => {
      if ("newlyFixed" in saved && saved.newlyFixed) offerCountdown(id);
      setScheduleSaved(true);
      setTimeout(() => setScheduleSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-terminplan"], refetchType: "all" });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      router.invalidate();
    },
  });
  const [planSaved, setPlanSaved] = useState(false);
  const planMut = useMutation({
    mutationFn: async (phases: PlanPhase[] | null) => {
      const savedNote = (detailQ.data?.booking as { admin_note?: string | null } | undefined)?.admin_note ?? "";
      const nextNote = setPlanInNote(savedNote, phases);
      if (nextNote.length > 2000) throw new Error("Die Notiz ist zu lang. Bitte kürze die Notiz etwas.");
      if (phases?.length) {
        const dateKey = overrideDate || null;
        if (!dateKey) throw new Error("Bitte zuerst oben das Datum des Termins eintragen.");
        const offsets = planToOffsets(phases);
        const startIso = new Date(berlinMinutesToMs(dateKey, offsets[0].start)).toISOString();
        const total = planTotalMinutes(phases);
        if (total < 15 || total > 1440) throw new Error("Der gesamte Ablauf muss zwischen 15 Minuten und 24 Stunden lang sein.");
        const blocking_ranges = planBlockingRanges(dateKey, phases).map((r) => ({
          start: new Date(r.s).toISOString(),
          end: new Date(r.e).toISOString(),
        }));
        await saveSchedule({ data: { id, requested_start: startIso, duration_minutes: total, blocking_ranges } });
      }
      await saveNote({ data: { id, admin_note: nextNote } });
      setNote(nextNote);
    },
    onSuccess: () => {
      setPlanSaved(true);
      setTimeout(() => setPlanSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      router.invalidate();
    },
  });

  const studioMut = useMutation({
    mutationFn: () => saveStudio({ data: { id, studio: studioName, studio_address: studioAddress.trim() || null } }),
    onSuccess: () => {
      setStudioSaved(true);
      setTimeout(() => setStudioSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-terminplan"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      router.invalidate();
    },
  });
  const bookingTypeMut = useMutation({
  mutationFn: () =>
    saveBookingType({
     data: {
  id,
  booking_type: bookingType,
  duo_partner:
    bookingType === "duo" ? duoPartner.trim() || null : null,
  is_content_shoot: isContentShoot,
},
    }),
  onSuccess: () => {
    setBookingTypeSaved(true);
    setTimeout(() => setBookingTypeSaved(false), 2500);
    qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
    qc.invalidateQueries({ queryKey: ["admin-bookings"] });
    qc.invalidateQueries({ queryKey: ["admin-slots"] });
    router.invalidate();
  },
});

  function changePrepAmount(value: string) {
    const delta = parseEuroInput(value) - parseEuroInput(prepInput);
    setPrepInput(value);
    if (delta !== 0) {
      const bar = Number((barInput || "0").replace(",", ".")) || 0;
      const nextBar = Math.max(0, Math.round((bar + delta) * 100) / 100);
      setBarInput(String(nextBar));
      setPaymentTotalInput(String((Number(anzahlungInput.replace(",", ".")) || 0) + nextBar));
      setShortSessionPrice("");
    }
  }

  function changeLiegezeitAmount(value: string) {
    const delta = parseEuroInput(value) - parseEuroInput(liegezeitInput);
    setLiegezeitInput(value);
    if (delta !== 0) {
      const bar = Number((barInput || "0").replace(",", ".")) || 0;
      const nextBar = Math.max(0, Math.round((bar + delta) * 100) / 100);
      setBarInput(String(nextBar));
      setPaymentTotalInput(String((Number(anzahlungInput.replace(",", ".")) || 0) + nextBar));
      setShortSessionPrice("");
    }
  }

  const paymentMut = useMutation({
    mutationFn: async () => {
      const a = Number((anzahlungInput || "0").replace(",", ".")) || 0;
      const b = Number((barInput || "0").replace(",", ".")) || 0;
      const saved = await savePayment({ data: { id, anzahlung: depositExemptionReason ? 0 : a, bar: b, anzahlung_method: depositExemptionReason ? null : anzahlungMethod.trim() || null, deposit_exemption_reason: depositExemptionReason || null } });
      await updateOnsitePaymentFn({ data: { id, amount: b, method: b > 0 ? restPaymentMethod.trim() || null : null, paid_at: b > 0 ? barPaidDate || null : null } });
      const latexAmount = parseEuroInput(latexInput);
      const savedNote = (detailQ.data?.booking as { admin_note?: string | null } | undefined)?.admin_note ?? "";
      const prepAmount = parseEuroInput(prepInput);
      const liegezeitAmount = parseEuroInput(liegezeitInput);
      if ((parseLatexSurcharge(savedNote) ?? 0) !== latexAmount || (parsePrepSurcharge(savedNote) ?? 0) !== prepAmount || (parseLiegezeitSurcharge(savedNote) ?? 0) !== liegezeitAmount) {
        const nextNote = setLiegezeitSurchargeInNote(setPrepSurchargeInNote(setLatexSurchargeInNote(savedNote, latexAmount), prepAmount), liegezeitAmount);
        await saveNote({ data: { id, admin_note: nextNote } });
        setNote(nextNote);
      }
      return saved;
    },
    onSuccess: (saved) => {
      if (saved.newlyFixed) offerCountdown(id);
      setPaymentSaved(true);
      setTimeout(() => setPaymentSaved(false), 2500);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
    },
  });

  const depositPaidMut = useMutation({
    mutationFn: () =>
    markDepositPaidFn({
      data: {
        id,
        anzahlung_paid_at: anzahlungPaidDate,
      },
    }),
    onSuccess: () => {
      offerCountdown(id);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      router.invalidate();
    },
  });
const depositDateMut = useMutation({
  mutationFn: () =>
    updateDepositPaidDateFn({
      data: {
        id,
        anzahlung_paid_at: anzahlungPaidDate,
      },
    }),
  onSuccess: (saved) => {
    if (saved.newlyFixed) offerCountdown(id);
    qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
    qc.invalidateQueries({ queryKey: ["cashbook"] });
    router.invalidate();
  },
});
  const reminderMut = useMutation({
    mutationFn: () => sendPaymentReminderFn({ data: { id } }),
    onSuccess: () => {
      alert("Zahlungserinnerung wurde versendet.");
    },
    onError: (err) => {
      alert(`Fehler: ${(err as Error).message}`);
    },
  });

  const personalMsgMut = useMutation({
    mutationFn: (v: {
      message: string;
      via: "email" | "app";
      includeDepositInfo: boolean;
      depositOverride?: number | null;
      barOverride?: number | null;
      depositPartnerName?: string | null;
      depositPartnerEmail?: string | null;
      depositPartnerAmount?: number | null;
      depositPartnerPayment?: string | null;
    }) => sendPersonalMessageFn({ data: { id, ...v } }),
    onSuccess: (_res, v) => {
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      if (v.via === "email") alert("Persönliche Nachricht wurde an den Gast versendet.");
    },
    onError: (err) => {
      alert(`Fehler: ${(err as Error).message}`);
    },
  });
  /** via "app": nur Text und Beträge speichern, geschickt wird in WhatsApp oder SMS. */
  const submitPersonalMessage = (msg: string, via: "email" | "app") => {
    const parsedDeposit = Number((anzahlungInput || "").replace(",", "."));
    const parsedBar = Number((barInput || "").replace(",", "."));
    personalMsgMut.mutate({
      message: msg,
      via,
      includeDepositInfo,
      depositOverride: Number.isFinite(parsedDeposit) && parsedDeposit >= 0 ? parsedDeposit : null,
      barOverride: Number.isFinite(parsedBar) && parsedBar >= 0 ? parsedBar : null,
      depositPartnerName: depositPartnerEnabled ? depositPartnerName.trim() || null : null,
      depositPartnerEmail: null,
      depositPartnerAmount: depositPartnerEnabled && depositPartnerAmount.trim()
        ? Number(depositPartnerAmount.replace(",", "."))
        : null,
      depositPartnerPayment: depositPartnerEnabled ? depositPartnerPayment.trim() || null : null,
    });
  };
  const retryEmailFn = useServerFn(retryEmail);
  const retryEmailMut = useMutation({
    mutationFn: (logId: string) => retryEmailFn({ data: { logId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      alert("Die E-Mail wurde erfolgreich versendet.");
    },
    onError: (err) => alert(`E-Mail konnte nicht versendet werden: ${(err as Error).message}`),
  });

  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [appTexts, setAppTexts] = useState({ whatsapp: "", sms: "", error: "" });
  const [previewOpen, setPreviewOpen] = useState<boolean>(true);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  useEffect(() => {
    // Der WhatsApp-/SMS-Knopf braucht immer den aktuellen Text, auch bei ausgeblendeter Vorschau.
    setAppTexts({ whatsapp: "", sms: "", error: "" });
    if (!previewOpen && contactWay === "email") return;
    let outdated = false;
    const msg = confirmationNote.trim();
    if (!msg) {
      setPreviewHtml("");
      return;
    }
    const parsedDeposit = Number((anzahlungInput || "").replace(",", "."));
    const parsedBar = Number((barInput || "").replace(",", "."));
    const depositOverride = Number.isFinite(parsedDeposit) && parsedDeposit >= 0 ? parsedDeposit : null;
    const barOverride = Number.isFinite(parsedBar) && parsedBar >= 0 ? parsedBar : null;

    const t = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await previewPersonalMessageFn({
          data: {
            id,
            message: msg,
            includeDepositInfo,
            depositOverride,
            barOverride,
            depositPartnerName: depositPartnerEnabled ? depositPartnerName.trim() || null : null,
            depositPartnerEmail: null,
            depositPartnerAmount: depositPartnerEnabled && depositPartnerAmount.trim()
              ? Number(depositPartnerAmount.replace(",", "."))
              : null,
            depositPartnerPayment: depositPartnerEnabled ? depositPartnerPayment.trim() || null : null,
          },
        });
        if (outdated) return;
        setPreviewHtml(res.html);
        setAppTexts({ whatsapp: res.whatsappText, sms: res.smsText, error: "" });
      } catch (err) {
        if (outdated) return;
        setAppTexts({ whatsapp: "", sms: "", error: (err as Error).message });
        setPreviewHtml(
          `<pre style="font-family:sans-serif;color:#b00;padding:16px">Vorschau-Fehler: ${(err as Error).message}</pre>`,
        );
      } finally {
        setPreviewLoading(false);
      }
    }, 400);
    return () => { outdated = true; clearTimeout(t); };
  }, [confirmationNote, contactWay, previewOpen, id, previewPersonalMessageFn, anzahlungInput, barInput, depositPartnerEnabled, depositPartnerName, depositPartnerAmount, depositPartnerPayment, includeDepositInfo]);

  const appText = contactWay === "email" ? "" : appTexts[contactWay];

  const contentdrehReplyMut = useMutation({
    mutationFn: (v: { proposedDate: string; price: string; depositAmount?: string; message?: string }) =>
      sendContentdrehReplyFn({ data: { id, ...v } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      alert("Content-Dreh-Antwort wurde an den Gast versendet.");
    },
    onError: (err) => {
      alert(`Fehler: ${(err as Error).message}`);
    },
  });




  const statusMut = useMutation({
    mutationFn: (v: {
      status: "confirmed" | "declined" | "cancelled" | "pending" | "waiting_deposit" | "open";
      decline_reason?: "services_not_offered" | "slot_taken" | "not_yet_offered" | "no_response";
      anzahlung?: number;
      bar?: number;
      confirmation_note?: string;
      deposit_partner_name?: string | null;
      deposit_partner_email?: string | null;
      deposit_partner_amount?: number | null;
      deposit_partner_payment?: string | null;
    }) => updateStatus({ data: {
      id,
      status: v.status,
      ...(v.status === "open" ? { admin_note: note, confirmation_note: confirmationNote } : {}),
      decline_reason: v.decline_reason,
      anzahlung: v.anzahlung,
      bar: v.bar,
      confirmation_note: v.confirmation_note,
      deposit_partner_name: v.deposit_partner_name,
      deposit_partner_email: v.deposit_partner_email,
      deposit_partner_amount: v.deposit_partner_amount,
      deposit_partner_payment: v.deposit_partner_payment,
    } }),
    onSuccess: (_saved, v) => {
      if (v.status === "confirmed") offerCountdown(id);
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", id] });
      qc.invalidateQueries({ queryKey: ["admin-bookings"] });
      qc.invalidateQueries({ queryKey: ["admin-slots"] });
      qc.invalidateQueries({ queryKey: ["cashbook"] });
      qc.invalidateQueries({ queryKey: ["admin-terminplan"], refetchType: "all" });
      qc.invalidateQueries({ queryKey: ["public-slots"], refetchType: "all" });
      router.invalidate();
    },
  });

  function confirmBookingWithAmounts() {
    const anzahlung = Number((anzahlungInput || "0").replace(",", ".")) || 0;
    const bar = Number((barInput || "0").replace(",", ".")) || 0;
    const note = confirmationNote.trim();
    statusMut.mutate({
      status: "confirmed",
      anzahlung,
      bar,
      confirmation_note: note ? note : undefined,
      deposit_partner_name: depositPartnerEnabled ? depositPartnerName.trim() || null : null,
      deposit_partner_email: null,
      deposit_partner_amount: depositPartnerEnabled && depositPartnerAmount.trim()
        ? Number(depositPartnerAmount.replace(",", "."))
        : null,
      deposit_partner_payment: depositPartnerEnabled ? depositPartnerPayment.trim() || null : null,
    });
  }

  function reserveBookingWithAmounts() {
    const anzahlung = Number((anzahlungInput || "0").replace(",", ".")) || 0;
    const bar = Number((barInput || "0").replace(",", ".")) || 0;
    const note = confirmationNote.trim();
    statusMut.mutate({
      status: "waiting_deposit",
      anzahlung,
      bar,
      confirmation_note: note ? note : undefined,
      deposit_partner_name: depositPartnerEnabled ? depositPartnerName.trim() || null : null,
      deposit_partner_email: null,
      deposit_partner_amount: depositPartnerEnabled && depositPartnerAmount.trim()
        ? Number(depositPartnerAmount.replace(",", "."))
        : null,
      deposit_partner_payment: depositPartnerEnabled ? depositPartnerPayment.trim() || null : null,
    });
  }





  if (detailQ.isLoading) {
    return (
      <div className="min-h-screen pt-40 text-center text-vanilla/60">
        Wird geladen…
      </div>
    );
  }
  if (!detailQ.data) return null;

  const { booking, arrival, emails, photoUrl, photoPath, customerSpecialRules } = detailQ.data;
  const customerProfile = (detailQ.data as { customerProfile?: { email: string; name: string | null; vorlieben: string | null; tabus: string | null; gesundheit: string | null; safeword: string | null; wuensche: string | null; adminNote: string | null; matchedBy: string } | null }).customerProfile ?? null;
 const slot = booking.availability_slots as
  | {
      starts_at: string;
      ends_at: string;
      location: string;
      is_duo?: boolean;
      is_content_shoot?: boolean;
      duo_partner?: string | null;
    }
  | null;
  const isDuoBooking = bookingType === "duo";

  // Preisvorschlag nach der aktuellen öffentlichen Preistabelle; gespeicherte Beträge bleiben unverändert.
  const minutes = booking.duration_minutes ?? null;
  const total = sessionPriceForMinutes(minutes);
  const deposit = total ? Math.round(total * 0.5) : null;
  const rest = total && deposit ? total - deposit : null;

  function changeDepositAmount(value: string) {
    setAnzahlungInput(value);
    setShortSessionPrice("");
    const amount = Number(value.replace(",", "."));
    const price = Number(paymentTotalInput);
    if (Number.isFinite(amount) && Number.isFinite(price)) setBarInput(String(Math.round(Math.max(0, price - amount) * 100) / 100));
  }

  const TABS = [
    { id: "overview" as const, label: "Übersicht" },
    { id: "schedule" as const, label: "Termin" },
    { id: "payment" as const, label: "Zahlung" },
    { id: "notes" as const, label: "Notizen" },
    { id: "communication" as const, label: "Nachrichten" },
    { id: "history" as const, label: "Verlauf" },
  ];

  function createFixedAppointmentMessage() {
    const dateValue = overrideDate || (booking.requested_start ? String(booking.requested_start).slice(0, 10) : "");
    const timeValue = overrideTime || (booking.requested_start
      ? format(new Date(booking.requested_start), "HH:mm")
      : slot?.starts_at
        ? format(new Date(slot.starts_at), "HH:mm")
        : "");
    const durationValue = Number(overrideDuration || booking.duration_minutes || 0);
    const depositValue = Number((anzahlungInput || "0").replace(",", ".")) || 0;
    const cashValue = Number((barInput || "0").replace(",", ".")) || 0;
    const displayDate = dateValue
      ? format(new Date(`${dateValue}T12:00:00`), "EEEE, dd.MM.yyyy", { locale: de })
      : "noch nicht eingetragen";
    const durationText = durationValue > 0
      ? `${durationValue} Minuten${durationValue % 60 === 0 ? ` (${durationValue / 60} Std.)` : ""}`
      : "noch nicht eingetragen";
    const resolvedStudio = studioName.trim() || realLocation(slot?.location)?.trim() || "noch nicht eingetragen";
    const resolvedAddress = studioAddress.trim();
    // Anfahrt kommt vom Server (nur bei festem Termin); bei geändertem Ort nicht mehr passend.
    const directions = /royal\s*empire/i.test(resolvedStudio) ? arrival : null;
    if (customerLang === "en") {
      setConfirmationNote(fixedAppointmentTextEn({
        name: booking.guest_name, date: dateValue, time: timeValue, minutes: durationValue,
        studio: studioName.trim() || realLocation(slot?.location)?.trim() || "", address: resolvedAddress,
        duoPartner: isDuoBooking ? duoPartner.trim() : null,
        deposit: depositValue, depositMethod: anzahlungMethod, depositPaidDate: anzahlungPaidDate, noDeposit: Boolean(depositExemptionReason),
        rest: cashValue, restPaidDate: barPaidDate, directions: directions?.en.join(" ") ?? null,
      }));
      return;
    }
    const isStudio60 = /studio\s*60/i.test(resolvedStudio);
    const lines = [
      `Hallo ${firstName(booking.guest_name)},`,
      "",
      "dein Termin ist hiermit verbindlich fixiert.",
      "",
      `Termin: ${displayDate}${timeValue ? ` um ${timeValue} Uhr` : ""}`,
      `Dauer: ${durationText}`,
      `Ort: ${resolvedStudio}`,
      resolvedAddress ? `Adresse: ${resolvedAddress}` : null,
      `Session: ${isDuoBooking ? `Duo Session${duoPartner.trim() ? ` mit ${duoPartner.trim()}` : ""}` : "Single Session"}`,
      "",
      depositExemptionReason
        ? "Anzahlung: nicht erforderlich"
        : `Anzahlung bereits geleistet: ${depositValue.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €${anzahlungMethod.trim() ? ` per ${anzahlungMethod.trim()}` : ""}`,
      !depositExemptionReason && anzahlungPaidDate
        ? `Anzahlung erhalten am: ${format(new Date(`${anzahlungPaidDate}T12:00:00`), "dd.MM.yyyy", { locale: de })}`
        : null,
      `Restbetrag: ${cashValue.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € – bitte bar vor Ort bezahlen.`,
      barPaidDate ? `Vor Ort erhalten am: ${format(new Date(`${barPaidDate}T12:00:00`), "dd.MM.yyyy", { locale: de })}` : null,
      "",
      "Adresse & Anfahrt",
      "Hier erhältst du alle wichtigen Informationen zu Adresse und Anfahrt. Bitte plane ausreichend Zeit für deinen Weg ein und klingele pünktlich zur vereinbarten Uhrzeit.",
      isStudio60
        ? "Beim Studio 60 kannst du direkt vor Ort parken. Gehe bitte nicht die Treppen am Eingang hinauf, sondern einmal um das Haus herum. Nimm dort die Treppe nach oben und klingele bei „Studio 60“. Gehe anschließend bis ganz nach oben ins oberste Stockwerk und klingele dort noch einmal. Ich erwarte dich dort."
        : directions?.de.join(" ") ?? null,
      "",
      "Ablauf vor Ort",
      "Nach deiner Ankunft führen wir zuerst ein Vorgespräch. Danach kannst du duschen. Anschließend begleite ich dich zum Zimmer und die eigentliche Session beginnt. Zum Abschluss nehmen wir uns Zeit für ein Nachgespräch.",
      "",
      "Ich freue mich auf unseren Termin.",
      "",
      "Liebe Grüße\nLady Vanilla Ice",
    ];
    setConfirmationNote(lines.filter((line): line is string => line !== null).join("\n"));
  }

  return (

    <>
      <section className="pt-28 pb-16">
        <div className="container-luxe max-w-3xl">
          <Link
            to="/admin/terminplan"
            className="inline-flex items-center gap-2 text-[0.65rem] text-vanilla/55 hover:text-champagne uppercase tracking-[0.2em] mb-4"
          >
            <ArrowLeft size={12} /> Terminplan
          </Link>

          {/* KOPF – alles Wichtige auf einen Blick */}
          {(() => {
            const startIso = booking.requested_start ?? slot?.starts_at ?? null;
            const endIso = startIso && booking.duration_minutes
              ? new Date(new Date(startIso).getTime() + booking.duration_minutes * 60_000).toISOString()
              : slot?.ends_at ?? null;
            const place = studioName.trim() || realLocation(slot?.location) || null;
            const depositAmount = Number(booking.anzahlung ?? 0);
            const restAmount = Number(booking.bar ?? 0);
            const phoneDigits = (booking.guest_phone ?? "").replace(/\D/g, "");
            const hasEmail = booking.guest_email && !String(booking.guest_email).endsWith("@intern.local");
            return (
              <div className="bg-card border border-champagne/25 p-4 sm:p-5 mb-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h1 className="font-display text-2xl sm:text-3xl text-vanilla leading-tight">{booking.guest_name}</h1>
                  <StatusBadge status={booking.status} />
                </div>
                <PartnerConfirmCard booking={booking} />
                <PrepBanner message={booking.message} adminNote={booking.admin_note} start={startIso} warnPayment={!["declined", "cancelled"].includes(booking.status)} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-vanilla/80">
                  {startIso ? (
                    <div className="flex items-center gap-2">
                      <Calendar size={13} className="text-champagne shrink-0" />
                      {format(new Date(startIso), "EEE dd.MM.yyyy", { locale: de })} · {format(new Date(startIso), "HH:mm")}
                      {endIso ? `–${format(new Date(endIso), "HH:mm")}` : ""} Uhr
                    </div>
                  ) : (
                    <div className="text-vanilla/50">Noch kein Termin festgelegt</div>
                  )}
                  {place && (
                    <div className="flex items-center gap-2"><MapPin size={13} className="text-champagne shrink-0" /> {place}</div>
                  )}
                  <div className="flex items-center gap-2 text-champagne/90 text-xs uppercase tracking-[0.14em]">
                    {isDuoBooking ? `Duo${duoPartner.trim() ? ` mit ${duoPartner.trim()}` : ""}` : "Single"}
                    {booking.duration_minutes ? ` · ${booking.duration_minutes >= 60 && booking.duration_minutes % 30 === 0 ? `${(booking.duration_minutes / 60).toLocaleString("de-DE")} Std.` : `${booking.duration_minutes} Min.`}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-[0.65rem] uppercase tracking-[0.14em]">
                  {depositExemptionReason ? (
                    <span className="px-2 py-1 bg-vanilla/10 text-vanilla/70">Keine Anzahlung</span>
                  ) : depositAmount > 0 ? (
                    <span className={`px-2 py-1 ${booking.anzahlung_paid ? "bg-green-700/30 text-green-200" : "bg-amber-700/30 text-amber-200"}`}>
                      Anzahlung {depositAmount.toLocaleString("de-DE")} € {booking.anzahlung_paid ? "✓" : "offen"}
                    </span>
                  ) : null}
                  {restAmount > 0 && (
                    <span className={`px-2 py-1 ${booking.cash_received_at ? "bg-green-700/30 text-green-200" : "bg-champagne/10 text-champagne"}`}>
                      Rest {restAmount.toLocaleString("de-DE")} € {booking.cash_received_at ? `✓ bezahlt ${format(new Date(booking.cash_received_at), "dd.MM.", { locale: de })}` : "offen"}
                    </span>
                  )}
                  <AppointmentBadges bookingId={id} onOpen={() => setActiveTab("communication")} />
                </div>
                {(() => {
                  const plan = startIso ? parsePlan(booking.admin_note) : null;
                  if (!plan || !startIso) return null;
                  const now = Date.now();
                  return (
                    <div className="border-l-2 border-champagne/50 pl-3 space-y-0.5 text-sm">
                      {planPhaseTimes(startIso, plan).map((p, i) => (
                        <div key={i} className={`${p.e <= now ? "line-through opacity-45 " : ""}${isFreePhase(p) ? "text-purple-200" : p.kind === "session" ? "text-vanilla/90" : "text-champagne"}`}>
                          <span className="tabular-nums">{p.from}–{p.to}</span> · {phaseDisplay(p)}
                        </div>
                      ))}
                    </div>
                  );
                })()}
                {customerProfile && (customerProfile.safeword || customerProfile.tabus || customerProfile.gesundheit || customerProfile.vorlieben || customerProfile.wuensche || customerProfile.adminNote) && (
                  <details className="border border-bordeaux/40 bg-bordeaux/5">
                    <summary className="cursor-pointer px-3 py-2 text-[0.62rem] uppercase tracking-[0.16em] text-champagne">
                      Kunden-Info
                    </summary>
                    <div className="space-y-2 px-3 pb-3 text-sm">
                      {customerProfile.matchedBy === "name" && (
                        <p className="text-[0.65rem] text-vanilla/45">Über den Namen gefunden{customerProfile.name ? ` („${customerProfile.name}“)` : ""}.</p>
                      )}
                      {([
                        ["Safeword", customerProfile.safeword, true],
                        ["Tabus", customerProfile.tabus, true],
                        ["Gesundheit", customerProfile.gesundheit, false],
                        ["Vorlieben", customerProfile.vorlieben, false],
                        ["Spezielle Wünsche", customerProfile.wuensche, false],
                        ["Notiz", customerProfile.adminNote, false],
                      ] as Array<[string, string | null, boolean]>).filter(([, v]) => v?.trim()).map(([label, value, important]) => (
                        <div key={label}>
                          <div className={`text-[0.58rem] uppercase tracking-[0.16em] ${important ? "text-bordeaux" : "text-vanilla/50"}`}>{label}</div>
                          <div className="whitespace-pre-wrap text-vanilla/85">{value}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                <Link
                  to="/admin/kunden"
                  search={{ buchung: id }}
                  className="flex items-center justify-between gap-2 border border-champagne/40 px-3 py-2.5 text-[0.62rem] uppercase tracking-[0.16em] text-champagne hover:bg-champagne/10"
                >
                  <span className="inline-flex items-center gap-2"><UserRound size={13} /> Kundenprofil (CRM) öffnen</span>
                  <ArrowRight size={13} />
                </Link>
                {(phoneDigits || hasEmail) && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {phoneDigits ? (
                      <a {...messageLink(phoneWay(contactWay), { number: whatsappNumber(booking.guest_phone) || phoneDigits })} className="inline-flex items-center justify-center gap-1.5 border border-green-500/50 py-2 text-[0.62rem] uppercase tracking-[0.14em] text-green-300 hover:bg-green-500/10">
                        <MessageSquare size={13} /> {messageApp(phoneWay(contactWay))}
                      </a>
                    ) : <span />}
                    {phoneDigits ? (
                      <a href={`tel:${booking.guest_phone}`} className="inline-flex items-center justify-center gap-1.5 border border-champagne/40 py-2 text-[0.62rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10">
                        <Phone size={13} /> Anrufen
                      </a>
                    ) : <span />}
                    {hasEmail ? (
                      <button type="button" onClick={() => setActiveTab("communication")} className="inline-flex items-center justify-center gap-1.5 border border-champagne/40 py-2 text-[0.62rem] uppercase tracking-[0.14em] text-champagne hover:bg-champagne/10">
                        <Mail size={13} /> E-Mail
                      </button>
                    ) : <span />}
                  </div>
                )}
              </div>
            );
          })()}

          {customerSpecialRules?.trim() && (
            <aside className="mb-6 border border-champagne/40 bg-champagne/10 p-4 sm:p-5" role="note">
              <div className="eyebrow text-champagne mb-2">Dauerhafte Sonderregelungen aus dem CRM</div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-vanilla">{customerSpecialRules}</p>
            </aside>
          )}

          {/* TABS NAV */}
          <div className="sticky top-0 z-30 -mx-4 px-4 bg-background/95 backdrop-blur grid grid-cols-3 sm:grid-cols-6 border-b border-champagne/15 mb-5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setActiveTab(t.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className={`px-1 py-3 text-[0.58rem] sm:text-[0.65rem] uppercase tracking-[0.12em] sm:tracking-[0.2em] text-center whitespace-nowrap transition border-b-2 -mb-px ${
                  activeTab === t.id
                    ? "border-champagne text-champagne"
                    : "border-transparent text-vanilla/50 hover:text-vanilla"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "overview" && (<>
          {/* STATUS + ACTIONS */}

          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="eyebrow">Status ändern</div>
              <div className="text-[0.6rem] text-vanilla/45 text-right">
                <div>
                  Anfrage:{" "}
                  {format(new Date(booking.created_at), "dd.MM.yyyy HH:mm", {
                    locale: de,
                  })}
                </div>
                <div>
                  Aktualisiert:{" "}
                  {format(new Date(booking.updated_at), "dd.MM.yyyy HH:mm", {
                    locale: de,
                  })}
                </div>
              </div>
            </div>
            {booking.status === "waiting_deposit" && !booking.slot_id && (
              <div className="mb-4 border border-champagne/40 bg-champagne/[0.06] p-3 text-xs leading-relaxed text-vanilla/80">
                <Hourglass size={12} className="inline mr-1 text-champagne" />
                <strong className="text-champagne">Anzahlung offen</strong> — dieser Termin ist noch <strong>nicht im Kalender blockiert</strong>. Trage unten „Anzahlung erhalten am“ ein und tippe dann auf „Anzahlung eingegangen“.
              </div>
            )}
            {booking.status === "waiting_deposit" && Boolean(booking.slot_id) && (() => {
              const untilMs = new Date(booking.updated_at).getTime() + 24 * 60 * 60_000;
              const diff = untilMs - Date.now();
              const expired = diff <= 0;
              const h = Math.max(0, Math.floor(diff / 3_600_000));
              const m = Math.max(0, Math.floor((diff % 3_600_000) / 60_000));
              const untilLabel = format(new Date(untilMs), "dd.MM.yyyy HH:mm 'Uhr'", { locale: de });
              return (
                <div className={`mb-4 border p-3 text-xs leading-relaxed ${expired ? "border-bordeaux/50 bg-bordeaux/10 text-vanilla/80" : "border-vanilla/30 bg-vanilla/5 text-vanilla/80"}`}>
                  <Hourglass size={12} className="inline mr-1 text-vanilla/70" />
                  {expired ? (
                    <>Reservierung <strong>abgelaufen</strong> (seit {untilLabel}). Der Zeitslot sollte manuell freigegeben werden, falls keine Anzahlung eingegangen ist.</>
                  ) : (
                    <>Reserviert bis <strong>{untilLabel}</strong> — noch <span className="tabular-nums">{h} Std {m.toString().padStart(2, "0")} Min</span>. Ohne Anzahlung wird der Zeitslot danach wieder freigegeben.</>
                  )}
                </div>
              );
            })()}
            {/* Primary — Reservieren / Bestätigen */}
            <div className="mb-3">
              <div className="text-[0.55rem] uppercase tracking-[0.25em] text-vanilla/35 mb-2">
                Antwort an den Gast
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={booking.status === "waiting_deposit" || statusMut.isPending}
                  onClick={() => reserveBookingWithAmounts()}
                  className="text-[0.6rem] uppercase tracking-[0.14em] whitespace-nowrap px-2 py-2.5 border border-vanilla/40 text-vanilla/85 hover:bg-vanilla/10 disabled:opacity-30 inline-flex items-center justify-center gap-1"
                  title="Termin für 24 h reservieren — Gast bekommt Reservierungsmail mit 24-h-Hinweis."
                >
                  <Hourglass size={12} /> Reservieren 24 h
                </button>
                <button
                  disabled={booking.status === "confirmed" || statusMut.isPending}
                  onClick={() => confirmBookingWithAmounts()}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-champagne/50 bg-champagne/5 text-champagne hover:bg-champagne/15 disabled:opacity-30 inline-flex items-center justify-center gap-1"
                >
                  <CheckCircle2 size={12} /> Bestätigen
                </button>
              </div>
            </div>

            <details className="group border-t border-champagne/10 pt-3">
              <summary className="cursor-pointer list-none text-[0.62rem] uppercase tracking-[0.18em] text-vanilla/55 hover:text-champagne flex items-center justify-between">
                Weitere Aktionen: Absagen, Neuer Termin, Löschen <span className="group-open:rotate-180 transition">▾</span>
              </summary>
              <div className="pt-3">
            {/* Negative — Ablehnen / Stornieren */}
            <div className="mb-3">
              <div className="text-[0.55rem] uppercase tracking-[0.25em] text-vanilla/35 mb-2">
                Absagen
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DeclineButtonDetail
                  disabled={booking.status === "declined" || statusMut.isPending}
                  onPick={(reason) => statusMut.mutate({ status: "declined", decline_reason: reason })}
                />
                <button
                  disabled={booking.status === "cancelled" || statusMut.isPending}
                  onClick={() => statusMut.mutate({ status: "cancelled" })}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-vanilla/25 text-vanilla/70 hover:bg-vanilla/5 disabled:opacity-30"
                >
                  Stornieren
                </button>
              </div>
            </div>

            <p className="text-xs text-vanilla/55 mb-3">„Neuer Termin“ gibt den bisherigen Termin frei und entfernt die Buchung aus dem Terminplan. Die Anfrage und eine bezahlte Anzahlung bleiben erhalten. Sobald du den Ersatztermin speicherst, ist er mit bezahlter Anzahlung wieder fix.</p>
            {/* Interne Status */}
            <div className="mb-3">
              <div className="text-[0.55rem] uppercase tracking-[0.25em] text-vanilla/35 mb-2">
                Interner Status <span className="text-vanilla/30 normal-case tracking-normal">(keine Mail an Gast)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={booking.status === "waiting_deposit" || statusMut.isPending}
                  onClick={() => statusMut.mutate({ status: "waiting_deposit" })}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-amber-500/40 text-amber-200 hover:bg-amber-500/10 disabled:opacity-30 inline-flex items-center justify-center gap-1"
                >
                  <Clock size={12} /> Wartend
                </button>
                <button
                  disabled={booking.status === "open" || statusMut.isPending}
                  onClick={() => {
                    statusMut.mutate({ status: "open" });
                    setActiveTab("schedule");
                    window.setTimeout(() => {
                      document.getElementById("admin-schedule-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 80);
                  }}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-sky-500/40 text-sky-200 hover:bg-sky-500/10 disabled:opacity-30 inline-flex items-center justify-center gap-1"
                >
                  <Circle size={12} /> Neuer Termin
                </button>
                <button
                  disabled={booking.status === "pending" || statusMut.isPending}
                  onClick={() => statusMut.mutate({ status: "pending" })}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-vanilla/20 text-vanilla/55 hover:bg-vanilla/5 disabled:opacity-30"
                >
                  Zurücksetzen
                </button>
              </div>
            </div>

            {/* Danger — Endgültig löschen mit Inline-Bestätigung */}
            <div className="pt-3 border-t border-bordeaux/20">
              <div className="text-[0.55rem] uppercase tracking-[0.25em] text-bordeaux/70 mb-2">
                Gefahrenzone
              </div>
              <DeleteInline
                guestName={booking.guest_name}
                pending={deleteMut.isPending}
                error={deleteMut.error instanceof Error ? deleteMut.error.message : null}
                onConfirm={() => deleteMut.mutate()}
              />
            </div>
              </div>
            </details>

          </div>

          </>)}
          {activeTab === "schedule" && (<>
          {/* KONTAKT + TERMIN */}
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="bg-card border border-champagne/15 p-6">
              <div className="eyebrow mb-3">Gast</div>
              <div className="text-vanilla font-medium mb-1">
                {booking.guest_name}
              </div>
              <a
                href={`mailto:${booking.guest_email}`}
                className="text-sm text-champagne hover:underline inline-flex items-center gap-2"
              >
                <Mail size={12} /> {booking.guest_email}
              </a>
              {booking.guest_phone && (
                <div className="flex flex-col items-start gap-1 mt-1">
                  <a
                    href={`tel:${booking.guest_phone}`}
                    className="text-sm text-champagne hover:underline inline-flex items-center gap-2"
                  >
                    <Phone size={12} /> {booking.guest_phone}
                  </a>
                  <a
                    {...messageLink(contactWay, { number: whatsappNumber(booking.guest_phone), email: contactEmail }, contactText(booking.guest_name, customerLang))}
                    className="text-sm text-green-300 hover:underline inline-flex items-center gap-2"
                  >
                    <MessageSquare size={12} /> {messageApp(contactWay)} öffnen
                  </a>
                  {booking.status === "confirmed" && booking.requested_start && (
                    <a
                      {...messageLink(contactWay, { number: whatsappNumber(booking.guest_phone), email: contactEmail }, reviewText(customerLang))}
                      className="mt-2 inline-flex items-center gap-2 border border-green-500/50 px-3 py-2 text-sm text-green-300 hover:bg-green-500/10"
                    >
                      <MessageSquare size={14} /> Erfahrungsbericht per {messageApp(contactWay)} anfragen
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="bg-card border border-champagne/15 p-6">
              <div className="eyebrow mb-3">Termin</div>
              {slot ? (
                <div className="space-y-1 text-sm text-vanilla/80">
                  <div className="flex items-center gap-2">
                    <Calendar size={12} className="text-champagne" />
                    {format(new Date(slot.starts_at), "EEEE, dd.MM.yyyy", {
                      locale: de,
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={12} className="text-champagne" />
                    {booking.requested_start
                      ? `${format(new Date(booking.requested_start), "HH:mm", { locale: de })}${
                          booking.duration_minutes
                            ? ` – ${format(
                                new Date(
                                  new Date(booking.requested_start).getTime() +
                                    booking.duration_minutes * 60_000,
                                ),
                                "HH:mm",
                                { locale: de },
                              )}`
                            : ""
                        }`
                      : `${format(new Date(slot.starts_at), "HH:mm", { locale: de })} – ${format(new Date(slot.ends_at), "HH:mm", { locale: de })}`}
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin size={12} className="text-champagne" />
                    {realLocation(slot.location)}
                  </div>
                  {booking.duration && (
                    <div className="text-vanilla/55 text-xs mt-2">
                      Dauer-Wunsch: {booking.duration}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-vanilla/55 text-sm">
                  Kein Termin verknüpft (individuelle Anfrage &gt; 3 Std.).
                </div>
              )}

            </div>
          </div>

          <PrivateBookingLocation key={id} bookingId={id} studioPending={studioMut.isPending}>
              <div className="mt-5 border-t border-champagne/15 pt-4 space-y-3">
                <label className="block text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/55">
                  Studio für diese Buchung
                </label>
                <select
                  value={studioName}
                  onChange={(event) => {
                    const option = studioOptions.find((item) => item.name === event.target.value);
                    setStudioName(event.target.value);
                    if (option) setStudioAddress(option.address);
                  }}
                  className="luxe-input"
                >
                  <option value="">Studio auswählen</option>
                  {studioName && !studioOptions.some((item) => item.name === studioName) && (
                    <option value={studioName}>{studioName}</option>
                  )}
                  {studioOptions.map((studio) => (
                    <option key={studio.name} value={studio.name}>{studio.name}</option>
                  ))}
                </select>
                <input
                  value={studioAddress}
                  onChange={(event) => setStudioAddress(event.target.value)}
                  placeholder="Studio-Adresse"
                  className="luxe-input"
                />
                <button
                  type="button"
                  onClick={() => studioMut.mutate()}
                  disabled={!studioName.trim() || studioMut.isPending}
                  className="btn-outline-gold !py-2 !px-4 !text-[0.6rem] disabled:opacity-40"
                >
                  {studioMut.isPending ? "Speichere…" : studioSaved ? "✓ Studio gespeichert" : "Studio speichern"}
                </button>
                {studioMut.error instanceof Error && <p className="text-xs text-bordeaux">{studioMut.error.message}</p>}
              </div>
          </PrivateBookingLocation>

          </>)}
          {activeTab === "overview" && (<>
          {/* NACHRICHT / VORLIEBEN DES GASTS */}
          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="eyebrow mb-3 flex items-center gap-2">
              <MessageSquare size={12} /> Session-Übersicht von {booking.guest_name}
            </div>
            <p className="text-sm text-vanilla/80 leading-relaxed whitespace-pre-line bg-anthracite/40 p-4 border border-champagne/10">
              {booking.message || "—"}
            </p>
            {booking.duration === "Custom Content" && <div className="mt-4"><CustomPartnerEditor bookingId={id} message={booking.message} /></div>}
          </div>

          {/* CONTENT-DREH FOTO */}
          {photoUrl && (
            <div className="bg-card border border-champagne/15 p-6 mb-6">
              <div className="eyebrow mb-3">Foto vom Gast</div>
              <a href={photoUrl} target="_blank" rel="noreferrer" className="inline-block">
                <img
                  src={photoUrl}
                  alt="Foto vom Gast"
                  className="max-h-96 border border-champagne/40 hover:border-champagne transition"
                />
              </a>
              <div className="text-[0.65rem] text-vanilla/45 mt-2 font-mono break-all">
                {photoPath}
              </div>
              <div className="text-[0.6rem] text-vanilla/40 mt-1">
                Link ist 30 Minuten gültig — Seite neu laden für neuen Link.
              </div>
            </div>
          )}
          </>)}

          {activeTab === "communication" && (<>
          <div className="bg-card border border-champagne/25 p-4 sm:p-5 mb-6 grid gap-4 md:grid-cols-2"><CustomerLanguageField bookingId={id} /><ContactWayField bookingId={id} /></div>
          <AppointmentPanel bookingId={id} guestName={booking.guest_name} />
          <SentEmailList emails={emails} onRetry={(logId) => retryEmailMut.mutate(logId)} retrying={retryEmailMut.isPending} />
          {/* PERSÖNLICHE NACHRICHT — separat versendbar */}

          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="eyebrow mb-3 flex items-center justify-between gap-2">
              <span>Persönliche Nachricht an den Gast</span>
              <span className="text-[0.6rem] text-vanilla/45 normal-case tracking-normal">
                Wird in mehreren E-Mails verwendet — siehe unten
              </span>
            </div>

            {/* Erklärung: welche Nachricht landet in welcher E-Mail? */}
            <div className="mb-4 border border-champagne/25 bg-anthracite/40 p-4 text-[0.7rem] text-vanilla/75 leading-relaxed space-y-2">
              <div className="eyebrow text-champagne mb-1">
                Dieser Text erscheint in <span className="text-vanilla">3 verschiedenen E-Mails</span> — je nachdem, welchen Button du drückst:
              </div>
              <div>
                <span className="text-champagne">1. „Nachricht senden"</span> (unten in diesem Kasten) →
                der Gast bekommt eine <strong>eigenständige E-Mail</strong> mit deinem Text und
                Kontaktdaten. Der Hinweis auf die vereinbarte Anzahlung wird nur mitgeschickt, wenn du ihn
                unten bewusst aktivierst. Nutze das für lockere Kontaktaufnahme oder Rückfragen.
              </div>
              <div>
                <span className="text-champagne">2. „Bestätigen"</span> (oben, Status-Buttons) →
                der Text erscheint in der E-Mail <strong>„Termin reserviert — Anzahlung ausstehend"</strong>
                im Abschnitt <em>„Persönliche Nachricht"</em>.
              </div>
              <div>
                <span className="text-champagne">3. „Anzahlung erhalten"</span> (weiter unten bei Zahlungen) →
                der Text erscheint in der E-Mail <strong>„Termin final bestätigt"</strong>
                im Abschnitt <em>„Persönliche Nachricht"</em>. Nutze diesen Text für die endgültige
                Bestätigung (z. B. Anfahrt, Klingelschild, Erinnerung an Rasur o. Ä.).
              </div>
              <div className="text-[0.65rem] text-vanilla/50 pt-1 border-t border-champagne/15 mt-2">
                Tipp: Text erst hier eintragen und speichern (mit „Nachricht senden" oder einem der
                anderen Buttons) — er wird dann automatisch in der jeweiligen E-Mail mitgeschickt.
                Willst du unterschiedliche Texte für Reservierung und finale Bestätigung, tausche
                den Text zwischen den beiden Klicks aus.
              </div>
            </div>

            <div className="mb-3">
              <div className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 mb-2">Textvorlage wählen{customerLang === "en" && " · Englisch"}</div>
              {customerLang === "en" && <p className="mb-2 text-xs text-champagne">Dieser Kunde spricht Englisch. Eigenen Text bitte auf Englisch schreiben, er wird nicht übersetzt.</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={createFixedAppointmentMessage}
                  className="text-[0.6rem] uppercase tracking-[0.14em] px-2.5 py-1.5 border border-champagne/50 bg-champagne/10 text-champagne hover:bg-champagne/20"
                >
                  Termin fixiert · Zahlung, Adresse & Anfahrt
                </button>
                {MESSAGE_TEMPLATES.map((template) => (
                  <button
                    key={template.label}
                    type="button"
                    onClick={() => setConfirmationNote(template[customerLang])}
                    className="text-[0.6rem] uppercase tracking-[0.14em] px-2.5 py-1.5 border border-champagne/25 text-champagne hover:bg-champagne/10"
                  >
                    {template.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              value={confirmationNote}
              onChange={(e) => setConfirmationNote(e.target.value)}
              placeholder="Schreibe hier deine persönliche Nachricht an den Gast…"
              rows={5}
              maxLength={2000}
              className="input-luxe w-full resize-y min-h-[120px] text-sm leading-relaxed"
            />
            <label className="mt-3 flex items-start gap-3 border border-champagne/25 bg-anthracite/40 p-3 cursor-pointer hover:bg-anthracite/60 transition-colors">
              <input
                type="checkbox"
                checked={includeDepositInfo}
                onChange={(e) => setIncludeDepositInfo(e.target.checked)}
                className="mt-1 accent-champagne"
              />
              <div className="flex-1">
                <div className="text-[0.75rem] text-vanilla leading-snug">
                  Anzahlungshinweis mit Betrag mitsenden
                </div>
                <div className="text-[0.65rem] text-vanilla/55 mt-1 leading-snug">
                  Nur aktivieren, wenn ihr den Termin verbindlich vereinbaren möchtet. Ohne Häkchen enthält die Nachricht keinen Anzahlungshinweis.
                </div>
              </div>
            </label>
            {includeDepositInfo && <div className="mt-3 grid sm:grid-cols-3 gap-3 border border-champagne/25 p-3">
              <label className="text-sm">Gesamtpreis (€)<input type="number" min="0" step="0.01" value={paymentTotalInput} onChange={e => {
                setPaymentTotalInput(e.target.value);
                const amount = Number(e.target.value);
                const paid = Number(anzahlungInput.replace(",", ".")) || 0;
                setBarInput(String(Math.round(Math.max(0, amount - paid) * 100) / 100));
              }} className="input-luxe w-full mt-1" /></label>
              <label className="text-sm">Anzahlung (€)<input type="number" min="0" max={paymentTotalInput || undefined} step="0.01" value={anzahlungInput} onChange={e => changeDepositAmount(e.target.value)} className="input-luxe w-full mt-1" /></label>
              <label className="text-sm">Restbetrag (€)<input readOnly value={barInput} className="input-luxe w-full mt-1" /></label>
              <p className="sm:col-span-3 text-xs text-vanilla/55">Restbetrag = Gesamtpreis minus Anzahlung. Diese Beträge werden beim Speichern oder Senden ins Kassenbuch übernommen.</p>
              <button type="button" className="btn-outline-gold sm:col-span-3" disabled={paymentMut.isPending || !paymentTotalInput || Number(anzahlungInput.replace(",", ".")) > Number(paymentTotalInput)} onClick={() => paymentMut.mutate()}>{paymentMut.isPending ? "Speichere…" : paymentSaved ? "✓ Beträge gespeichert" : "Beträge speichern"}</button>
              {paymentMut.isError && <p role="alert" className="sm:col-span-3 text-sm text-bordeaux">{paymentMut.error.message}</p>}
              {Number(anzahlungInput.replace(",", ".")) > Number(paymentTotalInput) && <p role="alert" className="sm:col-span-3 text-sm text-bordeaux">Die Anzahlung darf den Gesamtpreis nicht überschreiten.</p>}
            </div>}
            {isDuoBooking ? (
              <div className="mt-3 border border-champagne/25 bg-anthracite/40 p-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={depositPartnerEnabled}
                    onChange={(e) => setDepositPartnerEnabled(e.target.checked)}
                    className="mt-1 accent-champagne"
                  />
                  <div className="flex-1">
                    <div className="text-[0.75rem] text-vanilla leading-snug">
                      Duo-Anzahlung aufteilen
                    </div>
                    <div className="text-[0.65rem] text-vanilla/55 mt-1 leading-snug">
                      Empfängerin, Anteil und Zahlungsweg werden nur mitgesendet, wenn du diese Option aktivierst.
                    </div>
                  </div>
                </label>
                {depositPartnerEnabled ? (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/45 block mb-1">
                        Anteil an wen?
                      </label>
                      <input
                        type="text"
                        value={depositPartnerName}
                        onChange={(e) => setDepositPartnerName(e.target.value)}
                        placeholder="z. B. Ruby June"
                        maxLength={120}
                        className="input-luxe"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/45 block mb-1">
                        Anteil (€)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={depositPartnerAmount}
                        onChange={(e) => setDepositPartnerAmount(e.target.value)}
                        placeholder="z. B. 75"
                        className="input-luxe"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="text-[0.6rem] uppercase tracking-[0.18em] text-vanilla/45 block mb-1">
                        Zahlungsart und Zahlungsadresse
                      </label>
                      <input
                        type="text"
                        value={depositPartnerPayment}
                        onChange={(e) => setDepositPartnerPayment(e.target.value)}
                        placeholder="z. B. Banküberweisung an … oder PayPal an …"
                        maxLength={300}
                        className="input-luxe"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[0.6rem] text-vanilla/40">
                {confirmationNote.length}/2000 Zeichen
              </span>
              {contactWay !== "email" && (
                <MessageAppButton
                  way={contactWay}
                  number={whatsappNumber(booking.guest_phone, booking.message)}
                  text={appText}
                  disabled={!confirmationNote.trim() || (includeDepositInfo && (!paymentTotalInput || Number(anzahlungInput.replace(",", ".")) > Number(paymentTotalInput)))}
                  onOpen={() => submitPersonalMessage(confirmationNote.trim(), "app")}
                />
              )}
              {(contactWay === "email" || contactEmail) && (
                <button
                  type="button"
                  disabled={!confirmationNote.trim() || personalMsgMut.isPending || (includeDepositInfo && (!paymentTotalInput || Number(anzahlungInput.replace(",", ".")) > Number(paymentTotalInput)))}
                  onClick={() => {
                    const msg = confirmationNote.trim();
                    if (!msg) return;
                    if (
                      confirm(
                        `Persönliche Nachricht jetzt als eigene E-Mail an den Gast senden?\n\nDie E-Mail enthält deinen Text sowie Kontaktmöglichkeiten (E-Mail & WhatsApp)${includeDepositInfo ? " und den Hinweis auf die vereinbarte Anzahlung" : ""}.\n\nHinweis: Für „Termin reserviert" oder „Termin final bestätigt" musst du stattdessen die entsprechenden Buttons drücken — dieser Text wird dort automatisch mitgeschickt.`,
                      )
                    ) {
                      submitPersonalMessage(msg, "email");
                    }
                  }}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30 inline-flex items-center gap-1"
                >
                  <Mail size={12} /> {personalMsgMut.isPending ? "Wird gesendet…" : contactWay === "email" ? "Nachricht senden" : "Per E-Mail senden"}
                </button>
              )}
            </div>


            <div className="mt-5 border-t border-champagne/15 pt-4">
              <div className="flex items-center justify-between mb-3">
                <span className="eyebrow">Live-Vorschau: {messageApp(contactWay)}</span>
                <div className="flex items-center gap-3">
                  {previewLoading ? (
                    <span className="text-[0.6rem] text-vanilla/45">Wird aktualisiert…</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setPreviewOpen((v) => !v)}
                    className="text-[0.6rem] uppercase tracking-[0.2em] px-2 py-1 border border-champagne/30 text-champagne/80 hover:bg-champagne/10"
                  >
                    {previewOpen ? "Ausblenden" : "Einblenden"}
                  </button>
                </div>
              </div>
              {previewOpen ? (
                contactWay !== "email" ? (
                  <MessageAppPreview way={contactWay} number={whatsappNumber(booking.guest_phone, booking.message)} text={appText} error={appTexts.error} />
                ) : confirmationNote.trim() ? (
                  <iframe
                    title="E-Mail-Vorschau"
                    srcDoc={previewHtml}
                    className="w-full h-[520px] bg-white border border-champagne/20"
                    sandbox=""
                  />
                ) : (
                  <div className="text-[0.7rem] text-vanilla/45 border border-dashed border-champagne/20 p-6 text-center">
                    Sobald du oben Text eingibst, erscheint hier die E-Mail-Vorschau (wie sie beim
                    Gast ankommt) – inklusive Anzahlungs- und Kontaktblock.
                  </div>
                )
              ) : null}
            </div>
          </div>


          {/* CONTENT-DREH ANTWORT — nur für Content-Dreh-Anfragen */}
          {isContentShoot && (
            <div className="bg-card border border-champagne/15 p-6 mb-6">
              <div className="eyebrow mb-3 flex items-center justify-between gap-2">
                <span>Content-Dreh · Individuelle Antwort</span>
                <span className="text-[0.6rem] text-vanilla/45 normal-case tracking-normal">
                  Terminvorschlag, Preis & 50 %-Anzahlung
                </span>
              </div>
              <p className="text-[0.7rem] text-vanilla/55 mb-4 leading-relaxed">
                Sende dem Gast einen strukturierten Terminvorschlag inkl. Preis und Hinweis auf
                die 50 %-Anzahlung. Die E-Mail enthält zusätzlich Kontaktmöglichkeiten
                (E-Mail & WhatsApp).
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <div className="md:col-span-2">
                  <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                    Terminvorschlag *
                  </label>
                  <input
                    type="text"
                    value={cdrProposedDate}
                    onChange={(e) => setCdrProposedDate(e.target.value)}
                    placeholder="z. B. Freitag, 24.07.2026, 15:00 Uhr"
                    maxLength={200}
                    className="input-luxe w-full"
                  />
                </div>
                <div>
                  <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                    Preis *
                  </label>
                  <input
                    type="text"
                    value={cdrPrice}
                    onChange={(e) => setCdrPrice(e.target.value)}
                    placeholder="z. B. 500 €"
                    maxLength={50}
                    className="input-luxe w-full"
                  />
                </div>
                <div>
                  <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                    Anzahlung (50 %)
                  </label>
                  <input
                    type="text"
                    value={cdrDeposit}
                    onChange={(e) => setCdrDeposit(e.target.value)}
                    placeholder="z. B. 250 €"
                    maxLength={50}
                    className="input-luxe w-full"
                  />
                </div>
              </div>
              <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                Zusätzliche Nachricht (optional)
              </label>
              <textarea
                value={cdrMessage}
                onChange={(e) => setCdrMessage(e.target.value)}
                placeholder="Persönlicher Text, Absprachen, Details zum Dreh…"
                rows={4}
                maxLength={2000}
                className="input-luxe w-full resize-y min-h-[100px] text-sm leading-relaxed"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[0.6rem] text-vanilla/40">
                  {cdrMessage.length}/2000 Zeichen
                </span>
                <button
                  type="button"
                  disabled={
                    !cdrProposedDate.trim() ||
                    !cdrPrice.trim() ||
                    contentdrehReplyMut.isPending
                  }
                  onClick={() => {
                    if (
                      confirm(
                        "Content-Dreh-Antwort jetzt an den Gast senden?",
                      )
                    ) {
                      contentdrehReplyMut.mutate({
                        proposedDate: cdrProposedDate.trim(),
                        price: cdrPrice.trim(),
                        depositAmount: cdrDeposit.trim() || undefined,
                        message: cdrMessage.trim() || undefined,
                      });
                    }
                  }}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30 inline-flex items-center gap-1"
                >
                  <Mail size={12} />{" "}
                  {contentdrehReplyMut.isPending ? "Wird gesendet…" : "Antwort senden"}
                </button>
              </div>
            </div>
          )}
          </>)}

          {activeTab === "notes" && (<>
          {/* INTERNE NOTIZ — editierbar */}

          <div className="bg-card border border-champagne/30 p-6 mb-6">
            <div className="eyebrow mb-1">Termin-Vorbereitung</div>
            <p className="text-[0.7rem] text-vanilla/50 mb-4">Hake die Vorbereitung ab. Die Liste wird zusammen mit deiner internen Notiz gespeichert.</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {PREPARATION_ITEMS.map((item) => {
                const done = preparationDone(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => togglePreparation(item)}
                    className={`text-left border p-3 text-sm transition ${done ? "border-green-700/40 bg-green-700/10 text-green-200" : "border-champagne/20 text-vanilla/70 hover:border-champagne/50"}`}
                  >
                    {done ? "✓" : "○"} {item}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={noteMut.isPending || note === (booking.admin_note ?? "")}
                onClick={() => noteMut.mutate()}
                className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
              >
                {noteMut.isPending ? "Speichere…" : "Checkliste speichern"}
              </button>
            </div>
          </div>

          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="eyebrow mb-3 flex items-center justify-between gap-2">
              <span>Session-Notizen (nur für dich sichtbar)</span>
              {noteSaved && (
                <span className="text-[0.6rem] text-green-300 normal-case tracking-normal">
                  ✓ gespeichert
                </span>
              )}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Outfit, Wünsche, Absprachen und weitere Session-Notizen …"
              rows={5}
              maxLength={2000}
              className="input-luxe w-full resize-y min-h-[120px] text-sm leading-relaxed"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-[0.6rem] text-vanilla/40">
                {note.length}/2000 Zeichen
              </span>
              <button
                type="button"
                disabled={
                  noteMut.isPending ||
                  (note ?? "") === (booking.admin_note ?? "")
                }
                onClick={() => noteMut.mutate()}
                className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
              >
                {noteMut.isPending ? "Speichere…" : "Notiz speichern"}
              </button>
            </div>
            {noteMut.error && (
              <p className="mt-3 text-xs text-bordeaux">
                {(noteMut.error as Error).message}
              </p>
            )}
          </div>
          </>)}
          {activeTab === "schedule" && (<>
{/* TERMINART */}
<div className="bg-card border border-champagne/15 p-6 mb-6">
  <div className="eyebrow mb-3 flex items-center justify-between gap-2">
    <span>Terminart</span>
    {bookingTypeSaved && (
      <span className="text-[0.6rem] text-green-300 normal-case tracking-normal">
        ✓ gespeichert
      </span>
    )}
  </div>

<div className="grid grid-cols-2 gap-2">
  {[
    { value: "single" as const, label: "Single" },
    { value: "duo" as const, label: "Duo" },
  ].map((option) => (
    <button
      key={option.value}
      type="button"
      onClick={() => setBookingType(option.value)}
      className={`text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border transition ${
        bookingType === option.value
          ? "border-champagne bg-champagne/15 text-champagne"
          : "border-champagne/25 text-vanilla/60 hover:border-champagne/60 hover:text-vanilla"
      }`}
    >
      {option.label}
    </button>
  ))}
</div>

<label className="mt-3 flex items-center gap-2 text-sm text-vanilla/80">
  <input
    type="checkbox"
    checked={isContentShoot}
    onChange={(e) => setIsContentShoot(e.target.checked)}
    className="accent-champagne"
  />
  Zusätzlich Content
</label>

  {bookingType === "duo" && (
    <div className="mt-3">
      <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
        Duo-Partner
      </label>
      <input
        type="text"
        value={duoPartner}
        onChange={(e) => setDuoPartner(e.target.value)}
        placeholder="z. B. Ruby June"
        className="input-luxe w-full"
      />
    </div>
  )}

  <div className="mt-4 flex items-center justify-end">
    <button
      type="button"
      disabled={bookingTypeMut.isPending}
      onClick={() => bookingTypeMut.mutate()}
      className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
    >
      {bookingTypeMut.isPending ? "Speichere…" : "Terminart speichern"}
    </button>
  </div>

  {bookingTypeMut.error && (
    <p className="mt-3 text-xs text-bordeaux">
      {(bookingTypeMut.error as Error).message}
    </p>
  )}
</div>

          {/* TERMIN-ÜBERSCHREIBUNG */}
          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="eyebrow mb-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Calendar size={12} /> Termin überschreiben
              </span>
              {scheduleSaved && (
                <span className="text-[0.6rem] text-green-300 normal-case tracking-normal">
                  ✓ gespeichert
                </span>
              )}
            </div>
            <p className="text-[0.7rem] text-vanilla/55 mb-4 leading-relaxed">
              Trage hier manuell Datum, Uhrzeit und Dauer ein — z. B. wenn ihr euch
              auf den Ausweichtermin oder einen ganz anderen Zeitpunkt geeinigt habt.
              Leer lassen entfernt die Überschreibung.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Datum
                </label>
                <input
                  type="date"
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                  className="input-luxe w-full"
                />
              </div>
              <div>
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Uhrzeit
                </label>
                <input
                  type="time"
                  value={overrideTime}
                  onChange={(e) => setOverrideTime(e.target.value)}
                  className="input-luxe w-full"
                />
              </div>
              <div>
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Dauer (Minuten)
                </label>
                <input
                  type="number"
                  min={15}
                  max={1440}
                  step={15}
                  value={overrideDuration}
                  onChange={(e) => setOverrideDuration(e.target.value)}
                  placeholder="z. B. 90"
                  className="input-luxe w-full"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end">
              <button
                type="button"
                disabled={scheduleMut.isPending}
                onClick={() => scheduleMut.mutate()}
                className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
              >
                {scheduleMut.isPending ? "Speichere…" : booking.status === "open" ? "Neuen Termin speichern" : "Termin speichern"}
              </button>
            </div>
            <SessionPlanEditor
              adminNote={booking.admin_note ?? null}
              defaultStart={overrideTime}
              saving={planMut.isPending}
              saved={planSaved}
              error={planMut.error ? (planMut.error as Error).message : null}
              onSave={(phases) => planMut.mutate(phases)}
            />
            {scheduleMut.error && (
              <p className="mt-3 text-xs text-bordeaux">
                {(scheduleMut.error as Error).message}
              </p>
            )}
          </div>

          </>)}
          {activeTab === "payment" && (<>
          {/* ZAHLUNG — freie Beträge */}
          <div className="bg-card border border-champagne/15 p-6 mb-6">
            <div className="eyebrow mb-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Euro size={12} /> Zahlung
              </span>
              {paymentSaved && (
                <span className="text-[0.6rem] text-green-300 normal-case tracking-normal">
                  ✓ gespeichert
                </span>
              )}
            </div>
            <p className="text-[0.7rem] text-vanilla/55 mb-4 leading-relaxed">
              Trage die tatsächlich vereinbarten Beträge ein — Standard ist 300 €/Std.,
              aber du kannst hier frei überschreiben. Diese Werte fließen ins Kassenbuch
              und in die Bestätigungs-E-Mail an den Gast.
            </p>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-champagne/20 bg-anthracite/30 p-3">
              <div className="text-sm text-vanilla/70">
                Preisvorschlag: {total != null ? `${total.toLocaleString("de-DE")} € gesamt · ${deposit?.toLocaleString("de-DE")} € Anzahlung · ${rest?.toLocaleString("de-DE")} € bar` : "Bitte zuerst eine Dauer eintragen."}
              </div>
              <button
                type="button"
                disabled={total == null || deposit == null || rest == null}
                onClick={() => {
                  if (total != null) setPaymentTotalInput(String(total));
                  if (deposit != null) setAnzahlungInput(String(deposit));
                  if (rest != null) setBarInput(String(rest));
                }}
                className="text-[0.6rem] uppercase tracking-[0.16em] px-3 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
              >
                Vorschlag übernehmen
              </button>
            </div>
            <div className="mb-4 border border-champagne/25 bg-champagne/[0.04] p-3">
              <div className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 mb-2">
                Kurzsession – Preis auswählen
              </div>
              <div className="flex flex-wrap gap-2">
                {[60, 75, 100].map((price) => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => {
                      setPaymentTotalInput(String(price));
                      setShortSessionPrice(String(price));
                      setAnzahlungInput("0");
                      setBarInput(String(price));
                      setAnzahlungMethod("");
                    }}
                    className={`text-[0.65rem] uppercase tracking-[0.15em] px-4 py-2 border transition ${
                      shortSessionPrice === String(price)
                        ? "border-champagne bg-champagne/15 text-champagne"
                        : "border-champagne/30 text-vanilla/60 hover:border-champagne/60 hover:text-vanilla"
                    }`}
                  >
                    {price} €
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[0.6rem] text-vanilla/40">
                Setzt automatisch 0 € Anzahlung und den gewählten Betrag als Zahlung vor Ort.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Anzahlungsregel
                </label>
                <select
                  value={depositExemptionReason}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDepositExemptionReason(value);
                    if (value) {
                      setAnzahlungInput("0");
                      setAnzahlungMethod("");
                      setAnzahlungPaidDate("");
                    }
                  }}
                  className="input-luxe w-full"
                >
                  <option value="">Normale Anzahlung</option>
                  <option value="regular_customer">Keine Anzahlung – Stammkunde</option>
                  <option value="trust">Keine Anzahlung – Vertrauensbasis</option>
                  <option value="exception">Keine Anzahlung – Ausnahme</option>
                  <option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option>
                  <option value="spontaneous">Keine Anzahlung – Spontaner Termin</option>
                </select>
              </div>
              <div>
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Anzahlung Betrag (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={anzahlungInput}
                  disabled={Boolean(depositExemptionReason)}
                  onChange={(e) => changeDepositAmount(e.target.value)}
                  placeholder="0"
                  className="input-luxe w-full disabled:opacity-40"
                />
              </div>
              <div>
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Restzahlung Betrag (€)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={barInput}
                  onChange={(e) => { setBarInput(e.target.value); setPaymentTotalInput(String((Number(anzahlungInput.replace(",", ".")) || 0) + (Number(e.target.value.replace(",", ".")) || 0))); setShortSessionPrice(""); }}
                  placeholder="0"
                  className="input-luxe w-full"
                />
              </div><div className="col-span-2 border border-champagne/25 bg-champagne/[0.04] p-3">
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Latex-Aufpreis (€, optional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={latexInput}
                  onChange={(e) => {
                    const before = parseEuroInput(latexInput);
                    const after = parseEuroInput(e.target.value);
                    const delta = after - before;
                    setLatexInput(e.target.value);
                    if (delta !== 0) {
                      const bar = Number((barInput || "0").replace(",", ".")) || 0;
                      const nextBar = Math.max(0, Math.round((bar + delta) * 100) / 100);
                      setBarInput(String(nextBar));
                      setPaymentTotalInput(String((Number(anzahlungInput.replace(",", ".")) || 0) + nextBar));
                      setShortSessionPrice("");
                    }
                  }}
                  placeholder="z. B. 50"
                  className="input-luxe w-full"
                />
                <p className="mt-1 text-[0.65rem] text-vanilla/50">
                  {parseEuroInput(latexInput) > 0
                    ? `Ist in der Restzahlung enthalten und zählt zur Einnahme · im Kassenbuch: „+ Latex ${formatEuro(parseEuroInput(latexInput))}“`
                    : "Wenn der Gast Latex dazubucht: Betrag eintragen – er wird automatisch zur Restzahlung addiert."}
                </p>
              </div><div className="col-span-2 border border-champagne/25 bg-champagne/[0.04] p-3">
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Liegezeit-Aufpreis (€, optional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={liegezeitInput}
                  onChange={(e) => changeLiegezeitAmount(e.target.value)}
                  placeholder="z. B. 100"
                  className="input-luxe w-full"
                />
                <p className="mt-1 text-[0.65rem] text-vanilla/50">
                  {parseEuroInput(liegezeitInput) > 0
                    ? `Ist in der Restzahlung enthalten und zählt zur Einnahme · im Kassenbuch: „+ Liegezeit ${formatEuro(parseEuroInput(liegezeitInput))}“`
                    : "Wenn der Gast Liegezeit dazubucht: Betrag eintragen – er wird automatisch zur Restzahlung addiert."}
                </p>
              </div><div className="col-span-2 border border-champagne/25 bg-champagne/[0.04] p-3">
                <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                  Vorbereitung (€, optional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={prepInput}
                  onChange={(e) => changePrepAmount(e.target.value)}
                  placeholder="z. B. 100"
                  className="input-luxe w-full"
                />
                {(() => {
                  const booked = parsePrepBlock((detailQ.data?.booking as { message?: string | null } | undefined)?.message);
                  if (!booked?.preis || parseEuroInput(prepInput) === booked.preis) return null;
                  return (
                    <button type="button" onClick={() => changePrepAmount(String(booked.preis))} className="mt-2 text-[0.65rem] text-champagne underline">
                      Gast hat Vorbereitung {booked.paket} für {booked.preis} € gebucht – übernehmen
                    </button>
                  );
                })()}
                <p className="mt-1 text-[0.65rem] text-vanilla/50">
                  {parseEuroInput(prepInput) > 0
                    ? `Ist in der Restzahlung enthalten und zählt zur Einnahme · im Kassenbuch: „+ Vorbereitung ${formatEuro(parseEuroInput(prepInput))}“`
                    : "Wenn der Gast eine Vorbereitung dazubucht: Betrag eintragen – er wird automatisch zur Restzahlung addiert."}
                </p>
              </div><div><label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">Restzahlung Zahlungsart</label><select value={restPaymentMethod} onChange={(e) => setRestPaymentMethod(e.target.value)} className="input-luxe w-full"><option>Bar</option><option>PayPal</option><option>Überweisung</option><option>Karte</option><option>Sonstige</option></select></div><div><label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">Restzahlung erhalten am</label><input type="date" value={barPaidDate} onChange={(e) => setBarPaidDate(e.target.value)} className="input-luxe w-full" /></div>
            </div>
            <div className="mt-3">
              <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
                Anzahlungsmethode
              </label>
              {depositExemptionReason ? (
                <div className="border border-green-700/40 bg-green-700/10 px-3 py-3 text-sm text-green-200">
                  Nicht erforderlich – für diesen Termin wurde keine Anzahlung vereinbart.
                </div>
              ) : <><div className="flex flex-wrap gap-2 mb-2">
                {["Bank", "PayPal", "Bar", "Sonstige"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnzahlungMethod(opt)}
                    className={`text-[0.65rem] uppercase tracking-[0.15em] px-3 py-1.5 border transition ${
                      anzahlungMethod === opt
                        ? "border-champagne bg-champagne/15 text-champagne"
                        : "border-champagne/30 text-vanilla/60 hover:border-champagne/60 hover:text-vanilla"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={anzahlungMethod}
                onChange={(e) => setAnzahlungMethod(e.target.value)}
                placeholder="z. B. Bank, PayPal, Revolut …"
                className="input-luxe w-full"
              />
              <p className="mt-1.5 text-[0.6rem] text-vanilla/40 leading-relaxed">
                Optional — nur für deine interne Übersicht (wird nicht an den Gast gesendet).
              </p>
              </>}
            </div>
      {total ? (
  <p className="mt-4 text-[0.65rem] text-vanilla/40 leading-relaxed">
    Standard-Rechnung: {total.toLocaleString("de-DE")} € gesamt
    ({deposit!.toLocaleString("de-DE")} € Anzahlung +{" "}
    {rest!.toLocaleString("de-DE")} € Restzahlung) —
    überschreibe die Felder oben bei Sondervereinbarungen.
  </p>
) : (
  <p className="mt-4 text-[0.65rem] text-vanilla/40 leading-relaxed">
    Keine Dauer hinterlegt — Betrag wird individuell vereinbart.
  </p>
)}

<div className="mt-4">
  <label className="text-[0.6rem] uppercase tracking-[0.2em] text-vanilla/45 block mb-1">
    Anzahlung erhalten am
  </label>
  {depositExemptionReason ? (
    <div className="border border-green-700/40 bg-green-700/10 px-3 py-3 text-sm text-green-200">
      Nicht erforderlich – keine Anzahlung vereinbart.
    </div>
  ) : <input
    type="date"
    value={anzahlungPaidDate}
    onChange={(e) => setAnzahlungPaidDate(e.target.value)}
    className="input-luxe w-full"
  />}
</div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {(booking.anzahlung || 0) > 0 && (
                <span className={`text-[0.65rem] uppercase tracking-[0.15em] px-3 py-1.5 ${booking.anzahlung_paid ? "bg-green-700/30 text-green-200" : "bg-champagne/15 text-champagne"}`}>
                  {booking.anzahlung_paid
                    ? "✓ Anzahlung eingegangen"
                    : `Anzahlung offen: ${Number(booking.anzahlung).toLocaleString("de-DE")} €`}
                </span>
              )}
              <div className="flex items-center gap-2 ml-auto flex-wrap">
                {(booking.anzahlung || 0) > 0 && !booking.anzahlung_paid && booking.status === "confirmed" && (
                  <button
                    type="button"
                    disabled={reminderMut.isPending}
                    onClick={() => {
                      if (confirm("Zahlungserinnerung an den Gast senden?")) {
                        reminderMut.mutate();
                      }
                    }}
                    className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/60 text-champagne hover:bg-champagne/10 disabled:opacity-30"
                  >
                    {reminderMut.isPending ? "Sende…" : "Zahlungserinnerung senden"}
                  </button>
                )}
                {(booking.anzahlung || 0) > 0 && !booking.anzahlung_paid && (booking.status === "confirmed" || (booking.status === "waiting_deposit" && !booking.slot_id)) && (
                  <button
                    type="button"
                    disabled={depositPaidMut.isPending || !anzahlungPaidDate}
                    title={!anzahlungPaidDate ? "Bitte zuerst „Anzahlung erhalten am“ eintragen." : undefined}
                    onClick={() => {
                      const deferred = booking.status === "waiting_deposit" && !booking.slot_id;
                      const internalEmail = /@intern\.local$/i.test(booking.guest_email ?? "");
                      const question = [
                        "Anzahlung als eingegangen markieren?",
                        deferred ? "Der Termin wird jetzt im Kalender blockiert." : null,
                        internalEmail ? null : "Der Gast bekommt die finale Bestätigung mit Hinweis auf den Restbetrag vor Ort.",
                      ].filter(Boolean).join(" ");
                      if (confirm(question)) {
                        depositPaidMut.mutate();
                      }
                    }}
                    className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-green-600/60 text-green-300 hover:bg-green-700/20 disabled:opacity-30"
                  >
                    {depositPaidMut.isPending ? "Wird markiert…" : "Anzahlung eingegangen"}
                  </button>
                )}
                {(booking.anzahlung || 0) > 0 && booking.anzahlung_paid && (
  <button
    type="button"
    disabled={!anzahlungPaidDate || depositDateMut.isPending}
    onClick={() => depositDateMut.mutate()}
    className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-green-600/60 text-green-300 hover:bg-green-700/20 disabled:opacity-30"
  >
    {depositDateMut.isPending
      ? "Speichere Datum…"
      : "Datum der Anzahlung speichern"}
  </button>
)}

                <button
                  type="button"
                  disabled={paymentMut.isPending}
                  onClick={() => paymentMut.mutate()}
                  className="text-[0.65rem] uppercase tracking-[0.2em] px-4 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"
                >
                  {paymentMut.isPending ? "Speichere…" : "Zahlung speichern"}
                </button>
              </div>
            </div>
            {depositPaidMut.error && (
              <p className="mt-3 text-xs text-bordeaux">
                {(depositPaidMut.error as Error).message}
              </p>
            )}
            {paymentMut.error && (
              <p className="mt-3 text-xs text-bordeaux">
                {(paymentMut.error as Error).message}
              </p>
            )}
          </div>
          </>)}

          {activeTab === "history" && (<>
          {/* HISTORIE */}

          <div className="bg-card border border-champagne/15 p-6">
            <div className="eyebrow mb-4 flex items-center gap-2">
              <History size={12} /> Verlauf
            </div>
            <ol className="space-y-3 text-sm">
              {(() => {
                type Entry =
                  | { kind: "created"; at: string }
                  | { kind: "status"; at: string }
                  | {
                      kind: "email";
                      at: string;
                      id: string;
                      template_name: string;
                      recipient_email: string;
                      status: string;
                      error_message: string | null;
                    };
                const entries: Entry[] = [
                  { kind: "created", at: booking.created_at },
                  ...emails.map((e) => ({
                    kind: "email" as const,
                    at: e.created_at,
                    id: e.id,
                    template_name: e.template_name,
                    recipient_email: e.recipient_email,
                    status: e.status,
                    error_message: e.error_message,
                  })),
                ];
                if (booking.updated_at !== booking.created_at) {
                  entries.push({ kind: "status", at: booking.updated_at });
                }
                entries.sort(
                  (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
                );
                return entries.map((entry, idx) => {
                  if (entry.kind === "created") {
                    return (
                      <li key={`created-${idx}`} className="flex gap-3">
                        <span className="text-champagne mt-1">●</span>
                        <div>
                          <div className="text-vanilla">Anfrage eingegangen</div>
                          <div className="text-[0.65rem] text-vanilla/45">
                            {format(new Date(entry.at), "dd.MM.yyyy 'um' HH:mm", { locale: de })}
                          </div>
                        </div>
                      </li>
                    );
                  }
                  if (entry.kind === "status") {
                    return (
                      <li key={`status-${idx}`} className="flex gap-3">
                        <span className="text-champagne mt-1">●</span>
                        <div>
                          <div className="text-vanilla">
                            Status zuletzt geändert auf{" "}
                            <span className="text-champagne">{booking.status}</span>
                          </div>
                          <div className="text-[0.65rem] text-vanilla/45">
                            {format(new Date(entry.at), "dd.MM.yyyy 'um' HH:mm", { locale: de })}
                          </div>
                        </div>
                      </li>
                    );
                  }
                  return (
                    <li key={entry.id}>
                      <SentEmailItem email={{ ...entry, created_at: entry.at }} onRetry={(logId) => retryEmailMut.mutate(logId)} retrying={retryEmailMut.isPending} />
                    </li>
                  );
                });
              })()}
            </ol>
          </div>
          </>)}
        </div>

      </section>
    </>
  );
}

function StatusBadge({
  status,
}: {
  status: "pending" | "confirmed" | "declined" | "cancelled" | "rescheduling" | "waiting_deposit" | "open";
}) {
  const map = {
    pending: { label: "Neu", cls: "bg-champagne/15 text-champagne" },
    confirmed: { label: "Bestätigt", cls: "bg-green-700/30 text-green-200" },
    declined: { label: "Abgelehnt", cls: "bg-bordeaux/40 text-vanilla" },
    cancelled: { label: "Storniert", cls: "bg-vanilla/10 text-vanilla/60" },
    rescheduling: { label: "Neuer Termin", cls: "bg-sky-700/30 text-sky-200" },
    waiting_deposit: { label: "Wartend · Anzahlung offen", cls: "bg-amber-700/30 text-amber-200" },
    open: { label: "Neuer Termin", cls: "bg-sky-700/30 text-sky-200" },
  } as const;
  const s = map[status];
  return (
    <span
      className={`text-xs uppercase tracking-[0.2em] px-3 py-1.5 ${s.cls}`}
    >
      {s.label}
    </span>
  );
}

type DeclineReason = "services_not_offered" | "slot_taken" | "not_yet_offered" | "no_response";

const DECLINE_REASONS_DETAIL: { value: DeclineReason; label: string }[] = [
  { value: "services_not_offered", label: "Leistungen biete ich nicht an" },
  { value: "slot_taken", label: "Termin schon belegt" },
  { value: "not_yet_offered", label: "Praktik noch nicht im Angebot" },
  { value: "no_response", label: "Keine Antwort erhalten" },
];

function DeclineButtonDetail({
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
            {DECLINE_REASONS_DETAIL.map((r) => (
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

function DeleteInline({
  guestName,
  pending,
  error,
  onConfirm,
}: {
  guestName: string;
  pending: boolean;
  error: string | null;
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
        <Trash2 size={12} /> Endgültig löschen
      </button>
    );
  }
  return (
    <div className="border border-bordeaux/40 bg-bordeaux/10 p-3 space-y-2">
      <p className="text-xs text-vanilla/85 leading-relaxed">
        Anfrage von <strong>{guestName}</strong> wirklich endgültig löschen?
        Dieser Vorgang kann nicht rückgängig gemacht werden.
      </p>
      {error && <p className="text-xs text-bordeaux">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-bordeaux bg-bordeaux/30 text-vanilla hover:bg-bordeaux/50 disabled:opacity-40 inline-flex items-center gap-1"
        >
          <Trash2 size={12} /> {pending ? "Lösche…" : "Ja, löschen"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setArmed(false)}
          className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-vanilla/30 text-vanilla/70 hover:bg-vanilla/5 disabled:opacity-40"
        >
          Abbrechen
        </button>
      </div>
    </div>
  );
}
