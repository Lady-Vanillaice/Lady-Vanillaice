import { createFileRoute, Link } from "@tanstack/react-router";
import { AdminTabBar, useAdminTab } from "@/components/admin/AdminTabs";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { ArrowLeft, Car, FileDown, FileSpreadsheet, Plus, Save, Search, Smartphone, Trash2, X } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { PageHeader } from "@/components/site/PageHeader";
import { FinancialSlaveEntryForm } from "@/components/admin/financial-slave-entry-form";
import { offerCountdown } from "@/components/admin/countdown-offer";
import { updateBookingAccounting } from "@/lib/accounting.functions";
import { createAdvertisingExpense, createCashBookEntry, createStudioRentExpense, deleteCashBookEntry, listCashBookEntries, updateCashBookEntry, type CashBookEntry, type DepositExemptionReason } from "@/lib/cashbook.functions";
import { listCashbookGifts, createCashbookGift, deleteCashbookGift } from "@/lib/cashbook.functions";
import { hideBookingFromCashbook, listHiddenCashbookBookings } from "@/lib/cashbook-visibility.functions";
import { listBookingRestPaymentMethods } from "@/lib/rest-payment.functions";
import { listPrivateBookingDestinations } from "@/lib/private-booking-location.functions";
import { calculateStudioDistances, calculateTravelLegs } from "@/lib/travel-log.functions";

export const Route = createFileRoute("/_authenticated/admin/kassenbuch")({ component: KassenbuchPage });

const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);
const parseEuroAmount = (value: string) => {
  const normalized = value.trim().replace(/[€\s]/g, "").replace(/\.(?=\d{3}(?:,|$))/g, "").replace(",", ".");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
};
const today = () => new Date().toISOString().slice(0, 10);
const dateLabel = (v: string | null) => v ? format(parseISO(v), "dd.MM.yyyy", { locale: de }) : "—";
const timeLabel = (v: string | null) => v ? format(parseISO(v), "HH:mm", { locale: de }) : null;
const appointmentTime = (entry: CashBookEntry) => {
  const start = timeLabel(entry.termin_start);
  const end = timeLabel(entry.termin_ende);
  return start ? `${start}${end ? `–${end}` : ""} Uhr` : "—";
};
const bookingAmount = (received: number, planned: number) => received > 0
  ? eur(received)
  : planned > 0 ? `${eur(planned)} vorgemerkt` : eur(0);
type TravelLeg = { id: string; date: string; from: string; to: string; category: string; kilometres: number; startTime?: string; endTime?: string };
const HOME_TRAVEL_ADDRESS = "Tiefendoblstraße 24, 94508 Schöllnach";
const PAYMENT_METHODS = ["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"] as const;
function addPdfLogo(doc: jsPDF) {
  const x = doc.internal.pageSize.getWidth() - 154;
  doc.setFillColor(11, 11, 13);
  doc.roundedRect(x, 24, 28, 28, 5, 5, "F");
  doc.setFont("times", "italic");
  doc.setTextColor(212, 175, 122);
  doc.setFontSize(16);
  doc.text("V", x + 14, 43, { align: "center" });
  doc.setFont("times", "normal");
  doc.setFontSize(10);
  doc.text("LADY VANILLA ICE", x + 36, 42);
  doc.setTextColor(0, 0, 0);
}
const addDays = (date: string, days: number) => {
  const value = parseISO(date);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
};
const statusLabel: Record<CashBookEntry["status"], string> = { open: "Offen", completed: "Erledigt", cancelled: "Storniert", rescheduling: "Neuer Termin" };
const exemptionLabel: Record<DepositExemptionReason, string> = {
  regular_customer: "Keine Anzahlung – Stammkunde",
  trust: "Keine Anzahlung – Vertrauensbasis",
  exception: "Keine Anzahlung – Ausnahme",
  colleague_guarantees: "Keine Anzahlung – Kollegin bürgt",
  spontaneous: "Keine Anzahlung – Spontaner Termin",
};

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}

function KassenbuchPage() {
  const qc = useQueryClient();
  const list = useServerFn(listCashBookEntries);
  const listGifts = useServerFn(listCashbookGifts);
  const createGift = useServerFn(createCashbookGift);
  const removeGift = useServerFn(deleteCashbookGift);
  const listRestPayments = useServerFn(listBookingRestPaymentMethods);
  const listHiddenBookings = useServerFn(listHiddenCashbookBookings);
  const hideBooking = useServerFn(hideBookingFromCashbook);
  const create = useServerFn(createCashBookEntry);
  const updateManual = useServerFn(updateCashBookEntry);
  const createExpense = useServerFn(createStudioRentExpense);
  const createAdvertising = useServerFn(createAdvertisingExpense);
  const calculateDistances = useServerFn(calculateStudioDistances);
  const calculateLegs = useServerFn(calculateTravelLegs);
  const del = useServerFn(deleteCashBookEntry);
  const saveAccounting = useServerFn(updateBookingAccounting);
  const { data = [], isLoading, error } = useQuery({ queryKey: ["cashbook"], queryFn: () => list() });
  const { data: gifts = [], error: giftsError } = useQuery({ queryKey: ["cashbook-gifts"], queryFn: () => listGifts() });
  const { data: restPaymentMethods = {} } = useQuery({ queryKey: ["booking-rest-payment-methods"], queryFn: () => listRestPayments() });
  const { data: hiddenBookingIds = [] } = useQuery({ queryKey: ["cashbook-hidden-bookings"], queryFn: () => listHiddenBookings() });
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [studioFilter, setStudioFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<CashBookEntry | null>(null);
  const [studio, setStudio] = useState(""); const [datum, setDatum] = useState(today()); const [kunde, setKunde] = useState("");
  const [anzahlung, setAnzahlung] = useState("0"); const [anzahlungMethod, setAnzahlungMethod] = useState("Überweisung"); const [anzahlungDatum, setAnzahlungDatum] = useState(""); const [manualDepositReason, setManualDepositReason] = useState<DepositExemptionReason | "">(""); const [bar, setBar] = useState("0"); const [manualRestMethod, setManualRestMethod] = useState("Bar"); const [manualRestDate, setManualRestDate] = useState(""); const [notiz, setNotiz] = useState("");
  const [expenseStudio, setExpenseStudio] = useState(""); const [expenseDate, setExpenseDate] = useState(today());
  const [expenseAmount, setExpenseAmount] = useState(""); const [expenseMethod, setExpenseMethod] = useState(""); const [expenseNote, setExpenseNote] = useState("");
  const [giftName, setGiftName] = useState(""); const [giftDate, setGiftDate] = useState(today()); const [giftMethod, setGiftMethod] = useState("Überweisung"); const [giftAmount, setGiftAmount] = useState("");
  const [giftPurchaseDate, setGiftPurchaseDate] = useState(""); const [giftPurchaseItem, setGiftPurchaseItem] = useState(""); const [giftPurchaseAmount, setGiftPurchaseAmount] = useState(""); const [giftNote, setGiftNote] = useState(""); const [giftPhoto, setGiftPhoto] = useState<string | null>(null); const [giftPhotoInputKey, setGiftPhotoInputKey] = useState(0);
  const cashbookTabs = [
    { id: "uebersicht", label: "Übersicht" },
    { id: "offen", label: "Offen" },
    { id: "eintragen", label: "Eintragen" },
    { id: "einnahmen", label: "Einnahmen" },
    { id: "ausgaben", label: "Ausgaben" },
    { id: "fahrten", label: "Fahrtenbuch" },
    { id: "gifts", label: "Geschenke" },
  ];
  const [cashbookView, setCashbookView] = useAdminTab("kassenbuch", cashbookTabs, "uebersicht");
  useEffect(() => {
    // Schnell-Eintrag aus dem Admin-Bereich (…/kassenbuch?neu=…) öffnet direkt „Eintragen“.
    try { if (new URLSearchParams(window.location.search).get("neu")) setCashbookView("eintragen"); } catch { /* ignorieren */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const loadPrivateDestinations = useServerFn(listPrivateBookingDestinations);
  const [travelLogPending, setTravelLogPending] = useState(false);
  const [travelLegs, setTravelLegs] = useState<TravelLeg[]>([]);
  const [travelReady, setTravelReady] = useState(false);

  const [travelDate, setTravelDate] = useState(today());
  const [travelStartTime, setTravelStartTime] = useState("");
  const [travelEndTime, setTravelEndTime] = useState("");
  const [travelFrom, setTravelFrom] = useState("");
  const [travelTo, setTravelTo] = useState("");
  const [selectedTravelStudio, setSelectedTravelStudio] = useState("");
  const [travelCategory, setTravelCategory] = useState("Studio");
  const [travelSaving, setTravelSaving] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("lady-vanillaice-travel-legs-v1") || "[]");
      if (Array.isArray(saved)) setTravelLegs(saved.filter((leg: TravelLeg) => leg && typeof leg.date === "string" && typeof leg.from === "string" && typeof leg.to === "string" && Number.isFinite(leg.kilometres)));
    } catch { /* Ignore malformed local data. */ }

    setTravelReady(true);
  }, []);
  useEffect(() => {
    if (travelReady) window.localStorage.setItem("lady-vanillaice-travel-legs-v1", JSON.stringify(travelLegs));
  }, [travelLegs, travelReady]);
  async function addTravelLeg() {
    if (!travelDate || !travelFrom.trim() || !travelTo.trim()) { alert("Bitte Datum, Start- und Zieladresse eingeben."); return; }
    if (!travelStartTime || !travelEndTime) { alert("Bitte Abfahrts- und Ankunftszeit eingeben."); return; }
    if (travelEndTime <= travelStartTime) { alert("Die Ankunftszeit muss nach der Abfahrtszeit liegen. Bei Fahrten über Mitternacht bitte zwei Einträge erfassen."); return; }
    if (travelFrom.trim() === travelTo.trim()) { alert("Start und Ziel müssen unterschiedlich sein."); return; }
    setTravelSaving(true);
    try {
      const result = await calculateLegs({ data: { legs: [{ key: "manual", from: travelFrom.trim(), to: travelTo.trim() }] } });
      const kilometres = result.distances[0]?.kilometres;
      if (kilometres === undefined) throw new Error("Keine Fahrstrecke gefunden.");
      setTravelLegs(previous => [...previous, { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, date: travelDate, from: travelFrom.trim(), to: travelTo.trim(), category: travelCategory, kilometres, startTime: travelStartTime, endTime: travelEndTime }]);
      setTravelFrom(travelTo.trim());
      setTravelStartTime(travelEndTime);
      setTravelEndTime("");
      setTravelTo("");
    } catch (error) { alert(error instanceof Error ? error.message : "Kilometer konnten nicht berechnet werden."); }
    finally { setTravelSaving(false); }
  }
  const [cashDay, setCashDay] = useState(today());
  const [cashDayEnd, setCashDayEnd] = useState(today());
  const hiddenBookingSet = useMemo(() => new Set(hiddenBookingIds), [hiddenBookingIds]);

  const restMethodFor = (e: CashBookEntry) => {
    if (e.source !== "booking" || !e.booking_id) return e.restzahlung_method ?? null;
    return restPaymentMethods[e.booking_id] ?? e.restzahlung_method ?? (e.restbetrag_vorgemerkt > 0 ? "Bar" : null);
  };

  const filtered = useMemo(() => data.filter((e) => {
    if (e.source === "booking" && e.booking_id && hiddenBookingSet.has(e.booking_id) && e.status !== "rescheduling" && e.status !== "cancelled") return false;
    // Only actual received money belongs in the income ledger, irrespective of booking status.
    const hasPayment = e.entry_type === "expense" || (
      (e.anzahlung > 0 && Boolean(e.anzahlung_datum)) ||
      (e.bar > 0 && Boolean(e.bar_datum))
    );
    if (!hasPayment) return false;
    const matchesMonth = !month || (e.entry_type === "expense"
      ? Boolean((e.payment_date ?? e.termin_datum).startsWith(month))
      : Boolean((e.anzahlung > 0 && e.anzahlung_datum?.startsWith(month)) ||
        (e.bar > 0 && e.bar_datum?.startsWith(month))));
    const restMethod = e.source === "booking" && e.booking_id ? restPaymentMethods[e.booking_id] ?? (e.restbetrag_vorgemerkt > 0 ? "Bar" : null) : null;
    const haystack = `${e.kunde} ${e.studio} ${e.studio_address ?? ""} ${e.art} ${e.dauer ?? ""} ${e.expense_category ?? ""} ${e.payment_method ?? ""} ${e.anzahlung_method ?? ""} ${restMethod ?? ""}`.toLowerCase();
    const methodsForEntry = e.entry_type === "expense" ? [e.payment_method] : e.source === "booking" ? [e.anzahlung_method, restMethod] : [e.anzahlung_method];
    return matchesMonth && (!studioFilter || e.studio === studioFilter) && (!methodFilter || methodsForEntry.includes(methodFilter)) && (!statusFilter || e.status === statusFilter) && (!search || haystack.includes(search.toLowerCase()));
  }).sort((a, b) => {
    const dateOrder = (a.payment_date ?? a.termin_datum).localeCompare(b.payment_date ?? b.termin_datum);
    return dateOrder || (a.termin_start ?? "99:99").localeCompare(b.termin_start ?? "99:99");
  }), [data, month, studioFilter, methodFilter, statusFilter, search, restPaymentMethods, hiddenBookingSet]);

  const incomeEntries = filtered.filter(e => e.entry_type === "income");
  const activeIncomeEntries = incomeEntries.filter(e => e.status !== "completed" || (e.anzahlung_datum?.startsWith(month) && e.anzahlung > 0) || (e.bar_datum?.startsWith(month) && e.bar > 0));
  const completedIncomeEntries = incomeEntries.filter(e => e.status === "completed" && !activeIncomeEntries.includes(e));
  const receivedIncomeEntries = incomeEntries.filter(e => e.source === "manual" ? Boolean(e.payment_date?.startsWith(month) && e.gesamt > 0) : Boolean((e.anzahlung_datum?.startsWith(month) && e.anzahlung > 0) || (e.bar_datum?.startsWith(month) && e.bar > 0)));
  const expenseEntries = filtered.filter(e => e.entry_type === "expense");
  const totals = receivedIncomeEntries.reduce((a, e) => { const deposit = e.source === "manual" || e.anzahlung_datum?.startsWith(month) ? e.anzahlung : 0; const cash = e.source === "manual" || e.bar_datum?.startsWith(month) ? e.bar : 0; a.anzahlung += deposit; a.bar += cash; a.gesamt += deposit + cash; if (e.status === "cancelled") a.storno += deposit; return a; }, { anzahlung: 0, bar: 0, gesamt: 0, storno: 0 });
  const completedAppointments = new Set(data.filter(e => e.booking_id && e.status === "completed" && e.termin_datum.startsWith(month)).map(e => e.booking_id)).size;
  const giftIncomeForMonth = gifts.filter((gift: any) => gift.received_date?.startsWith(month)).reduce((sum: number, gift: any) => sum + Number(gift.amount || 0), 0);
  const giftExpensesForMonth = gifts.filter((gift: any) => gift.purchase_date?.startsWith(month)).reduce((sum: number, gift: any) => sum + Number(gift.purchase_amount || 0), 0);
  const totalExpenses = expenseEntries.reduce((sum, e) => sum + e.expense_amount, 0) + giftExpensesForMonth;
  const totalIncomeWithGifts = totals.gesamt + giftIncomeForMonth;
  const balance = totalIncomeWithGifts - totalExpenses;
  const totalNet = totals.gesamt / 1.19;
  const totalVat = totals.gesamt - totalNet;
  // Bargeld im gewählten Zeitraum (von–bis), mit Einzelposten zum Abgleich der Bankeinzahlung.
  // Restzahlungen, die schon vor dem Termin bar bezahlt wurden, werden extra markiert.
  const cashRangeEnd = cashDayEnd && cashDayEnd >= cashDay ? cashDayEnd : cashDay;
  const inCashRange = (d: string | null | undefined) => Boolean(d && d >= cashDay && d <= cashRangeEnd);
  const dailyCashItems = data.filter(e => e.entry_type === "income")
    .filter(e => !(e.source === "booking" && e.booking_id && hiddenBookingSet.has(e.booking_id)))
    .flatMap(e => {
      const items: { key: string; date: string; customer: string; kind: string; amount: number; prepaidFor: string | null }[] = [];
      if (inCashRange(e.anzahlung_datum) && e.anzahlung > 0 && e.anzahlung_method?.trim().toLowerCase() === "bar")
        items.push({ key: `${e.id}:anz`, date: e.anzahlung_datum!, customer: e.kunde, kind: "Anzahlung", amount: e.anzahlung, prepaidFor: null });
      if (inCashRange(e.bar_datum) && e.bar > 0 && restMethodFor(e)?.trim().toLowerCase() === "bar")
        items.push({ key: `${e.id}:rest`, date: e.bar_datum!, customer: e.kunde, kind: "Restzahlung", amount: e.bar, prepaidFor: e.source === "booking" && e.termin_datum > e.bar_datum! ? e.termin_datum : null });
      return items;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.customer.localeCompare(b.customer));
  const dailyCash = dailyCashItems.reduce((sum, item) => sum + item.amount, 0);
  const dailyCashPrepaid = dailyCashItems.filter(item => item.prepaidFor).reduce((sum, item) => sum + item.amount, 0);
  const studios = [...new Set(data.map(e => e.studio))].sort();
  const methods = [...new Set(data.flatMap(e => [e.anzahlung_method, e.restzahlung_method, e.payment_method, restMethodFor(e)]).filter(Boolean) as string[])].sort();
  const depositText = (e: CashBookEntry) => e.deposit_exemption_reason ? exemptionLabel[e.deposit_exemption_reason] : e.anzahlung_method ?? "—";
  const studioParts = (e: CashBookEntry) => {
    const rawStudio = e.studio.trim();
    const storedAddress = e.studio_address?.trim() ?? "";
    const commaIndex = rawStudio.indexOf(",");
    const studioName = commaIndex >= 0 ? rawStudio.slice(0, commaIndex).trim() : rawStudio;
    const addressFromStudio = commaIndex >= 0 ? rawStudio.slice(commaIndex + 1).trim() : "";
    return { studio: studioName, address: storedAddress || addressFromStudio };
  };
  const cleanTravelLocation = (value: string) => value.replace(/\s*[—–-]\s*(?:Raum|Room|Zimmer|Suite|VIP(?:\s+Lounge)?)\b.*$/iu, "").replace(/,\s*(?:Raum|Room|Zimmer|Suite|VIP(?:\s+Lounge)?)\b.*$/iu, "").trim();
  const travelStudios = [...new Map(data.filter(e => e.source === "booking").map(e => studioParts(e)).map(p => ({ studio: cleanTravelLocation(p.studio), address: cleanTravelLocation(p.address) })).filter(p => p.address).map(p => [`${p.studio.toLowerCase()}|${p.address.toLowerCase()}`, p])).values()].sort((a, b) => a.studio.localeCompare(b.studio));
  const selectedTravelStudioAddress = travelStudios.find(p => `${p.studio}| ${p.address}` === selectedTravelStudio)?.address ?? "";
  const studioText = (e: CashBookEntry) => {
    const parts = studioParts(e);
    return parts.address ? `${parts.studio}\n${parts.address}` : parts.studio;
  };
  const isFinancialSlave = (e: CashBookEntry) => e.source === "manual" && (e.studio === "Zahlsklave" || e.notiz === "Zahlsklave");
  const paymentLabel = (e: CashBookEntry) => isFinancialSlave(e) ? "Zahlsklave" : e.source === "booking" ? "Buchung" : "Manuelle Zahlung";
  const paymentMethodText = (e: CashBookEntry) => [e.anzahlung > 0 || e.anzahlung_vorgemerkt > 0 ? `Anz. ${depositText(e)}` : e.deposit_exemption_reason ? depositText(e) : null, e.bar > 0 || e.restbetrag_vorgemerkt > 0 ? `Rest ${restMethodFor(e) ?? "—"}` : null].filter(Boolean).join(" · ") || "—";
  const paymentDateText = (e: CashBookEntry) => [e.anzahlung_datum ? `Anz. ${dateLabel(e.anzahlung_datum)}` : null, e.bar_datum ? `Rest ${dateLabel(e.bar_datum)}` : null].filter(Boolean).join(" · ") || "—";
  const openBalance = (e: CashBookEntry) => Math.max(0, e.restbetrag_vorgemerkt - e.bar);
  const bookingAmountText = (e: CashBookEntry) => e.source === "booking" ? [`Anz. ${eur(e.anzahlung)}`, openBalance(e) > 0 ? `${eur(openBalance(e))} offen` : e.bar > 0 ? `Rest ${eur(e.bar)}` : null].filter(Boolean).join(" · ") : eur(e.gesamt);
  const monthAmount = (e: CashBookEntry) => (e.source === "manual" ? e.gesamt : (e.anzahlung_datum?.startsWith(month) ? e.anzahlung : 0) + (e.bar_datum?.startsWith(month) ? e.bar : 0));
  const rows = () => receivedIncomeEntries.map(e => {
    const parts = studioParts(e);
    return [paymentDateText(e), paymentLabel(e), eur(monthAmount(e)), paymentMethodText(e), e.kunde, dateLabel(e.termin_datum), appointmentTime(e), e.art, parts.studio, parts.address || "—", e.dauer ?? "—", statusLabel[e.status]];
  });

  const createMut = useMutation({ mutationFn: () => create({ data: { studio, datum, kunde, anzahlung: manualDepositReason ? 0 : Number(anzahlung.replace(",", ".")) || 0, anzahlung_method: manualDepositReason ? null : anzahlungMethod || null, anzahlung_datum: manualDepositReason ? null : anzahlungDatum || null, deposit_exemption_reason: manualDepositReason || null, bar: Number(bar.replace(",", ".")) || 0, restzahlung_method: Number(bar.replace(",", ".")) > 0 ? manualRestMethod || null : null, restzahlung_datum: Number(bar.replace(",", ".")) > 0 ? manualRestDate || null : null, notiz: notiz || null } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["cashbook"] }); setKunde(""); setAnzahlung("0"); setAnzahlungDatum(""); setManualDepositReason(""); setAnzahlungMethod("Überweisung"); setBar("0"); setManualRestMethod("Bar"); setManualRestDate(""); setNotiz(""); } });
  const expenseMut = useMutation({ mutationFn: () => createExpense({ data: { studio: expenseStudio, datum: expenseDate, betrag: Number(expenseAmount.replace(",", ".")), zahlungsart: expenseMethod, notiz: expenseNote || null } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["cashbook"] }); setExpenseAmount(""); setExpenseMethod(""); setExpenseNote(""); } });
  const deleteMut = useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["cashbook"] }) });
  const giftMut = useMutation({ mutationFn: () => createGift({ data: { name: giftName, received_date: giftDate, payment_method: giftMethod, amount: parseEuroAmount(giftAmount), purchase_date: giftPurchaseDate || null, purchase_item: giftPurchaseItem || null, purchase_amount: parseEuroAmount(giftPurchaseAmount), note: giftNote || null, photo_data_url: giftPhoto } }), onSuccess: async () => { setGiftPhoto(null); setGiftPhotoInputKey(key => key + 1); await qc.invalidateQueries({ queryKey: ["cashbook-gifts"] }); setGiftName(""); setGiftDate(today()); setGiftAmount(""); setGiftPurchaseDate(""); setGiftPurchaseItem(""); setGiftPurchaseAmount(""); setGiftNote(""); } });
  const deleteGiftMut = useMutation({ mutationFn: (id: string) => removeGift({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["cashbook-gifts"] }) });
  const hideBookingMut = useMutation({
    mutationFn: (booking_id: string) => hideBooking({ data: { booking_id } }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["cashbook-hidden-bookings"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["cashbook"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-bookings"], refetchType: "all" }),
        qc.invalidateQueries({ queryKey: ["admin-slots"], refetchType: "all" }),
      ]);
    },
    onError: (err) => alert(`Termin konnte nicht gelöscht werden: ${err instanceof Error ? err.message : String(err)}`),
  });

  function canExport() {
    if (isLoading) { alert("Das Kassenbuch wird noch geladen. Bitte kurz warten."); return false; }
    if (error) { alert(`Die Kassenbuchdaten konnten nicht geladen werden: ${(error as Error).message}`); return false; }
    if (!receivedIncomeEntries.length) { alert(`Für ${month || "den gewählten Zeitraum"} wurden keine Zahlungseingänge gefunden.`); return false; }
    return true;
  }

  async function exportPdf(mobile = false) {
    if (!canExport()) return false;
    type Receipt = { date: string; customer: string; kind: string; method: string; amount: number; appointment: string; status: CashBookEntry["status"] };
    const receipts: Receipt[] = [];
    for (const entry of filtered) {
      if (entry.entry_type !== "income") continue;
      const appointment = dateLabel(entry.termin_datum);
      if (entry.anzahlung > 0 && entry.anzahlung_datum?.startsWith(month))
        receipts.push({ date: entry.anzahlung_datum, customer: entry.kunde, kind: "Anzahlung", method: entry.anzahlung_method || "Nicht angegeben", amount: entry.anzahlung, appointment, status: entry.status });
      if (entry.bar > 0 && entry.bar_datum?.startsWith(month))
        receipts.push({ date: entry.bar_datum, customer: entry.kunde, kind: "Rest-/Vor-Ort-Zahlung", method: restMethodFor(entry) || "Nicht angegeben", amount: entry.bar, appointment, status: entry.status });
    }
    receipts.sort((a, b) => a.date.localeCompare(b.date) || a.customer.localeCompare(b.customer) || a.kind.localeCompare(b.kind));
    const monthGifts = gifts.filter((gift: any) => gift.received_date?.startsWith(month) || gift.purchase_date?.startsWith(month));
    if (!receipts.length && !monthGifts.length) { alert("Für diesen Monat sind keine Zahlungseingänge oder Geschenke vorhanden."); return false; }
    const giftIncome = monthGifts.filter((gift: any) => gift.received_date?.startsWith(month));
    const giftPurchases = monthGifts.filter((gift: any) => gift.purchase_date?.startsWith(month) && (Number(gift.purchase_amount || 0) > 0 || gift.purchase_item));
    const isCash = (method: string) => ["bar", "bargeld"].includes(method.trim().toLowerCase());
    const doc = new jsPDF({ orientation: mobile ? "portrait" : "landscape", unit: "pt", format: "a4" });
    const monthLabel = format(parseISO(month + "-01"), "LLLL yyyy", { locale: de });
    const sections = receipts.length ? [
      { title: "1. ALLE ZAHLUNGSEINGÄNGE", entries: receipts },
      { title: "2. BARZAHLUNGEN", entries: receipts.filter(e => isCash(e.method)) },
      { title: "3. ONLINE-ZAHLUNGEN (BANK, PAYPAL ETC.)", entries: receipts.filter(e => !isCash(e.method)) },
    ] : [];
    sections.forEach((section, index) => {
      if (index > 0) doc.addPage();
      addPdfLogo(doc);
      doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text("KASSENBUCH", 28, 40);
      doc.setFontSize(11); doc.text(monthLabel, 28, 58);
      doc.setFontSize(12); doc.text(section.title, 28, 80);
      const sum = section.entries.reduce((total, e) => total + e.amount, 0);
      autoTable(doc, {
        startY: 94,
        head: [["Zahlungseingang", "Kunde", "Vorgang", "Zahlungsart", "Termin am", "Status", "Betrag"]],
        body: section.entries.map(e => [dateLabel(e.date), e.customer, e.kind, e.method, e.appointment, statusLabel[e.status], eur(e.amount)]),
        foot: [["SUMME", "", "", "", "", "", eur(sum)]],
        styles: { fontSize: mobile ? 8 : 9, cellPadding: 5, overflow: "linebreak" },
        headStyles: { fillColor: [15, 15, 15] },
        footStyles: { fillColor: [239, 229, 207], textColor: 15 },
        columnStyles: { 6: { halign: "right" } },
        didDrawCell: (cell) => {
          if (cell.section !== "body" || cell.column.index !== 4) return;
          const receipt = section.entries[cell.row.index];
          if (!receipt || (receipt.status !== "cancelled" && receipt.status !== "rescheduling")) return;
          const { x, y, width, height } = cell.cell;
          doc.setDrawColor(90, 90, 90);
          doc.setLineWidth(0.7);
          doc.line(x + 4, y + height / 2, x + width - 4, y + height / 2);
        },
        margin: { left: 28, right: 28 },
      });
    });
    if (monthGifts.length) {
      if (sections.length) doc.addPage();
      addPdfLogo(doc);
      doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text("GESCHENKE & VERWENDUNG", 28, 40);
      doc.setFontSize(11); doc.text(monthLabel, 28, 58);
      doc.setFontSize(9); doc.text("Geldgeschenke sowie dokumentierte Käufe. Fotos bleiben im Admin-Kassenbuch gespeichert.", 28, 76);
      const giftRows = [
        ...giftIncome.map((gift: any) => [dateLabel(gift.received_date), gift.name, "Geldgeschenk", "Erhalten per " + gift.payment_method + (gift.note ? " · Notiz: " + gift.note : ""), eur(Number(gift.amount || 0))]),
        ...giftPurchases.map((gift: any) => [dateLabel(gift.purchase_date), gift.name, "Kauf / Ausgabe", (gift.purchase_item || "Kauf") + (gift.note ? " · Notiz: " + gift.note : ""), "− " + eur(Number(gift.purchase_amount || 0))]),
      ].sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[1]).localeCompare(String(b[1])));
      autoTable(doc, {
        startY: 92,
        head: [["Datum", "Name", "Vorgang", "Zahlungsweg / Verwendung / Notiz", "Betrag"]],
        body: giftRows.length ? giftRows : [["—", "Keine Geschenk-Einträge", "", "", ""]],
        foot: [["GESCHENKE EINGEGANGEN", "", "", "", eur(giftIncome.reduce((sum: number, gift: any) => sum + Number(gift.amount || 0), 0))],
          ["GESCHENKKÄUFE", "", "", "", "− " + eur(giftPurchases.reduce((sum: number, gift: any) => sum + Number(gift.purchase_amount || 0), 0))]],
        styles: { fontSize: mobile ? 7 : 8, cellPadding: 5, overflow: "linebreak" },
        headStyles: { fillColor: [15, 15, 15] },
        footStyles: { fillColor: [239, 229, 207], textColor: 15 },
        columnStyles: { 4: { halign: "right" } },
        margin: { left: 28, right: 28 },
      });
    }
    doc.save("kassenbuch-" + month + (mobile ? "-mobil" : "") + ".pdf");
    return true;
  }

  function exportCsv() {
    if (!canExport()) return;
    const head = ["Zahlungseingang", "Vorgang", "Betrag", "Zahlungsart", "Kunde", "Session am", "Uhrzeit von–bis", "Art", "Studio", "Adresse", "Dauer", "Status"];
    const raw = receivedIncomeEntries.map(e => {
      const parts = studioParts(e);
      return [e.payment_date ?? "", paymentLabel(e), e.gesamt.toFixed(2).replace(".", ","), paymentMethodText(e), e.kunde, e.termin_datum, appointmentTime(e), e.art, parts.studio, parts.address, e.dauer ?? "", statusLabel[e.status]];
    });
    const csv = [head, ...raw].map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(";")).join("\n");
    download(`kassenbuch-${month}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
  }

  // Monatsabschluss für den Steuerberater: Kassenbuch-PDF, Excel-Tabelle und Fahrtenbuch-PDF nacheinander.
  async function exportMonthPackage() {
    await exportPdf(false);
    await new Promise(resolve => setTimeout(resolve, 700));
    exportExcel();
    await new Promise(resolve => setTimeout(resolve, 700));
    await exportTravelLog();
  }
  function exportExcel() {
    if (!canExport()) return;
    const table = [["Zahlungseingang", "Vorgang", "Betrag", "Zahlungsart", "Kunde", "Session am", "Uhrzeit", "Art", "Studio", "Adresse", "Dauer", "Status"], ...rows()].map(r => `<tr>${r.map(v => `<td>${String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll("\n", "<br>")}</td>`).join("")}</tr>`).join("");
    download(`kassenbuch-${month}.xls`, `\uFEFF<html><head><meta charset="utf-8"></head><body><table>${table}</table></body></html>`, "application/vnd.ms-excel");
  }

  async function exportTravelLog() {
    setTravelLogPending(true);
    try {
      const cleanTravelText = (value: string) => value
        .replace(/\s*(?:—|–|-)\s*(?:Raum|Room)\b.*$/i, "")
        .replace(/\s*,\s*(?:Raum|Room)\b.*$/i, "")
        .trim();
      const cleanTravelStudio = (value: string) => value
        .replace(/\s*(?:—|–|-)\s*(?:Raum|Room|VIP(?:\s+Lounge)?)\b.*$/i, "")
        .trim();
      const clockMinutes = (value: string | null) => {
        const label = timeLabel(value);
        if (!label) return null;
        const [hours, minutes] = label.split(":").map(Number);
        return hours * 60 + minutes;
      };
      const clock = (minutes: number) => {
        const dayShift = Math.floor(minutes / 1440);
        const normalized = ((minutes % 1440) + 1440) % 1440;
        const label = `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
        if (dayShift > 0) return `${label} Uhr (+${dayShift} Tag${dayShift > 1 ? "e" : ""})`;
        if (dayShift < 0) return `${label} Uhr (${Math.abs(dayShift)} Tag vorher)`;
        return `${label} Uhr`;
      };
      const awayStart = (firstStart: number | null) => firstStart !== null && firstStart <= 12 * 60 ? firstStart - 3 * 60 : 10 * 60;
      const awayEnd = (lastEnd: number | null, lastStart: number | null) => (lastEnd ?? lastStart ?? 20 * 60) + 4 * 60;

      const appointmentMap = new Map<string, { date: string; studio: string; address: string; firstStart: number | null; lastStart: number | null; lastEnd: number | null }>();
      const travelEntries = data.filter(entry => entry.termin_datum.startsWith(month) && entry.source === "booking" && entry.status !== "cancelled");
      const privateDestinations = await loadPrivateDestinations({ data: { ids: [...new Set(travelEntries.flatMap(entry => entry.booking_id ? [entry.booking_id] : []))] } });
      for (const entry of travelEntries) {
        const privateDestination = entry.booking_id ? privateDestinations[entry.booking_id] : null;
        const parts = privateDestination ? { studio: privateDestination.name, address: privateDestination.address } : studioParts(entry);
        const studio = cleanTravelStudio(parts.studio);
        const address = cleanTravelText(parts.address);
        const key = `${entry.termin_datum}|${studio.toLowerCase()}|${address.toLowerCase()}`;
        const startMinutes = clockMinutes(entry.termin_start);
        const endMinutes = clockMinutes(entry.termin_ende);
        const existing = appointmentMap.get(key);
        if (!existing) {
          appointmentMap.set(key, { date: entry.termin_datum, studio, address, firstStart: startMinutes, lastStart: startMinutes, lastEnd: endMinutes });
        } else {
          if (startMinutes !== null && (existing.firstStart === null || startMinutes < existing.firstStart)) existing.firstStart = startMinutes;
          if (startMinutes !== null && (existing.lastStart === null || startMinutes > existing.lastStart)) existing.lastStart = startMinutes;
          if (endMinutes !== null && (existing.lastEnd === null || endMinutes > existing.lastEnd)) existing.lastEnd = endMinutes;
        }
      }
      const appointments = [...appointmentMap.values()].sort((a, b) => a.date.localeCompare(b.date) || a.studio.localeCompare(b.studio));
      // Group each date/address once: several bookings at the same studio must not interrupt an overnight stay.
      const distinctAppointments = [...new Map(appointments.map(entry => [`${entry.date}|${entry.address.trim().toLowerCase()}`, entry])).values()].sort((a, b) => a.date.localeCompare(b.date) || a.address.localeCompare(b.address));
      const missingAddress = appointments.find(entry => !entry.address);
      if (missingAddress) { alert(`Für ${missingAddress.studio} am ${dateLabel(missingAddress.date)} fehlt die Studio-Adresse. Bitte den Termin zuerst im Kassenbuch bearbeiten.`); return; }
      if (!appointments.length && !travelLegs.some(leg => leg.date.startsWith(month))) { alert("Für den gewählten Monat gibt es keine Fahrten."); return; }
      const distanceResult = appointments.length ? await calculateDistances({ data: { destinations: appointments.map(entry => ({ key: `${entry.studio}|${entry.address}`, address: entry.address })) } }) : { homeAddress: HOME_TRAVEL_ADDRESS, distances: [] };
      const kilometres = new Map(distanceResult.distances.map(entry => [entry.key, entry.kilometres]));
      const travelRows: Array<[string, string, string, string, string, string, number]> = [];
      for (let index = 0; index < distinctAppointments.length;) {
        const first = distinctAppointments[index]; let lastIndex = index;
        while (lastIndex + 1 < distinctAppointments.length && distinctAppointments[lastIndex + 1].date === addDays(distinctAppointments[lastIndex].date, 1) && distinctAppointments[lastIndex + 1].address.trim().toLowerCase() === first.address.trim().toLowerCase()) lastIndex += 1;
        const km = kilometres.get(`${first.studio}|${first.address}`) ?? 0;
        if (lastIndex === index) {
          const period = `${clock(awayStart(first.firstStart))} – ${clock(awayEnd(first.lastEnd, first.lastStart))}`;
          travelRows.push([dateLabel(first.date), period, `${distanceResult.homeAddress} - ${first.address} - ${distanceResult.homeAddress}`, first.studio, first.address, "Hin- und Rückfahrt", km * 2]);
        } else {
          const last = distinctAppointments[lastIndex];
          travelRows.push([dateLabel(first.date), `${clock(awayStart(first.firstStart))} – Übernachtung vor Ort`, `${distanceResult.homeAddress} - ${first.address}`, first.studio, first.address, "Hinfahrt, Übernachtung vor Ort", km]);
          travelRows.push([dateLabel(last.date), `Übernachtung vor Ort – ${clock(awayEnd(last.lastEnd, last.lastStart))}`, `${last.address} - ${distanceResult.homeAddress}`, last.studio, last.address, "Rückfahrt nach mehrtägigem Aufenthalt", km]);
        }
        index = lastIndex + 1;
      }
      for (const leg of travelLegs.filter(leg => leg.date.startsWith(month))) {
        travelRows.push([dateLabel(leg.date), leg.startTime && leg.endTime ? `${leg.startTime} – ${leg.endTime} Uhr` : "Zeit nicht erfasst", `${leg.from} - ${leg.to}`, leg.category, leg.to, "Bestätigte Fahrt", leg.kilometres]);
      }
      travelRows.sort((a, b) => a[0].split(".").reverse().join("-").localeCompare(b[0].split(".").reverse().join("-") ) || a[1].localeCompare(b[1]));
      const totalKm = travelRows.reduce((sum, row) => sum + row[6], 0);
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" }); addPdfLogo(doc);
      const monthLabel = format(parseISO(`${month}-01`), "LLLL yyyy", { locale: de });
      doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("FAHRTENBUCH", 28, 40); doc.setFontSize(11); doc.text(monthLabel, 28, 58); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text(`Ausgangspunkt: ${distanceResult.homeAddress}`, 28, 74);
      autoTable(doc, { startY: 90, head: [["Datum", "Von–bis", "Fahrtstrecke", "Studio", "Adresse", "Anlass / Art der Fahrt", "Kilometer"]], body: travelRows.map(row => [row[0], row[1], row[2], row[3], row[4], row[5], `${row[6]} km`]), foot: [["SUMME", "", "", "", "", "", `${totalKm} km`]], styles: { fontSize: 7.2, cellPadding: 4, overflow: "linebreak" }, columnStyles: { 0: { cellWidth: 58 }, 1: { cellWidth: 120 }, 2: { cellWidth: 215 }, 3: { cellWidth: 75 }, 4: { cellWidth: 145 }, 5: { cellWidth: 125 }, 6: { cellWidth: 58, halign: "right" } }, headStyles: { fillColor: [15, 15, 15] }, footStyles: { fillColor: [239, 229, 207], textColor: 15, fontStyle: "bold" } });
      const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;
      doc.setFontSize(8); doc.text("Zeitregel: bei Terminen ab 12 Uhr Abfahrt 10:00 Uhr, sonst 3 Stunden vor dem ersten Termin; Rückkehr ca. 4 Stunden nach dem letzten Termin.", 28, Math.min(finalY + 24, 560)); doc.save(`fahrtenbuch-${month}.pdf`);
    } catch (error) { alert(error instanceof Error ? error.message : "Das Fahrtenbuch konnte nicht erstellt werden."); }
    finally { setTravelLogPending(false); }
  }

  const incomeActions = (e: CashBookEntry) => e.source === "booking" ? (
    <div className="flex items-center gap-3">
      <button onClick={() => setEditing(e)} className="text-champagne text-xs uppercase">Bearbeiten</button>
      <button onClick={() => e.booking_id && confirm("Termin und Kassenbucheintrag endgültig löschen? Der Zeitraum wird wieder freigegeben.") && hideBookingMut.mutate(e.booking_id)} aria-label="Termin löschen" title="Termin löschen"><Trash2 size={15} /></button>
    </div>
  ) : (
    <div className="flex items-center gap-3">
      <button onClick={() => setEditing(e)} className="text-champagne text-xs uppercase">Bearbeiten</button>
      <button onClick={() => confirm("Löschen?") && deleteMut.mutate(e.id)} aria-label="Löschen"><Trash2 size={15} /></button>
    </div>
  );

  return <>
    <PageHeader eyebrow="Admin" title={<em className="font-script gold-text not-italic">Kassenbuch</em>} />
    <section className="py-8 md:py-12"><div data-cashbook-tab={cashbookView} className="container-luxe max-w-[1500px] space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-vanilla/60 hover:text-champagne"><ArrowLeft size={14} /> Zurück zum Admin</Link>
      <AdminTabBar tabs={cashbookTabs} active={cashbookView} onChange={setCashbookView} />
      <style>{`.cashbook-filters .luxe-input{padding:.45rem .6rem;font-size:.85rem}.cashbook-filters label,.cashbook-filters .eyebrow{font-size:.55rem}.cashbook-exports .export-btn{padding:.5rem .4rem;white-space:nowrap}[data-cashbook-tab]:not([data-cashbook-tab="eintragen"]) .cashbook-organizer{display:none}[data-cashbook-tab]:not([data-cashbook-tab="ausgaben"]) > .border-bordeaux\\/40{display:none}`}</style>
      {cashbookView !== "gifts" ? <>
      {error && <div className="border border-bordeaux bg-bordeaux/10 p-4 text-bordeaux">Kassenbuchdaten konnten nicht geladen werden: {(error as Error).message}</div>}
      {cashbookView === "uebersicht" && <>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3"><Stat label="Anzahlungen" value={eur(totals.anzahlung)} /><Stat label="Restzahlung" value={eur(totals.bar)} /><Stat label="Geschenke" value={eur(giftIncomeForMonth)} /><Stat label="Ausgaben inkl. Geschenkkäufe" value={eur(totalExpenses)} /><Stat label="Saldo" value={eur(balance)} gold /><Stat label="Erledigte Termine" value={String(completedAppointments)} /></div>
      <div className="bg-card border border-champagne/30 p-3">
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
          <label className="block"><span className="block text-[0.55rem] uppercase tracking-[0.14em] text-vanilla/50 mb-1">Bar erhalten von</span><input type="date" value={cashDay} onChange={e => { setCashDay(e.target.value); if (!cashDayEnd || cashDayEnd < e.target.value) setCashDayEnd(e.target.value); }} className="luxe-input !py-2 text-sm" /></label>
          <label className="block"><span className="block text-[0.55rem] uppercase tracking-[0.14em] text-vanilla/50 mb-1">bis</span><input type="date" value={cashRangeEnd} min={cashDay} onChange={e => setCashDayEnd(e.target.value)} className="luxe-input !py-2 text-sm" /></label>
          <strong className="text-right text-xl text-champagne whitespace-nowrap pb-1">{eur(dailyCash)}</strong>
        </div>
        {dailyCashPrepaid > 0 && <p className="mt-2 text-xs text-champagne">Davon {eur(dailyCashPrepaid)} vorab bezahlt für spätere Termine. Ohne diese: {eur(dailyCash - dailyCashPrepaid)}.</p>}
        <details className="mt-2">
          <summary className="cursor-pointer text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/60">Einzelposten anzeigen ({dailyCashItems.length})</summary>
          <div className="mt-2 border-t border-champagne/15 pt-2 space-y-1 text-sm">
            {dailyCashItems.length === 0 && <p className="text-vanilla/50">Kein Bargeld in diesem Zeitraum.</p>}
            {dailyCashItems.map(item => <div key={item.key} className="flex justify-between gap-3"><span className="text-vanilla/80">{dateLabel(item.date)} · {item.customer} · {item.kind}{item.prepaidFor && <span className="text-champagne"> · vorab für Termin {dateLabel(item.prepaidFor)}</span>}</span><span className="whitespace-nowrap">{eur(item.amount)}</span></div>)}
          </div>
        </details>
      </div>
      </>}
      {cashbookView !== "eintragen" && cashbookView !== "offen" && (
      <div className="bg-card border border-champagne/20 p-4 space-y-4">
        <div className="cashbook-filters grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 items-end">
          <Field label="Monat"><input type="month" value={month} onChange={e => setMonth(e.target.value)} className="luxe-input" /></Field>
          <Field label="Studio"><select value={studioFilter} onChange={e => setStudioFilter(e.target.value)} className="luxe-input"><option value="">Alle</option>{studios.map(v => <option key={v}>{v}</option>)}</select></Field>
          <Field label="Zahlungsart"><select value={methodFilter} onChange={e => setMethodFilter(e.target.value)} className="luxe-input"><option value="">Alle</option>{methods.map(v => <option key={v}>{v}</option>)}</select></Field>
          <Field label="Status"><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="luxe-input"><option value="">Alle</option><option value="open">Offen</option><option value="completed">Erledigt</option><option value="cancelled">Storniert</option><option value="rescheduling">Neuer Termin</option></select></Field>
          <div className="col-span-2 md:col-span-2 xl:col-span-2"><Field label="Suchen"><div className="relative"><Search size={14} className="absolute left-3 top-3 text-vanilla/40" /><input value={search} onChange={e => setSearch(e.target.value)} className="luxe-input pl-9" /></div></Field></div>
        </div>
        <div className="cashbook-exports border-t border-champagne/15 pt-3 space-y-2">
          <button onClick={exportMonthPackage} className="export-btn !w-full !justify-center !border-champagne !bg-champagne/10"><FileDown size={14} /> Monatsabschluss · alle Dateien</button>
          <details>
            <summary className="cursor-pointer text-[0.6rem] uppercase tracking-[0.16em] text-vanilla/50">Einzelne Dateien</summary>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button onClick={() => exportPdf(false)} className="export-btn !justify-center"><FileDown size={13} /> PDF</button>
              <button onClick={() => exportPdf(true)} className="export-btn !justify-center"><Smartphone size={13} /> Handy</button>
              <button onClick={exportTravelLog} disabled={travelLogPending} className="export-btn !justify-center"><Car size={13} /> {travelLogPending ? "…" : "Fahrten"}</button>
              <button onClick={exportCsv} className="export-btn !justify-center"><FileSpreadsheet size={13} /> CSV</button>
              <button onClick={exportExcel} className="export-btn !justify-center"><FileSpreadsheet size={13} /> Excel</button>
            </div>
          </details>
        </div>
      </div>
      )}
      {cashbookView === "fahrten" && (
      <div className="bg-card border border-champagne/20 p-4 space-y-4">
        <h2 className="eyebrow">Fahrtenbuch – Fahrt hinzufügen</h2>
        <p className="text-xs text-vanilla/60">Start und Ziel frei wählen. Nach dem Speichern wird die Zieladresse als Start der nächsten Fahrt vorgeschlagen. Unterkünfte für jede Reise neu eingeben. Die Kilometer werden anhand der Straßenroute berechnet.</p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          <Field label="Fahrtdatum"><input type="date" className="luxe-input" value={travelDate} onChange={e => setTravelDate(e.target.value)} /></Field>
          <Field label="Uhrzeit von"><input type="time" required className="luxe-input" value={travelStartTime} onChange={e => setTravelStartTime(e.target.value)} /></Field>
          <Field label="Uhrzeit bis"><input type="time" required className="luxe-input" value={travelEndTime} onChange={e => setTravelEndTime(e.target.value)} /></Field>
          <Field label="Von – Adresse"><input className="luxe-input" value={travelFrom} onChange={e => setTravelFrom(e.target.value)} /></Field>
          <Field label="Nach – Adresse"><input className="luxe-input" value={travelTo} onChange={e => setTravelTo(e.target.value)} /></Field>
          <Field label="Ziel / Anlass"><select className="luxe-input" value={travelCategory} onChange={e => setTravelCategory(e.target.value)}><option>Studio</option><option>Hotel/Airbnb</option><option>Content-Wohnung</option><option>Heimfahrt</option><option>Sonstiges</option></select></Field>
          <button type="button" className="btn-gold" disabled={travelSaving} onClick={addTravelLeg}><Plus size={14} /> {travelSaving ? "Berechne…" : "Fahrt berechnen & speichern"}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="export-btn" onClick={() => setTravelFrom(HOME_TRAVEL_ADDRESS)}>Von Zuhause</button>
          <button type="button" className="export-btn" onClick={() => setTravelTo(HOME_TRAVEL_ADDRESS)}>Nach Hause</button>
          <select aria-label="Studio für Fahrten auswählen" className="luxe-input max-w-xs" value={selectedTravelStudio} onChange={e => setSelectedTravelStudio(e.target.value)}>
            <option value="">Studio auswählen</option>
            {travelStudios.map(p => <option key={`${p.studio}| ${p.address}`} value={`${p.studio}| ${p.address}`}>{p.studio} – {p.address}</option>)}
          </select>
          <button type="button" className="export-btn" disabled={!selectedTravelStudioAddress} onClick={() => setTravelFrom(selectedTravelStudioAddress)}>Von Studio</button>
          <button type="button" className="export-btn" disabled={!selectedTravelStudioAddress} onClick={() => { setTravelTo(selectedTravelStudioAddress); setTravelCategory("Studio"); }}>Nach Studio</button>
          {travelLegs.length > 0 && <button type="button" className="export-btn" onClick={() => setTravelFrom(travelLegs[travelLegs.length - 1].to)}>Weiter vom letzten Ziel</button>}
        </div>
        {travelLegs.filter(leg => leg.date.startsWith(month)).map(leg => <div key={leg.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-champagne/15 py-2 text-sm"><span>{dateLabel(leg.date)} · {leg.startTime && leg.endTime ? `${leg.startTime}–${leg.endTime} Uhr · ` : ""}{leg.from} → {leg.to} · {leg.category} · <strong>{leg.kilometres} km</strong></span><button type="button" aria-label="Fahrt löschen" onClick={() => setTravelLegs(previous => previous.filter(item => item.id !== leg.id))}><Trash2 size={15} /></button></div>)}
        <p className="text-xs text-vanilla/50">Manuelle Fahrten werden in diesem Browser gespeichert und im Fahrtenbuch-PDF berücksichtigt. Auf anderen Geräten sind sie nicht automatisch verfügbar. Bitte tatsächliche Fahrten vor dem Speichern prüfen.</p>
      </div>
      )}
      <FinancialSlaveEntryForm />
      <form onSubmit={e => { e.preventDefault(); createMut.mutate(); }} className="bg-card border border-champagne/20 p-4 space-y-4"><h2 className="eyebrow">Manueller Eintrag</h2><div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3"><Field label="Datum"><input required type="date" value={datum} onChange={e => setDatum(e.target.value)} className="luxe-input" /></Field><Field label="Kunde"><input required value={kunde} onChange={e => setKunde(e.target.value)} className="luxe-input" /></Field><Field label="Studio"><input required value={studio} onChange={e => setStudio(e.target.value)} className="luxe-input" /></Field><Field label="Anzahlungsregel"><select value={manualDepositReason} onChange={e => { const v = e.target.value as DepositExemptionReason | ""; setManualDepositReason(v); if (v) { setAnzahlung("0"); setAnzahlungDatum(""); } }} className="luxe-input"><option value="">Normale Anzahlung</option><option value="regular_customer">Keine Anzahlung – Stammkunde</option><option value="trust">Keine Anzahlung – Vertrauensbasis</option><option value="exception">Keine Anzahlung – Ausnahme</option><option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option><option value="spontaneous">Keine Anzahlung – Spontaner Termin</option></select></Field><Field label="Anzahlung Betrag (€)"><input disabled={Boolean(manualDepositReason)} value={anzahlung} onChange={e => setAnzahlung(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Anzahlung erhalten am"><input disabled={Boolean(manualDepositReason)} type="date" value={anzahlungDatum} onChange={e => setAnzahlungDatum(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Anzahlungsmethode"><select disabled={Boolean(manualDepositReason)} value={anzahlungMethod} onChange={e => setAnzahlungMethod(e.target.value)} className="luxe-input disabled:opacity-40">{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Restzahlung Betrag (€)"><input value={bar} onChange={e => setBar(e.target.value)} className="luxe-input" /></Field><Field label="Restzahlung erhalten am"><input type="date" value={manualRestDate} onChange={e => setManualRestDate(e.target.value)} className="luxe-input" /></Field><Field label="Restzahlung Zahlungsart"><select value={manualRestMethod} onChange={e => setManualRestMethod(e.target.value)} className="luxe-input">{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><div className="md:col-span-2"><Field label="Notiz"><input value={notiz} onChange={e => setNotiz(e.target.value)} className="luxe-input" /></Field></div></div><button className="btn-gold inline-flex gap-2"><Plus size={15} /> Eintrag speichern</button></form>
      <form onSubmit={e => { e.preventDefault(); expenseMut.mutate(); }} className="bg-card border border-bordeaux/50 p-4 space-y-4"><h2 className="eyebrow text-champagne">Ausgabe – Studiomiete</h2><div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3"><Field label="Datum"><input required type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)} className="luxe-input" /></Field><Field label="Studio"><input required value={expenseStudio} onChange={e => setExpenseStudio(e.target.value)} placeholder="z. B. Studio60" className="luxe-input" /></Field><Field label="Betrag (€)"><input required inputMode="decimal" value={expenseAmount} onChange={e => setExpenseAmount(e.target.value)} className="luxe-input" /></Field><Field label="Bezahlt mit"><input required value={expenseMethod} onChange={e => setExpenseMethod(e.target.value)} placeholder="Bar, Karte, Überweisung …" className="luxe-input" /></Field><div className="md:col-span-4"><Field label="Notiz (optional)"><input value={expenseNote} onChange={e => setExpenseNote(e.target.value)} className="luxe-input" /></Field></div></div><button disabled={expenseMut.isPending} className="btn-gold inline-flex gap-2"><Plus size={15} />{expenseMut.isPending ? "Speichere…" : "Studiomiete speichern"}</button>{expenseMut.error && <p className="text-sm text-bordeaux">{(expenseMut.error as Error).message}</p>}</form>
      {expenseEntries.length > 0 && <div className="bg-card border border-bordeaux/40 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-[10px] uppercase text-vanilla/50">{["Datum", "Ausgabe", "Studio", "Zahlungsart", "Notiz", "Betrag", ""].map(h => <th key={h} className="p-3 text-left">{h}</th>)}</tr></thead><tbody>{expenseEntries.map(e => <tr key={e.id} className="border-t border-champagne/10"><td className="p-3">{dateLabel(e.termin_datum)}</td><td className="p-3">Studiomiete</td><td className="p-3">{e.studio}</td><td className="p-3">{e.payment_method}</td><td className="p-3 whitespace-pre-wrap max-w-xs break-words">{e.notiz?.trim() || "—"}</td><td className="p-3 text-bordeaux">− {eur(e.expense_amount)}</td><td className="p-3"><button onClick={() => confirm("Ausgabe löschen?") && deleteMut.mutate(e.id)}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>}
      {cashbookView === "eintragen" && (() => {
        // Alles, was von Hand eingetragen wurde (Einnahmen + Ausgaben), für den gewählten Monat.
        const monthEntries = data
          .filter(e => e.source === "manual" && e.termin_datum?.startsWith(month))
          .sort((a, b) => b.termin_datum.localeCompare(a.termin_datum));
        const incomeSum = monthEntries.filter(e => e.entry_type === "income").reduce((acc, e) => acc + (Number(e.gesamt) || 0), 0);
        const expenseSum = monthEntries.filter(e => e.entry_type === "expense").reduce((acc, e) => acc + (Number(e.expense_amount) || 0), 0);
        return <section className="month-entry-list bg-card border border-champagne/20 p-4 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="eyebrow">Meine Einträge im Monat</h2><p className="text-xs text-vanilla/55 mt-1">{monthEntries.length} {monthEntries.length === 1 ? "Eintrag" : "Einträge"} · Einnahmen {eur(incomeSum)} · Ausgaben {eur(expenseSum)}</p></div>
            <label className="block w-full sm:w-48"><span className="block text-[10px] uppercase tracking-[.2em] text-vanilla/55 mb-1">Monat</span><input type="month" value={month} onChange={e => setMonth(e.target.value)} className="luxe-input" /></label>
          </div>
          {isLoading ? <p className="text-sm text-vanilla/55">Lade…</p> : monthEntries.length === 0 ? <p className="text-sm text-vanilla/55">In diesem Monat noch nichts eingetragen.</p> : <div className="divide-y divide-champagne/10 border-t border-champagne/10">
            {monthEntries.map(e => {
              const isExpense = e.entry_type === "expense";
              const kind = isExpense ? (e.expense_category === "advertising" ? "Werbung" : e.expense_category === "studio_rent" ? "Studiomiete" : e.art || "Ausgabe") : (paymentLabel(e) === "Manuelle Zahlung" ? (e.studio?.trim() || "Manuelle Zahlung") : paymentLabel(e));
              const who = isExpense ? e.studio : e.kunde;
              const method = isExpense ? e.payment_method : paymentMethodText(e);
              return <div key={e.id} className="py-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm"><span className={isExpense ? "text-bordeaux" : "text-champagne"}>{isExpense ? "Ausgabe" : "Einnahme"}</span> · {kind}</div>
                  <div className="font-medium break-words">{who || "—"}</div>
                  <div className="text-xs text-vanilla/55">{dateLabel(e.termin_datum)}{method ? ` · ${method}` : ""}{e.dauer?.trim() ? ` · ${e.dauer.trim()}` : ""}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`whitespace-nowrap ${isExpense ? "text-bordeaux" : "text-champagne"}`}>{isExpense ? `− ${eur(e.expense_amount)}` : eur(e.gesamt)}</span>
                  {isExpense ? <button onClick={() => confirm("Ausgabe löschen?") && deleteMut.mutate(e.id)} aria-label="Ausgabe löschen"><Trash2 size={15} /></button> : incomeActions(e)}
                </div>
              </div>;
            })}
          </div>}
        </section>;
      })()}
      {cashbookView === "offen" && (() => {
        const todayKey = today();
        const openEntries = data
          // Nur feste (bestätigte) Termine – nicht „Neuer Termin“, Anfragen, Abgesagte oder „wartet auf Anzahlung“.
          .filter(e => e.entry_type === "income" && e.source === "booking" && e.booking_status === "confirmed" && e.status !== "cancelled" && e.status !== "rescheduling" && openBalance(e) > 0)
          .sort((a, b) => a.termin_datum.localeCompare(b.termin_datum));
        const overdue = openEntries.filter(e => e.termin_datum <= todayKey);
        const upcoming = openEntries.filter(e => e.termin_datum > todayKey);
        const sum = (list: CashBookEntry[]) => list.reduce((acc, e) => acc + openBalance(e), 0);
        const card = (e: CashBookEntry, late: boolean) => <article key={e.id} className={`bg-card border p-4 flex flex-wrap items-center justify-between gap-3 ${late ? "border-bordeaux/60" : "border-champagne/20"}`}>
          <div className="min-w-0"><strong>{e.kunde}</strong><div className="text-xs text-vanilla/60">{dateLabel(e.termin_datum)} · {appointmentTime(e)} · {e.art}</div><div className="text-xs text-vanilla/50">{studioParts(e).studio} · Rest per {restMethodFor(e) ?? "—"}</div></div>
          <div className="flex items-center gap-3"><span className={`text-lg ${late ? "text-bordeaux" : "text-champagne"}`}>{eur(openBalance(e))}</span><button onClick={() => setEditing(e)} className="btn-gold !py-2 !px-3 text-xs">Bezahlt eintragen</button></div>
        </article>;
        return <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3"><Stat label="Offen – Termin vorbei" value={eur(sum(overdue))} /><Stat label="Offen – kommende Termine" value={eur(sum(upcoming))} gold /></div>
          <p className="text-xs text-vanilla/55">Alle Monate. Tippe auf „Bezahlt eintragen“, um Betrag, Datum und Zahlungsart der Restzahlung zu speichern.</p>
          <div className="space-y-3"><h2 className="eyebrow text-bordeaux">Termin vorbei – Rest noch offen ({overdue.length})</h2>{overdue.length ? overdue.map(e => card(e, true)) : <p className="text-sm text-vanilla/50">Nichts offen. 👍</p>}</div>
          <div className="space-y-3"><h2 className="eyebrow text-champagne">Kommende Termine ({upcoming.length})</h2>{upcoming.length ? upcoming.map(e => card(e, false)) : <p className="text-sm text-vanilla/50">Keine kommenden Termine mit offenem Rest.</p>}</div>
        </div>;
      })()}
      {cashbookView === "einnahmen" && <>
      <div className="md:hidden space-y-3">{isLoading ? <div>Lade…</div> : error ? <div className="text-bordeaux">Fehler beim Laden</div> : activeIncomeEntries.map(e => <article key={e.id} className="bg-card border border-champagne/20 p-4 space-y-2"><div className="flex justify-between gap-3"><div><strong>{e.kunde}</strong><div className="text-xs text-champagne">{paymentDateText(e)}</div></div><span className="text-champagne text-right">{bookingAmountText(e)}</span></div><div className="text-xs text-vanilla/55">Session: <span className={(e.status === "rescheduling" || e.status === "cancelled") ? "line-through opacity-60" : undefined}>{dateLabel(e.termin_datum)} · {appointmentTime(e)}</span> · {e.art}</div><div className="text-sm">{studioParts(e).studio}</div>{studioParts(e).address && <div className="text-xs text-vanilla/55">{studioParts(e).address}</div>}<div className="text-xs">Zahlungsart: {paymentMethodText(e)}</div><div className="flex justify-between"><span className={`status-${e.status}`}>{statusLabel[e.status]}</span>{incomeActions(e)}</div></article>)}</div>
      <div className="hidden md:block bg-card border border-champagne/20 overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-sm min-w-[1250px]"><thead><tr className="text-[10px] uppercase text-vanilla/50">{["Zahlungseingang", "Vorgang", "Anzahlung / Restbetrag", "Zahlungsart", "Kunde", "Session am", "Uhrzeit", "Art", "Studio / Adresse", "Dauer", "Status", ""].map(h => <th key={h} className="p-3 text-left">{h}</th>)}</tr></thead><tbody>{activeIncomeEntries.map(e => <tr key={e.id} className="border-t border-champagne/10"><td className="p-3">{paymentDateText(e)}</td><td className="p-3">{paymentLabel(e)}</td><td className="p-3 text-champagne">{bookingAmountText(e)}</td><td className="p-3">{paymentMethodText(e)}</td><td className="p-3 font-medium">{e.kunde}</td><td className={(e.status === "rescheduling" || e.status === "cancelled") ? "p-3 line-through opacity-60" : "p-3"}>{dateLabel(e.termin_datum)}</td><td className={(e.status === "rescheduling" || e.status === "cancelled") ? "p-3 line-through opacity-60" : "p-3"}>{appointmentTime(e)}</td><td className="p-3">{e.art}</td><td className="p-3"><div>{studioParts(e).studio}</div>{studioParts(e).address && <div className="text-xs text-vanilla/50 mt-1">{studioParts(e).address}</div>}</td><td className="p-3">{e.dauer ?? "—"}</td><td className="p-3"><span className={`status-${e.status}`}>{statusLabel[e.status]}</span></td><td className="p-3">{incomeActions(e)}</td></tr>)}</tbody></table></div></div>
      {completedIncomeEntries.length > 0 && (
        <details className="bg-card border border-champagne/20">
          <summary className="cursor-pointer px-4 py-4 text-sm uppercase tracking-[0.16em] text-champagne hover:bg-champagne/5">
            Vergangene Termine ohne Zahlung im gewählten Monat ({completedIncomeEntries.length})
          </summary>
          <div className="border-t border-champagne/15">
            <div className="md:hidden space-y-3 p-3">
              {completedIncomeEntries.map(e => <article key={e.id} className="bg-anthracite/20 border border-champagne/15 p-4 space-y-2"><div className="flex justify-between gap-3"><div><strong>{e.kunde}</strong><div className="text-xs text-champagne">{paymentDateText(e)}</div></div><span className="text-champagne text-right">{bookingAmountText(e)}</span></div><div className="text-xs text-vanilla/55">Session: <span className={(e.status === "rescheduling" || e.status === "cancelled") ? "line-through opacity-60" : undefined}>{dateLabel(e.termin_datum)} · {appointmentTime(e)}</span> · {e.art}</div><div className="text-sm">{studioParts(e).studio}</div>{studioParts(e).address && <div className="text-xs text-vanilla/55">{studioParts(e).address}</div>}<div className="text-xs">Zahlungsart: {paymentMethodText(e)}</div><div className="flex justify-between"><span className={`status-${e.status}`}>{statusLabel[e.status]}</span>{incomeActions(e)}</div></article>)}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm min-w-[1250px]"><thead><tr className="text-[10px] uppercase text-vanilla/50">{["Zahlungseingang", "Vorgang", "Anzahlung / Restbetrag", "Zahlungsart", "Kunde", "Session am", "Uhrzeit", "Art", "Studio / Adresse", "Dauer", "Status", ""].map(h => <th key={h} className="p-3 text-left">{h}</th>)}</tr></thead><tbody>{completedIncomeEntries.map(e => <tr key={e.id} className="border-t border-champagne/10"><td className="p-3">{paymentDateText(e)}</td><td className="p-3">{paymentLabel(e)}</td><td className="p-3 text-champagne">{bookingAmountText(e)}</td><td className="p-3">{paymentMethodText(e)}</td><td className="p-3 font-medium">{e.kunde}</td><td className={(e.status === "rescheduling" || e.status === "cancelled") ? "p-3 line-through opacity-60" : "p-3"}>{dateLabel(e.termin_datum)}</td><td className={(e.status === "rescheduling" || e.status === "cancelled") ? "p-3 line-through opacity-60" : "p-3"}>{appointmentTime(e)}</td><td className="p-3">{e.art}</td><td className="p-3"><div>{studioParts(e).studio}</div>{studioParts(e).address && <div className="text-xs text-vanilla/50 mt-1">{studioParts(e).address}</div>}</td><td className="p-3">{e.dauer ?? "—"}</td><td className="p-3"><span className={`status-${e.status}`}>{statusLabel[e.status]}</span></td><td className="p-3">{incomeActions(e)}</td></tr>)}</tbody></table>
            </div>
          </div>
        </details>
      )}
      </>}
      {cashbookView === "uebersicht" && <div className="border border-champagne/30 bg-card p-4"><div className="eyebrow text-champagne mb-3">Gesamtsumme</div><div className="grid sm:grid-cols-3 gap-3"><Stat label="Einnahmen inkl. Geschenke" value={eur(totalIncomeWithGifts)} gold /><Stat label="Ausgaben inkl. Geschenkkäufe" value={eur(totalExpenses)} /><Stat label="Saldo nach Ausgaben" value={eur(balance)} gold /></div></div>}
      </> : (      <section className="bg-card border border-champagne/30 p-4 md:p-6 space-y-5">
        <div><h2 className="eyebrow text-champagne">Geschenke</h2><p className="text-sm text-vanilla/60 mt-2">Geldgeschenke und daraus gekaufte Dinge mit Datum, Betrag, Zahlungsweg, Notiz und optionalem Foto dokumentieren. Der Kaufbetrag wird als Ausgabe vom Saldo abgezogen.</p></div>
        <form onSubmit={e => { e.preventDefault(); giftMut.mutate(); }} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Name"><input required value={giftName} onChange={e => setGiftName(e.target.value)} className="luxe-input" /></Field>
            <Field label="Geld erhalten am"><input required type="date" value={giftDate} onChange={e => setGiftDate(e.target.value)} className="luxe-input" /></Field>
            <Field label="Geld erhalten per"><select value={giftMethod} onChange={e => setGiftMethod(e.target.value)} className="luxe-input">{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field>
            <Field label="Geldbetrag (€)"><input required inputMode="decimal" value={giftAmount} onChange={e => setGiftAmount(e.target.value)} className="luxe-input" /></Field>
            <Field label="Gekauft am"><input type="date" value={giftPurchaseDate} onChange={e => setGiftPurchaseDate(e.target.value)} className="luxe-input" /></Field>
            <Field label="Was gekauft?"><input value={giftPurchaseItem} onChange={e => setGiftPurchaseItem(e.target.value)} className="luxe-input" /></Field>
            <Field label="Ausgabebetrag (€)"><input inputMode="decimal" value={giftPurchaseAmount} onChange={e => setGiftPurchaseAmount(e.target.value)} className="luxe-input" /></Field>
            <Field label="Foto (optional)"><input key={giftPhotoInputKey} type="file" accept="image/jpeg,image/png,image/webp" className="luxe-input" onChange={e => { const file = e.target.files?.[0]; if (!file) { setGiftPhoto(null); return; } if (file.size > 5 * 1024 * 1024) { alert("Das Bild darf höchstens 5 MB groß sein."); e.currentTarget.value = ""; setGiftPhoto(null); return; } const reader = new FileReader(); reader.onload = () => setGiftPhoto(typeof reader.result === "string" ? reader.result : null); reader.readAsDataURL(file); }} /></Field>
            <div className="sm:col-span-2 lg:col-span-4"><Field label="Notiz"><textarea rows={2} value={giftNote} onChange={e => setGiftNote(e.target.value)} className="luxe-input" /></Field></div>
          </div>
          {giftPhoto && <p className="text-xs text-champagne">Foto zum Speichern ausgewählt.</p>}
          <button disabled={giftMut.isPending} className="btn-gold inline-flex gap-2"><Plus size={15} />{giftMut.isPending ? "Speichere…" : "Geschenk speichern"}</button>
          {giftMut.error && <p className="text-sm text-bordeaux">{(giftMut.error as Error).message}</p>}
        </form>
        {giftsError && <p className="text-sm text-bordeaux">Geschenke konnten nicht geladen werden: {(giftsError as Error).message}</p>}
        <div className="space-y-3">{gifts.filter((gift: any) => !month || gift.received_date?.startsWith(month) || gift.purchase_date?.startsWith(month)).map((gift: any) => <article key={gift.id} className="border border-champagne/20 p-4 grid md:grid-cols-[1fr_auto] gap-4">
          <div className="space-y-1"><strong className="text-champagne">{gift.name}</strong><p className="text-sm">Erhalten: {dateLabel(gift.received_date)} · {gift.payment_method} · {eur(Number(gift.amount))}</p>
          {gift.purchase_item && <p className="text-sm">Gekauft: {gift.purchase_item} am {gift.purchase_date ? dateLabel(gift.purchase_date) : "—"} · Ausgabe: − {eur(Number(gift.purchase_amount || 0))}</p>}
          {gift.note && <p className="text-sm text-vanilla/60">Notiz: {gift.note}</p>}</div>
          <div className="flex items-start gap-3">{gift.photo_url && <a href={gift.photo_url} target="_blank" rel="noreferrer"><img src={gift.photo_url} alt={"Geschenk von " + gift.name} className="w-20 h-20 object-cover border border-champagne/30" /></a>}<button type="button" aria-label="Geschenk löschen" onClick={() => confirm("Geschenkeintrag löschen?") && deleteGiftMut.mutate(gift.id)}><Trash2 size={15} /></button></div>
        </article>)}</div>
      </section>
)}
    </div></section>
    {editing?.source === "booking" && <AccountingDialog entry={editing} restMethod={restMethodFor(editing)} onClose={() => setEditing(null)} onSave={async payload => { const saved = await saveAccounting({ data: payload }); if (saved.newlyFixed) offerCountdown(payload.id); await Promise.all([qc.invalidateQueries({ queryKey: ["cashbook"] }), qc.invalidateQueries({ queryKey: ["booking-rest-payment-methods"] })]); setEditing(null); }} />}
    {editing?.source === "manual" && editing.entry_type === "income" && <ManualEntryDialog entry={editing} onClose={() => setEditing(null)} onSave={async payload => { await updateManual({ data: payload }); await qc.invalidateQueries({ queryKey: ["cashbook"] }); setEditing(null); }} />}
    <style>{`.luxe-input{width:100%;background:color-mix(in oklab,var(--color-anthracite) 60%,transparent);border:1px solid color-mix(in oklab,var(--color-champagne) 25%,transparent);color:var(--color-vanilla);padding:.65rem .75rem;outline:none}.export-btn{display:inline-flex;gap:.35rem;align-items:center;border:1px solid color-mix(in oklab,var(--color-champagne) 45%,transparent);padding:.65rem .75rem;color:var(--color-champagne);font-size:.65rem;text-transform:uppercase}.status-open,.status-completed,.status-cancelled,.status-rescheduling{padding:.25rem .45rem;font-size:.62rem;text-transform:uppercase}.status-open{background:#7c5a102d}.status-completed{background:#16653455}.status-cancelled{background:#7f1d1d55}.status-rescheduling{background:#1d4ed855}`}</style>
  </>;
}

function AccountingDialog({ entry, restMethod, onClose, onSave }: { entry: CashBookEntry; restMethod: string | null; onClose: () => void; onSave: (data: any) => Promise<void> }) {
  const [studio, setStudio] = useState(entry.studio === "—" ? "" : entry.studio);
  const [address, setAddress] = useState(entry.studio_address ?? "");
  const [a, setA] = useState(String(entry.anzahlung_vorgemerkt)); const [depositMethod, setDepositMethod] = useState(entry.anzahlung_method ?? "Überweisung"); const [aDate, setADate] = useState(entry.anzahlung_datum ?? "");
  const [bar, setBar] = useState(String(entry.restbetrag_vorgemerkt)); const [restPaymentMethod, setRestPaymentMethod] = useState(restMethod ?? (entry.restbetrag_vorgemerkt > 0 ? "Bar" : "")); const [barDate, setBarDate] = useState(entry.bar_datum ?? ""); const [status, setStatus] = useState<CashBookEntry["status"]>(entry.status); const [full, setFull] = useState(entry.status === "completed");
  const [reason, setReason] = useState<DepositExemptionReason | "">(entry.deposit_exemption_reason ?? ""); const [saving, setSaving] = useState(false);
  const hasExemption = Boolean(reason);
  async function save() {
    setSaving(true);
    try { await onSave({ id: entry.booking_id, studio, studio_address: address || null, anzahlung: hasExemption ? 0 : Number(a.replace(",", ".")) || 0, anzahlung_method: hasExemption ? null : depositMethod || null, anzahlung_paid_at: hasExemption ? null : aDate || null, deposit_exemption_reason: reason || null, deposit_guarantor: null, bar: Number(bar.replace(",", ".")) || 0, restzahlung_method: Number(bar.replace(",", ".")) > 0 ? restPaymentMethod || null : null, completed_at: full ? (entry.durchgefuehrt_datum || today()) : null, cash_received_at: barDate || null, fully_paid: full, status, note: entry.notiz }); } finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-[100] bg-black/80 grid place-items-center p-3"><div className="bg-card border border-champagne/40 max-w-2xl w-full p-4 md:p-6 max-h-[92vh] overflow-y-auto"><div className="flex justify-between mb-5"><div><div className="eyebrow">Termin, Studio & Zahlung</div><h3 className="font-display text-2xl">{entry.kunde}</h3></div><button onClick={onClose}><X /></button></div><div className="grid md:grid-cols-2 gap-4"><Field label="Studio"><input value={studio} onChange={e => setStudio(e.target.value)} placeholder="z. B. Studio60" className="luxe-input" /></Field><Field label="Studio-Adresse"><input value={address} onChange={e => setAddress(e.target.value)} placeholder="Straße, Hausnummer, PLZ, Ort" className="luxe-input" /></Field><div className="md:col-span-2"><Field label="Anzahlungsregel"><select value={reason} onChange={e => { const value = e.target.value as DepositExemptionReason | ""; setReason(value); if (value) { setA("0"); setADate(""); setDepositMethod(""); } }} className="luxe-input"><option value="">Normale Anzahlung</option><option value="regular_customer">Keine Anzahlung – Stammkunde</option><option value="trust">Keine Anzahlung – Vertrauensbasis</option><option value="exception">Keine Anzahlung – Ausnahme</option><option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option><option value="spontaneous">Keine Anzahlung – Spontaner Termin</option></select></Field></div><Field label="Anzahlung Betrag (€)"><input disabled={hasExemption} value={a} onChange={e => setA(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Anzahlungsmethode"><select disabled={hasExemption} value={depositMethod} onChange={e => setDepositMethod(e.target.value)} className="luxe-input disabled:opacity-40"><option value="">Auswählen</option>{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Anzahlung erhalten am"><input disabled={hasExemption} type="date" value={aDate} onChange={e => setADate(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Restzahlung Betrag (€)"><input value={bar} onChange={e => setBar(e.target.value)} className="luxe-input" /></Field><Field label="Restzahlung Zahlungsart"><select value={restPaymentMethod} onChange={e => setRestPaymentMethod(e.target.value)} className="luxe-input"><option value="">Auswählen</option>{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Restzahlung erhalten am"><input type="date" value={barDate} onChange={e => setBarDate(e.target.value)} className="luxe-input" /></Field><Field label="Status"><select value={status} onChange={e => setStatus(e.target.value as CashBookEntry["status"])} className="luxe-input"><option value="open">Offen</option><option value="completed">Erledigt</option><option value="cancelled">Storniert</option><option value="rescheduling">Neuer Termin</option></select></Field><label className="md:col-span-2 flex gap-3 items-center border border-champagne/20 p-3"><input type="checkbox" checked={full} onChange={e => { setFull(e.target.checked); if (e.target.checked) { setStatus("completed"); setBar(v => (Number(v.replace(",", ".")) > 0 ? v : String(entry.restbetrag_vorgemerkt))); setBarDate(v => v || today()); } }} /><span>Vollständig bezahlt</span></label></div><div className="mt-5 flex justify-end gap-3"><button onClick={onClose} className="export-btn">Abbrechen</button><button onClick={save} disabled={saving || !studio.trim() || (Number(bar.replace(",", ".")) > 0 && !restPaymentMethod)} className="btn-gold inline-flex gap-2"><Save size={15} />{saving ? "Speichere…" : "Speichern"}</button></div></div></div>;
}

function ManualEntryDialog({ entry, onClose, onSave }: { entry: CashBookEntry; onClose: () => void; onSave: (data: { id: string; studio: string; datum: string; kunde: string; anzahlung: number; anzahlung_method: string | null; anzahlung_datum: string | null; deposit_exemption_reason: DepositExemptionReason | null; bar: number; restzahlung_method: string | null; restzahlung_datum: string | null; notiz: string | null }) => Promise<void> }) {
  const [date, setDate] = useState(entry.termin_datum); const [customer, setCustomer] = useState(entry.kunde); const [studio, setStudio] = useState(entry.studio);
  const [reason, setReason] = useState<DepositExemptionReason | "">(entry.deposit_exemption_reason ?? ""); const [deposit, setDeposit] = useState(String(entry.anzahlung_vorgemerkt)); const [depositMethod, setDepositMethod] = useState(entry.anzahlung_method ?? "Überweisung"); const [depositDate, setDepositDate] = useState(entry.anzahlung_datum ?? "");
  const [onsite, setOnsite] = useState(String(entry.restbetrag_vorgemerkt)); const [onsiteMethod, setOnsiteMethod] = useState(entry.restzahlung_method ?? "Bar"); const [onsiteDate, setOnsiteDate] = useState(entry.bar_datum ?? ""); const [note, setNote] = useState(entry.notiz ?? ""); const [saving, setSaving] = useState(false); const hasExemption = Boolean(reason);
  async function save() { setSaving(true); try { await onSave({ id: entry.id, studio: studio.trim(), datum: date, kunde: customer.trim(), anzahlung: hasExemption ? 0 : Number(deposit.replace(",", ".")) || 0, anzahlung_method: hasExemption ? null : depositMethod || null, anzahlung_datum: hasExemption ? null : depositDate || null, deposit_exemption_reason: reason || null, bar: Number(onsite.replace(",", ".")) || 0, restzahlung_method: Number(onsite.replace(",", ".")) > 0 ? onsiteMethod || null : null, restzahlung_datum: Number(onsite.replace(",", ".")) > 0 ? onsiteDate || null : null, notiz: note.trim() || null }); } finally { setSaving(false); } }
  return <div className="fixed inset-0 z-[100] bg-black/80 grid place-items-center p-3"><div className="bg-card border border-champagne/40 max-w-2xl w-full p-4 md:p-6 max-h-[92vh] overflow-y-auto"><div className="flex justify-between mb-5"><div><div className="eyebrow">Kassenbuch-Eintrag bearbeiten</div><h3 className="font-display text-2xl">{entry.kunde}</h3></div><button onClick={onClose}><X /></button></div><div className="grid md:grid-cols-2 gap-4"><Field label="Datum"><input type="date" value={date} onChange={e => setDate(e.target.value)} className="luxe-input" /></Field><Field label="Kunde"><input value={customer} onChange={e => setCustomer(e.target.value)} className="luxe-input" /></Field><Field label="Studio"><input value={studio} onChange={e => setStudio(e.target.value)} className="luxe-input" /></Field><Field label="Anzahlungsregel"><select value={reason} onChange={e => { const v = e.target.value as DepositExemptionReason | ""; setReason(v); if (v) { setDeposit("0"); setDepositDate(""); } }} className="luxe-input"><option value="">Normale Anzahlung</option><option value="regular_customer">Keine Anzahlung – Stammkunde</option><option value="trust">Keine Anzahlung – Vertrauensbasis</option><option value="exception">Keine Anzahlung – Ausnahme</option><option value="colleague_guarantees">Keine Anzahlung – Kollegin bürgt</option><option value="spontaneous">Keine Anzahlung – Spontaner Termin</option></select></Field><Field label="Anzahlung Betrag (€)"><input disabled={hasExemption} value={deposit} onChange={e => setDeposit(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Anzahlung erhalten am"><input disabled={hasExemption} type="date" value={depositDate} onChange={e => setDepositDate(e.target.value)} className="luxe-input disabled:opacity-40" /></Field><Field label="Anzahlungsmethode"><select disabled={hasExemption} value={depositMethod} onChange={e => setDepositMethod(e.target.value)} className="luxe-input disabled:opacity-40"><option value="">Auswählen</option>{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><Field label="Restzahlung Betrag (€)"><input value={onsite} onChange={e => setOnsite(e.target.value)} className="luxe-input" /></Field><Field label="Restzahlung erhalten am"><input type="date" value={onsiteDate} onChange={e => setOnsiteDate(e.target.value)} className="luxe-input" /></Field><Field label="Restzahlung Zahlungsart"><select value={onsiteMethod} onChange={e => setOnsiteMethod(e.target.value)} className="luxe-input"><option value="">Auswählen</option>{PAYMENT_METHODS.map(v => <option key={v}>{v}</option>)}</select></Field><div className="md:col-span-2"><Field label="Notiz"><input value={note} onChange={e => setNote(e.target.value)} className="luxe-input" /></Field></div></div><div className="mt-5 flex justify-end gap-3"><button onClick={onClose} className="export-btn">Abbrechen</button><button onClick={save} disabled={saving || !date || !customer.trim() || !studio.trim() || (Number(onsite.replace(",", ".")) > 0 && !onsiteMethod)} className="btn-gold inline-flex gap-2"><Save size={15} />{saving ? "Speichere…" : "Änderung speichern"}</button></div></div></div>;
}

function Stat({ label, value, gold = false }: { label: string; value: string; gold?: boolean }) { return <div className="bg-card border border-champagne/20 p-3 md:p-4"><div className="text-[10px] uppercase tracking-widest text-vanilla/45">{label}</div><div className={`text-lg md:text-xl mt-1 ${gold ? "text-champagne" : "text-vanilla"}`}>{value}</div></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="block text-[10px] uppercase tracking-[.2em] text-vanilla/55">{label}</span>{children}</label>; }
