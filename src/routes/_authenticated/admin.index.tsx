import { TodayFocus } from "@/components/admin/TodayFocus";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { listAdminAccessRequests, decideAdminAccessRequest } from "@/lib/admin-access.functions";
import { createStudio, deleteStudio, listStudios } from "@/lib/studio.functions";
import { listCashBookEntries } from "@/lib/cashbook.functions";
import { getHomepageVisitStats } from "@/lib/visitor-stats.functions";
import { BusinessStatisticsDashboard } from "@/components/admin/business-statistics-dashboard";
import {
  getPushConfiguration,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
} from "@/lib/push-notifications.functions";
import { PageHeader } from "@/components/site/PageHeader";
import {
  Luggage, LogOut, Calendar, Mail, ShieldCheck, CheckCircle2, XCircle, MessageSquare, Quote,
  BookOpen, Camera, Sparkles, Wallet, RotateCcw, CalendarClock, Users, Clock3, BadgeEuro,
  CircleAlert, ArrowRight, ChevronDown, Download, Share, Bell, BellOff, Send, Building2, Plus, Trash2,
} from "lucide-react";
import { endOfMonth, endOfWeek, format, isWithinInterval, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { de } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin — Lady Vanilla Ice" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminHubPage,
});

type HubCard = {
  to: "/admin/kalender" | "/admin/warteliste" | "/admin/terminplan" | "/admin/termine" | "/admin/duo" | "/admin/contentdreh" | "/admin/custom" | "/admin/fotoshooting" | "/admin/journal" | "/admin/kassenbuch" | "/admin/erfahrungsberichte" | "/admin/umplanen" | "/admin/kunden" | "/admin/agb" | "/admin/newsletter" | "/admin/statusbilder" | "/admin/waesche" | "/admin/chat" | "/admin/sicherung" | "/admin/packliste";
  title: string;
  description: string;
  Icon: typeof Calendar;
};

type HubGroup = { label: string; hint: string; cards: HubCard[] };

type DashboardBooking = {
  id: string;
  guest_name: string;
  requested_start: string | null;
  status: string;
  anzahlung_paid: boolean | null;
  anzahlung: number | null;
  anzahlung_method: string | null;
  anzahlung_paid_at: string | null;
  deposit_exemption_reason: string | null;
  bar: number | null;
  cash_received_at: string | null;
  completed_at: string | null;
  fully_paid: boolean | null;
  created_at: string;
  availability_slots: { starts_at: string }[] | { starts_at: string } | null;
};

type PaymentRow = { booking: DashboardBooking; start: string };
type RevenueRow = { booking: DashboardBooking; kind: "Anzahlung" | "Barzahlung"; amount: number; paidAt: string };
type DetailKind = "deposit" | "cash" | "revenue" | null;

const HUB_GROUPS: HubGroup[] = [
  { label: "Termine & Kalender", hint: "Tagesgeschäft — Planung und Übersicht", cards: [
    { to: "/admin/terminplan", title: "Mein Terminplan", description: "Alle bestätigten Termine chronologisch nach Uhrzeit.", Icon: CalendarClock },
    { to: "/admin/kalender", title: "Kalender", description: "Termine anlegen, sperren und löschen.", Icon: Calendar },
    { to: "/admin/packliste", title: "Packliste", description: "Was du für die nächsten Gäste einpacken musst: Kleidung, Schuhe und spezielle Wünsche.", Icon: Luggage },
  ]},
  { label: "Anfragen", hint: "Eingehende Buchungen prüfen und beantworten", cards: [
    { to: "/admin/chat", title: "Chat-Nachrichten", description: "Nachrichten aus dem Homepage-Chat lesen und direkt beantworten.", Icon: MessageSquare },
    { to: "/admin/termine", title: "Termin-Anfragen", description: "Neu, Umplanen und Storniert – mit Namenssuche. Bestätigte Termine stehen im Terminplan.", Icon: Mail },
    { to: "/admin/duo", title: "Duo-Anfragen", description: "Anfragen für Duo Sessions.", Icon: Mail },
    { to: "/admin/contentdreh", title: "Content-Dreh", description: "Anfragen für Content-Dreh-Termine.", Icon: Mail },
    { to: "/admin/custom", title: "Custom", description: "Anfragen für Custom Content (Bilder, Videos).", Icon: Sparkles },
    { to: "/admin/fotoshooting", title: "Fotoshooting", description: "Anfragen von Fotografen (TFP / Pay).", Icon: Camera },
    { to: "/admin/waesche", title: "Getragene Wäsche", description: "Anfragen beantworten, Preisvorschlag schicken, Zahlung ins Kassenbuch.", Icon: Sparkles },
  ]},
  { label: "Kunden & Finanzen", hint: "Gästedaten und Buchhaltung", cards: [
    { to: "/admin/kunden", title: "Kunden / CRM", description: "Session-Historie, persönliche Notizen, Vorlieben & Tabus.", Icon: Users },
    { to: "/admin/kassenbuch", title: "Kassenbuch", description: "Einnahmen, Anzahlungen und Bar-Beträge.", Icon: Wallet },
  ]},
  { label: "Inhalte", hint: "Website-Inhalte pflegen", cards: [
    { to: "/admin/newsletter", title: "Neue Termine versenden", description: "Newsletter an bestätigte Empfänger senden.", Icon: Send },
    { to: "/admin/erfahrungsberichte", title: "Erfahrungsberichte", description: "Eingereichte Erfahrungsberichte freigeben.", Icon: Quote },
    { to: "/admin/journal", title: "Journal", description: "Journalbeiträge als WhatsApp-Statusbild herunterladen.", Icon: BookOpen },
    { to: "/admin/statusbilder", title: "Statusbilder", description: "Preise, Langzeiterziehung, Cam & mehr als WhatsApp-Statusbild herunterladen.", Icon: Download },
    { to: "/admin/agb", title: "AGB", description: "AGB-Text bearbeiten und einfügen.", Icon: MessageSquare },
    { to: "/admin/sicherung", title: "Datensicherung", description: "Tägliche Sicherung aller Daten – ansehen und herunterladen.", Icon: ShieldCheck },
  ]},
];

function bookingStart(booking: DashboardBooking) {
  const slot = Array.isArray(booking.availability_slots) ? booking.availability_slots[0] : booking.availability_slots;
  return booking.requested_start ?? slot?.starts_at ?? null;
}

const eur = (value: number) => value.toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const statusLabel = (status: string) => ({ confirmed: "Bestätigt", pending: "Anfrage", cancelled: "Storniert", rescheduling: "Umplanen" }[status] ?? status);


const REVIEW_WHATSAPP_TEXT = "Ich gehe davon aus, dass unsere gemeinsame Zeit einen bleibenden Eindruck hinterlassen hat.\\n\\nJetzt erfüllst du noch eine kleine Aufgabe für mich: Verfasse einen ehrlichen und ausführlichen Erfahrungsbericht über deine Session. Beschreibe, wie du sie erlebt hast, welche Momente dich besonders beeindruckt haben und was dir in Erinnerung geblieben ist.\\n\\nDeinen Bericht hinterlässt du hier:\\nhttps://www.lady-vanillaice.com/erfahrungsberichte\\n\\nNimm dir dafür ein paar Minuten Zeit. Ich lese jeden einzelnen Bericht persönlich.\\n\\nIch erwarte deinen Bericht. 🖤";

type WhatsAppFollowupBooking = {
  id: string;
  guest_name: string;
  guest_phone: string | null;
  requested_start: string | null;
  duration_minutes: number | null;
  status: string;
};

function PostSessionWhatsApp() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    try { setDismissed(JSON.parse(localStorage.getItem("lvi-whatsapp-review-done") || "[]")); } catch { /* no saved state */ }
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const q = useQuery({
    queryKey: ["admin-post-session-whatsapp"],
    queryFn: async (): Promise<WhatsAppFollowupBooking[]> => {
      const { data, error } = await supabase.from("bookings")
        .select("id, guest_name, guest_phone, requested_start, duration_minutes, status")
        .eq("status", "confirmed")
        .not("guest_phone", "is", null)
        .gte("requested_start", new Date(Date.now() - 8 * 24 * 60 * 60_000).toISOString())
        .lte("requested_start", new Date().toISOString())
        .limit(150);
      if (error) throw error;
      return (data ?? []) as WhatsAppFollowupBooking[];
    },
    refetchInterval: 60_000,
  });
  const ready = (q.data ?? []).filter(b => {
    if (!b.requested_start || !b.guest_phone || dismissed.includes(b.id)) return false;
    const end = new Date(b.requested_start).getTime() + Math.max(0, b.duration_minutes ?? 0) * 60_000;
    return end <= now && now - end <= 7 * 24 * 60 * 60_000;
  }).sort((a, b) => new Date(b.requested_start!).getTime() - new Date(a.requested_start!).getTime());
  if (!ready.length) return null;
  const markDone = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    localStorage.setItem("lvi-whatsapp-review-done", JSON.stringify(next));
  };
  return (
    <section className="mb-8 border border-green-500/40 bg-card p-4 sm:p-5">
      <h2 className="font-display text-xl text-champagne mb-2">WhatsApp · Erfahrungsbericht anfragen</h2>
      <p className="text-xs text-vanilla/60 mb-4">Nach Sessionende direkt bereit. WhatsApp öffnet den fertigen Text; bitte dort noch auf Senden tippen.</p>
      <div className="space-y-3">
        {ready.map(b => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-champagne/15 pt-3">
            <div className="text-sm text-vanilla">{b.guest_name}<div className="text-xs text-vanilla/50">{format(new Date(b.requested_start!), "dd.MM.yyyy · HH:mm", { locale: de })} Uhr</div></div>
            <div className="flex flex-wrap gap-2">
              <a href={`https://wa.me/${b.guest_phone!.replace(/\\D/g, "")}?text=${encodeURIComponent(REVIEW_WHATSAPP_TEXT)}`} target="_blank" rel="noreferrer" className="btn-gold !py-2 !px-3 !text-[0.65rem]"><MessageSquare size={13}/> WhatsApp öffnen</a>
              <button type="button" onClick={() => markDone(b.id)} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">Erledigt</button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AdminHubPage() {
  const navigate = useNavigate();
  async function onLogout() { await supabase.auth.signOut(); navigate({ to: "/" }); }
  return <>
    <PageHeader eyebrow="Admin-Bereich" title={<>Dein <em className="font-script gold-text not-italic">Cockpit</em></>} intro="Termine, Anfragen und Zahlungen schnell finden und bearbeiten." />
    <section className="py-10 sm:py-14"><div className="container-luxe">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
        <Link to="/" className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]">Zur Website</Link>
        <button onClick={onLogout} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]"><LogOut size={12} /> Abmelden</button>
      </div>

      <InstallAdminApp />
      <PushNotificationsCard />

      <PostSessionWhatsApp />
      <DashboardOverview />
      <BusinessStatisticsDashboard />
      <HomepageVisitorStats />

      <section className="mb-10">
        <div className="flex items-baseline justify-between flex-wrap gap-2 mb-4 pb-3 border-b border-champagne/15">
          <h2 className="font-display text-2xl gold-text">Schnellzugriff</h2>
          <span className="text-[0.65rem] uppercase tracking-[0.2em] text-vanilla/45">Häufig verwendet</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link to="/admin/terminplan" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <CalendarClock size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Terminplan</div>
            <div className="text-xs text-vanilla/45 mt-1">Bestätigte Termine</div>
          </Link>
          <Link to="/admin/kalender" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <Calendar size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Kalender</div>
            <div className="text-xs text-vanilla/45 mt-1">Verfügbarkeit eintragen</div>
          </Link>
          <Link to="/admin/termine" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <Mail size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Termin-Anfragen</div>
            <div className="text-xs text-vanilla/45 mt-1">Neu, Umplanen & Storniert</div>
          </Link>
          <Link to="/admin/kassenbuch" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <Wallet size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Kassenbuch</div>
            <div className="text-xs text-vanilla/45 mt-1">Zahlungen verwalten</div>
          </Link>
          <Link to="/admin/journal" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <BookOpen size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Journal</div>
            <div className="text-xs text-vanilla/45 mt-1">Beiträge als Statusbild herunterladen</div>
          </Link>
          <Link to="/admin/statusbilder" className="group bg-card border border-champagne/25 p-4 hover:border-champagne/60 transition">
            <Download size={19} className="text-champagne mb-2" />
            <div className="font-display text-lg text-vanilla group-hover:text-champagne transition">Statusbilder</div>
            <div className="text-xs text-vanilla/45 mt-1">Alle Kategorien für WhatsApp</div>
          </Link>
        </div>
      </section>

      <div className="space-y-9 mb-12">{HUB_GROUPS.map(group => <div key={group.label}>
        <div className="flex items-baseline justify-between flex-wrap gap-2 mb-5 pb-3 border-b border-champagne/15">
          <h2 className="font-display text-2xl gold-text">{group.label}</h2><span className="text-[0.65rem] uppercase tracking-[0.2em] text-vanilla/45">{group.hint}</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{group.cards.map(({ to, title, description, Icon }) => <Link key={to} to={to} className="group bg-card border border-champagne/15 p-4 hover:border-champagne/50 transition grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1">
          <Icon size={19} className="text-champagne mt-0.5 row-span-2" /><div className="font-display text-lg text-vanilla group-hover:text-champagne transition">{title}</div><p className="text-xs text-vanilla/55 leading-relaxed">{description}</p>
        </Link>)}</div>
      </div>)}</div>
      <StudioManagement />
      <AdminAccessRequestsPanel />
    </div></section>
  </>;
}


function HomepageVisitorStats() {
  const getStats = useServerFn(getHomepageVisitStats);
  const q = useQuery({
    queryKey: ["homepage-visitor-stats"],
    queryFn: () => getStats(),
    refetchInterval: 60_000,
  });

  if (q.isLoading) {
    return <section className="mb-6 border border-champagne/20 bg-card p-4"><p className="text-xs text-vanilla/50">Besucherstatistik wird geladen…</p></section>;
  }
  if (q.isError || !q.data) {
    return <section className="mb-6 border border-champagne/20 bg-card p-4"><p className="text-xs text-bordeaux">Besucherstatistik konnte nicht geladen werden.</p></section>;
  }

  return (
    <section className="mb-8 border border-champagne/25 bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Users className="text-champagne" size={17} />
        <h2 className="font-display text-lg text-champagne">Homepage-Besucher</h2>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="border border-champagne/15 bg-anthracite/30 px-3 py-2.5">
          <div className="font-display text-2xl text-vanilla">{q.data.today}</div>
          <div className="mt-0.5 text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/45">Heute</div>
        </div>
        <div className="border border-champagne/15 bg-anthracite/30 px-3 py-2.5">
          <div className="font-display text-2xl text-vanilla">{q.data.thisMonth}</div>
          <div className="mt-0.5 text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/45">Dieser Monat</div>
        </div>
      </div>

      <div className="mt-3">
        <h3 className="eyebrow text-champagne mb-2">Woher kommen die Besucher · dieser Monat</h3>
        {(q.data.sourcesThisMonth ?? []).length === 0 ? (
          <p className="text-xs text-vanilla/45">Noch keine Daten. Die Herkunft wird ab dem 20.12.2026 gespeichert.</p>
        ) : (
          <div className="divide-y divide-champagne/10 border border-champagne/15">
            {(q.data.sourcesThisMonth ?? []).slice(0, 8).map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <span className="text-vanilla/70">{row.label}</span>
                <strong className="font-display text-base text-champagne">{row.visitors}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <details className="mt-3 border-t border-champagne/10 pt-3">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-[0.6rem] uppercase tracking-[0.18em] text-champagne">
          Verlauf anzeigen
          <ChevronDown size={14} />
        </summary>

        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div>
            <h3 className="eyebrow text-champagne mb-2">Täglich · letzte 7 Tage</h3>
            <div className="divide-y divide-champagne/10 border border-champagne/15">
              {q.data.daily.map((row) => (
                <div key={row.date} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/60">{format(new Date(`${row.date}T12:00:00`), "dd.MM.yyyy", { locale: de })}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="eyebrow text-champagne mb-2">Monatlich · letzte 6 Monate</h3>
            <div className="divide-y divide-champagne/10 border border-champagne/15">
              {q.data.monthly.map((row) => (
                <div key={row.month} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/60">{format(new Date(`${row.month}-15T12:00:00`), "MMMM yyyy", { locale: de })}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
        {(q.data.sourcesSixMonths ?? []).length > 0 && (
          <div className="mt-4">
            <h3 className="eyebrow text-champagne mb-2">Herkunft · alle gespeicherten Besuche</h3>
            <div className="divide-y divide-champagne/10 border border-champagne/15">
              {(q.data.sourcesSixMonths ?? []).map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="text-vanilla/70">{row.label}</span>
                  <strong className="font-display text-base text-champagne">{row.visitors}</strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </details>
    </section>
  );
}

function StudioManagement() {
  const qc = useQueryClient(); const list = useServerFn(listStudios); const create = useServerFn(createStudio); const remove = useServerFn(deleteStudio);
  const [name, setName] = useState(""); const [address, setAddress] = useState("");
  const q = useQuery({ queryKey: ["admin-studios"], queryFn: () => list() });
  const add = useMutation({ mutationFn: () => create({ data: { name, address } }), onSuccess: async () => { setName(""); setAddress(""); await qc.invalidateQueries({ queryKey: ["admin-studios"] }); } });
  const del = useMutation({ mutationFn: (id: string) => remove({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-studios"] }) });
  return <section className="mb-12 border border-champagne/25 bg-card p-5 sm:p-6"><div className="flex items-center gap-3 mb-5"><Building2 className="text-champagne" size={22} /><div><h2 className="font-display text-2xl gold-text">Studios verwalten</h2><p className="text-xs text-vanilla/50">Einmal anlegen – danach in Kalender, Buchungen und Kassenbuch auswählen.</p></div></div><form onSubmit={e => { e.preventDefault(); add.mutate(); }} className="grid md:grid-cols-[1fr_2fr_auto] gap-3 items-end mb-5"><label><span className="eyebrow block mb-1">Studio-Name</span><input required value={name} onChange={e => setName(e.target.value)} className="input-luxe !py-2" /></label><label><span className="eyebrow block mb-1">Adresse</span><input required value={address} onChange={e => setAddress(e.target.value)} className="input-luxe !py-2" /></label><button disabled={add.isPending} className="btn-gold !py-2.5"><Plus size={14} /> Hinzufügen</button></form>{add.error && <p className="text-sm text-bordeaux mb-3">{(add.error as Error).message}</p>}<div className="grid sm:grid-cols-2 gap-2">{(q.data ?? []).map(studio => <div key={studio.id} className="border border-champagne/15 p-3 flex justify-between gap-3"><div><div className="text-champagne">{studio.name}</div><div className="text-xs text-vanilla/55 mt-1">{studio.address}</div></div><button aria-label={`${studio.name} entfernen`} onClick={() => confirm("Studio aus der Auswahlliste entfernen?") && del.mutate(studio.id)} className="text-bordeaux"><Trash2 size={16} /></button></div>)}</div></section>;
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(window.atob(base64), (character) => character.charCodeAt(0));
}

function PushNotificationsCard() {
  const getConfig = useServerFn(getPushConfiguration);
  const saveSubscription = useServerFn(savePushSubscription);
  const removeSubscription = useServerFn(removePushSubscription);
  const testPush = useServerFn(sendTestPush);
  const [state, setState] = useState<"loading" | "unsupported" | "ios-install" | "blocked" | "off" | "on">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const registerWorker = () => navigator.serviceWorker.register("/admin-sw.js", { updateViaCache: "none" });

  const sameKey = (subscription: PushSubscription, key: string) => {
    const current = subscription.options?.applicationServerKey;
    if (!current) return true;
    const a = new Uint8Array(current);
    const b = urlBase64ToUint8Array(key);
    return a.length === b.length && a.every((value, index) => value === b[index]);
  };

  const store = async (subscription: PushSubscription) => {
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new Error("Das Gerät hat keine vollständige Push-Anmeldung geliefert.");
    }
    await saveSubscription({ data: { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } } });
  };

  useEffect(() => {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    const app =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState(ios && !app ? "ios-install" : "unsupported");
      return;
    }
    if (Notification.permission === "denied") {
      setState("blocked");
      return;
    }
    (async () => {
      try {
        const registration = await registerWorker();
        const subscription = await registration.pushManager.getSubscription();
        if (!subscription || Notification.permission !== "granted") {
          setState("off");
          return;
        }
        // Anmeldung bei jedem Öffnen auffrischen – so geht sie nie verloren.
        const config = await getConfig();
        if (config.publicKey && !sameKey(subscription, config.publicKey)) {
          await subscription.unsubscribe();
          setState("off");
          setMessage("Bitte einmal neu einschalten, damit die Mitteilungen wieder ankommen.");
          return;
        }
        await store(subscription);
        setState("on");
      } catch {
        setState("off");
      }
    })();
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("blocked");
        return;
      }
      const config = await getConfig();
      if (!config.configured || !config.publicKey) throw new Error("Push ist auf dem Server gerade nicht verfügbar.");
      const registration = await registerWorker();
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !sameKey(subscription, config.publicKey)) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.publicKey),
      });
      await store(subscription);
      setState("on");
      const result = await testPush();
      setMessage(
        result.sent
          ? "Eingeschaltet ✓ Du solltest gleich eine Test-Benachrichtigung sehen."
          : "Eingeschaltet, aber der Test kam nicht an. Bitte Aus und wieder Einschalten.",
      );
    } catch (error) {
      setMessage(`Hat nicht geklappt: ${error instanceof Error ? error.message : "unbekannter Fehler"}`);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/admin-sw.js");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await removeSubscription({ data: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
      }
      setState("off");
      setMessage("Ausgeschaltet.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Push konnte nicht ausgeschaltet werden.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await testPush();
      setMessage(result.sent ? `Test geschickt ✓ (an ${result.sent} Gerät${result.sent === 1 ? "" : "e"})` : "Kein Gerät gefunden. Bitte Aus und wieder Einschalten.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Test ging nicht.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return null;

  return (
    <section className="mb-8 border border-champagne/30 bg-card p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-champagne">
            {state === "on" ? <Bell size={17} /> : <BellOff size={17} />}
            <h2 className="font-display text-xl">Benachrichtigung aufs Handy</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-vanilla/55">
            Bei jeder neuen Buchung und Anfrage (Session, Duo, Custom, Content-Dreh, Fotoshooting, Wäsche, Vorbereitung), bei Chat-Nachrichten und bei auslaufender Langzeiterziehung.
          </p>
        </div>
        {state === "off" && (
          <button type="button" onClick={enable} disabled={busy} className="btn-gold shrink-0 !py-2.5 !px-5 !text-[0.65rem]">
            <Bell size={13} /> {busy ? "Bitte warten…" : "Einschalten"}
          </button>
        )}
        {state === "on" && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-champagne">An ✓</span>
            <button type="button" onClick={test} disabled={busy} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]">Test</button>
            <button type="button" onClick={disable} disabled={busy} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]"><BellOff size={13} /> Aus</button>
          </div>
        )}
      </div>
      {state === "ios-install" && (
        <p className="mt-3 text-xs leading-relaxed text-vanilla/75">
          Auf dem iPhone geht das nur, wenn der Admin als App auf dem Home-Bildschirm liegt: in Safari unten auf <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>. Danach den Admin über das neue Logo öffnen und hier auf <b>Einschalten</b> tippen.
        </p>
      )}
      {state === "blocked" && (
        <p className="mt-3 text-xs leading-relaxed text-vanilla/75">
          Benachrichtigungen sind für diese Seite blockiert. iPhone: Einstellungen → Mitteilungen → LVI Admin → erlauben. Android: Schloss-Symbol neben der Adresse → Benachrichtigungen erlauben. Danach die Seite neu öffnen.
        </p>
      )}
      {state === "unsupported" && (
        <p className="mt-3 text-xs leading-relaxed text-vanilla/75">
          Dieser Browser kann keine Benachrichtigungen. Bitte am Handy öffnen (iPhone: Safari, Android: Chrome).
        </p>
      )}
      {message && <p className="mt-2 text-xs text-vanilla/75">{message}</p>}
    </section>
  );
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function InstallAdminApp() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const standaloneMode =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setStandalone(standaloneMode);
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setPrompt(null);
      setShowIosHelp(false);
    };

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone) return null;

  async function install() {
    if (prompt) {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setPrompt(null);
      return;
    }
    setShowIosHelp(true);
  }

  return (
    <section className="mb-8 border border-champagne/30 bg-card p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-champagne">
            <Download size={17} />
            <h2 className="font-display text-xl">LVI Admin als App installieren</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-vanilla/55">
            Öffnet dieses Cockpit künftig direkt vom Home-Bildschirm – ohne Browserleiste.
          </p>
        </div>
        <button type="button" onClick={install} className="btn-gold shrink-0 !py-2.5 !px-5 !text-[0.65rem]">
          <Download size={13} />
          App installieren
        </button>
      </div>
      {showIosHelp && (
        <div className="mt-4 border-t border-champagne/15 pt-4 text-sm text-vanilla/70">
          {isIos ? (
            <p className="flex items-start gap-2">
              <Share size={17} className="mt-0.5 shrink-0 text-champagne" />
              Tippe in Safari auf „Teilen“ und anschließend auf „Zum Home-Bildschirm“.
            </p>
          ) : (
            <p>Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>
          )}
        </div>
      )}
    </section>
  );
}

function DashboardOverview() {
  const [detail, setDetail] = useState<DetailKind>(null);
  const listCashbook = useServerFn(listCashBookEntries);
  const cashbookQ = useQuery({
    queryKey: ["admin-dashboard-cashbook"],
    queryFn: () => listCashbook(),
  });
  const q = useQuery({
    queryKey: ["admin-dashboard-bookings"],
    queryFn: async (): Promise<DashboardBooking[]> => {
      const { data, error } = await supabase.from("bookings")
        .select("id, guest_name, requested_start, status, anzahlung_paid, anzahlung, anzahlung_method, anzahlung_paid_at, deposit_exemption_reason, bar, cash_received_at, completed_at, fully_paid, created_at, availability_slots(starts_at)")
        .in("status", ["confirmed", "pending", "cancelled", "rescheduling"]);
      if (error) throw error;
      return (data ?? []) as DashboardBooking[];
    },
  });

  const pendingRequests = (q.data ?? [])
    .map(booking => ({ booking, start: bookingStart(booking) }))
    .filter((row): row is PaymentRow => Boolean(row.start))
    .filter(({ booking }) => {
      if (booking.completed_at || booking.fully_paid || booking.cash_received_at) return false;
      if (!["pending", "rescheduling", "open"].includes(booking.status)) return false;
      return Date.now() - new Date(booking.created_at).getTime() <= 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  const now = new Date();
  const currentMonth = { start: startOfMonth(now), end: endOfMonth(now) };
  const monthKey = format(now, "yyyy-MM");
  const monthRevenue = (cashbookQ.data ?? [])
    .filter((entry) => entry.entry_type === "income")
    .reduce((sum, entry) => {
      if (entry.source === "manual") {
        return entry.payment_date?.startsWith(monthKey) ? sum + Number(entry.gesamt ?? 0) : sum;
      }
      const deposit = entry.anzahlung_datum?.startsWith(monthKey) ? Number(entry.anzahlung ?? 0) : 0;
      const cash = entry.bar_datum?.startsWith(monthKey) ? Number(entry.bar ?? 0) : 0;
      return sum + deposit + cash;
    }, 0);
  return <div className="mb-10">
    {q.isLoading || cashbookQ.isLoading ? <p className="text-sm text-vanilla/50">Dashboard wird geladen…</p> : q.isError || cashbookQ.isError ? <p className="text-sm text-bordeaux">Dashboard konnte nicht vollständig geladen werden.</p> : (
      <div className="space-y-4">
        <Link to="/admin/termine" className="block bg-card border border-champagne/35 p-5 hover:border-champagne/70 transition">
          <Mail size={20} className="text-champagne mb-4" />
          <div className="font-display text-3xl text-vanilla">{pendingRequests.length}</div>
          <div className="mt-1 text-[0.65rem] uppercase tracking-[0.18em] text-vanilla/50">Unbeantwortete Anfragen</div>
        </Link>
        <Link to="/admin/kassenbuch" className="block bg-card border border-champagne/20 p-5 hover:border-champagne/60 transition">
          <BadgeEuro size={20} className="text-champagne mb-4" />
          <div className="font-display text-3xl text-vanilla">{eur(monthRevenue)}</div>
          <div className="mt-1 text-[0.65rem] uppercase tracking-[0.18em] text-vanilla/50">Umsatz {format(now, "MMMM yyyy", { locale: de })}</div>
        </Link>
      </div>
    )}
  </div>;
}

function PaymentDetails({ title, empty, rows, amount, note }: { title: string; empty: string; rows: PaymentRow[]; amount: (row: PaymentRow) => number; note: (row: PaymentRow) => string }) {
  return <div className="bg-card border border-champagne/30 p-5 mb-5">
    <h3 className="font-display text-xl text-vanilla mb-4">{title}</h3>
    {rows.length === 0 ? <p className="text-sm text-vanilla/50">{empty}</p> : <div className="divide-y divide-champagne/10">{rows.map(row => <Link key={row.booking.id} to="/admin/buchung/$id" params={{ id: row.booking.id }} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 group">
      <div><div className="text-vanilla group-hover:text-champagne transition">{row.booking.guest_name}</div><div className="text-xs text-vanilla/50">{format(new Date(row.start), "dd.MM.yyyy · HH:mm 'Uhr'", { locale: de })}</div><div className="text-xs text-vanilla/40 mt-1">{note(row)}</div></div>
      <div className="text-right"><div className="font-display text-xl text-champagne">{eur(amount(row))}</div><div className="text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/40">Buchung öffnen</div></div>
    </Link>)}</div>}
  </div>;
}

function RevenueDetails({ rows, total }: { rows: RevenueRow[]; total: number }) {
  return <div className="bg-card border border-champagne/30 p-5 mb-5">
    <h3 className="font-display text-xl text-vanilla mb-1">Eingegangene Zahlungen diesen Monat</h3>
    <p className="text-xs text-vanilla/45 mb-4">Nach tatsächlichem Zahlungseingang – einschließlich stornierter und umgeplanter Buchungen.</p>
    {rows.length === 0 ? <p className="text-sm text-vanilla/50">Keine eingegangenen Zahlungen in diesem Monat.</p> : <>
      <div className="divide-y divide-champagne/10">{rows.map((row, index) => <Link key={`${row.booking.id}-${row.kind}-${index}`} to="/admin/buchung/$id" params={{ id: row.booking.id }} className="flex items-center justify-between gap-4 py-3 first:pt-0 group">
        <div><div className="text-vanilla group-hover:text-champagne transition">{row.booking.guest_name}</div><div className="text-xs text-vanilla/50">{row.kind} · Eingang {format(new Date(row.paidAt), "dd.MM.yyyy", { locale: de })}</div><div className="text-xs text-vanilla/40 mt-1">Status: {statusLabel(row.booking.status)}</div></div>
        <div className="text-right"><div className="font-display text-xl text-champagne">{eur(row.amount)}</div><div className="text-[0.55rem] uppercase tracking-[0.16em] text-vanilla/40">Buchung öffnen</div></div>
      </Link>)}</div>
      <div className="mt-4 pt-4 border-t border-champagne/25 flex items-center justify-between"><span className="text-xs uppercase tracking-[0.18em] text-vanilla/55">Gesamt</span><strong className="font-display text-2xl text-champagne">{eur(total)}</strong></div>
    </>}
  </div>;
}

function AdminAccessRequestsPanel() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAdminAccessRequests);
  const decideFn = useServerFn(decideAdminAccessRequest);
  const reqQ = useQuery({ queryKey: ["admin-access-requests"], queryFn: () => listFn() });
  const decideMut = useMutation({ mutationFn: (v: { id: string; decision: "approved" | "rejected" }) => decideFn({ data: v }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-access-requests"] }) });
  const pending = reqQ.data?.filter(r => r.status === "pending") ?? [];
  const others = reqQ.data?.filter(r => r.status !== "pending") ?? [];
  if (!reqQ.data || reqQ.data.length === 0) return null;
  return <div className="mb-10">
    <h2 className="font-display text-3xl gold-text flex items-center gap-3 mb-5"><ShieldCheck size={22} /> Admin-Freischaltungen</h2>
    {pending.length === 0 ? <p className="text-vanilla/50 text-sm border border-dashed border-champagne/20 p-6 text-center mb-4">Keine offenen Anfragen.</p> : <div className="space-y-3 mb-4">{pending.map(r => <div key={r.id} className="bg-card border border-champagne/15 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3"><div><div className="font-display text-lg text-vanilla">{r.requester_email}</div><div className="text-[0.65rem] text-vanilla/45 font-mono mt-1">{r.requester_user_id}</div></div><div className="text-[0.65rem] text-vanilla/45">{format(new Date(r.created_at), "dd.MM.yyyy HH:mm", { locale: de })}</div></div>
      {r.message && <p className="text-sm text-vanilla/75 leading-relaxed bg-anthracite/40 p-3 border border-champagne/10 mb-3 whitespace-pre-line"><MessageSquare size={11} className="inline mr-1 text-champagne" />{r.message}</p>}
      <div className="flex flex-wrap gap-2"><button disabled={decideMut.isPending} onClick={() => decideMut.mutate({ id: r.id, decision: "approved" })} className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-champagne/40 text-champagne hover:bg-champagne/10 disabled:opacity-30"><CheckCircle2 size={12} className="inline mr-1" /> Annehmen</button><button disabled={decideMut.isPending} onClick={() => decideMut.mutate({ id: r.id, decision: "rejected" })} className="text-[0.65rem] uppercase tracking-[0.2em] px-3 py-2 border border-bordeaux/60 text-bordeaux hover:bg-bordeaux/10 disabled:opacity-30"><XCircle size={12} className="inline mr-1" /> Ablehnen</button></div>
    </div>)}</div>}
    {others.length > 0 && <details className="text-sm"><summary className="cursor-pointer text-vanilla/55 hover:text-champagne text-xs uppercase tracking-[0.2em]">Erledigte Anfragen ({others.length})</summary><div className="mt-3 space-y-2">{others.map(r => <div key={r.id} className="bg-card/60 border border-champagne/10 p-3 flex items-center justify-between gap-3 text-xs"><div className="text-vanilla/70">{r.requester_email}</div><span className={`uppercase tracking-[0.2em] px-2 py-0.5 text-[0.6rem] ${r.status === "approved" ? "bg-green-700/30 text-green-200" : "bg-bordeaux/40 text-vanilla"}`}>{r.status === "approved" ? "Angenommen" : "Abgelehnt"}</span></div>)}</div></details>}
  </div>;
}
