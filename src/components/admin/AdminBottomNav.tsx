import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState, type LinkProps } from "@tanstack/react-router";
import {
  BarChart3, BookOpen, Calendar, CalendarClock, Camera, ChevronRight, Crown, Download, Heart, Home, KeyRound, Luggage, Mail,
  MessageSquare, MoreHorizontal, Quote, Send, ShieldCheck, Shirt, Sparkles, Users, Video, Wallet, X,
} from "lucide-react";
import { useOpenRequests } from "@/components/admin/use-open-requests";

type Icon = typeof Home;
type Requests = ReturnType<typeof useOpenRequests>;
type MenuEntry = { to: LinkProps["to"] & string; title: string; Icon: Icon };

const REQUEST_ENTRIES: (MenuEntry & { hint?: string; count: keyof Requests["counts"] })[] = [
  { to: "/admin/termine", title: "Termin-Anfragen", hint: "auch Duo und Content-Dreh", Icon: Mail, count: "termine" },
  { to: "/admin/chat", title: "Chat-Nachrichten", Icon: MessageSquare, count: "chat" },
  { to: "/admin/custom", title: "Custom Content", Icon: Sparkles, count: "custom" },
  { to: "/admin/cam", title: "Cam-Sessions", Icon: Video, count: "cam" },
  { to: "/admin/vorbereitung", title: "Vorbereitung", Icon: Heart, count: "vorbereitung" },
  { to: "/admin/fotoshooting", title: "Fotoshooting", Icon: Camera, count: "fotoshooting" },
  { to: "/admin/waesche", title: "Getragene Wäsche", Icon: Shirt, count: "waesche" },
  { to: "/admin/keyholding", title: "Keyholding", Icon: KeyRound, count: "keyholding" },
  { to: "/admin/langzeit", title: "Langzeiterziehung", Icon: Crown, count: "langzeit" },
];

const MORE_ENTRIES: MenuEntry[] = [
  { to: "/admin/kalender", title: "Kalender", Icon: Calendar },
  { to: "/admin/kassenbuch", title: "Kassenbuch", Icon: Wallet },
  { to: "/admin/kunden", title: "Kunden", Icon: Users },
  { to: "/admin/packliste", title: "Packliste", Icon: Luggage },
  { to: "/admin/langzeit", title: "Langzeit\u00aderziehung", Icon: Heart },
  { to: "/admin/warteliste", title: "Warteliste", Icon: Users },
  { to: "/admin/newsletter", title: "Neue Termine versenden", Icon: Send },
  { to: "/admin/erfahrungsberichte", title: "Erfahrungs\u00adberichte", Icon: Quote },
  { to: "/admin/statusbilder", title: "Statusbilder", Icon: Download },
  { to: "/admin/journal", title: "Journal", Icon: BookOpen },
  { to: "/admin/agb", title: "AGB", Icon: BookOpen },
  { to: "/admin/sicherung", title: "Datensicherung", Icon: ShieldCheck },
];

const APPOINTMENT_PATHS = ["/admin/terminplan", "/admin/buchung", "/admin/termin-extern", "/admin/bi-session", "/admin/custom-content"];
const REQUEST_PATHS = [...REQUEST_ENTRIES.map((e) => e.to), "/admin/duo", "/admin/contentdreh", "/admin/umplanen"];

const isIn = (pathname: string, paths: string[]) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Feste Leiste unten in allen Admin-Seiten: Übersicht, Anfragen, Termine, Statistik, Mehr. */
export function AdminBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/+$/, "") });
  const [menu, setMenu] = useState<"requests" | "more" | null>(null);
  const requests = useOpenRequests();

  useEffect(() => setMenu(null), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const section =
    pathname === "/admin" ? "home"
    : isIn(pathname, REQUEST_PATHS) ? "requests"
    : isIn(pathname, APPOINTMENT_PATHS) ? "appointments"
    : isIn(pathname, ["/admin/statistik"]) ? "stats"
    : "more";
  const active = menu ?? section;
  const close = () => setMenu(null);

  return (
    <>
      {menu && (
        <MenuSheet title={menu === "requests" ? "Anfragen" : "Mehr"} onClose={close}>
          {menu === "requests" ? (
            <>
              {requests.failed && <p className="pb-2 text-xs text-vanilla/60">Einige Zahlen konnten gerade nicht geladen werden.</p>}
              <div className="divide-y divide-champagne/10">
                {REQUEST_ENTRIES.map(({ to, title, hint, Icon, count }) => (
                  <Link key={to} to={to} onClick={close} className="flex min-h-12 items-center gap-3 py-2.5 text-vanilla hover:text-champagne">
                    <Icon size={18} className="shrink-0 text-champagne" />
                    <span className="flex-1 text-sm">
                      {title}
                      {hint && <span className="block text-xs text-vanilla/50">{hint}</span>}
                    </span>
                    {requests.counts[count] > 0 && <CountBadge value={requests.counts[count]} />}
                    <ChevronRight size={15} className="shrink-0 text-vanilla/40" />
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {MORE_ENTRIES.map(({ to, title, Icon }) => (
                <Link key={to} to={to} onClick={close} className="flex min-h-12 items-center gap-2.5 border border-champagne/20 px-3 py-2.5 text-sm leading-tight text-vanilla hover:border-champagne/60">
                  <Icon size={17} className="shrink-0 text-champagne" />
                  <span className="min-w-0 break-words">{title}</span>
                </Link>
              ))}
            </div>
          )}
        </MenuSheet>
      )}

      <nav
        data-admin-bottom-nav
        aria-label="Admin-Leiste"
        className="fixed inset-x-0 bottom-0 z-[45] border-t border-champagne/30 bg-anthracite/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md print:hidden"
      >
        <div className="mx-auto grid h-16 max-w-xl grid-cols-5">
          <Link to="/admin" onClick={close} className={itemClass(active === "home")}><ItemContent Icon={Home} label="Übersicht" /></Link>
          <button type="button" aria-expanded={menu === "requests"} onClick={() => setMenu(menu === "requests" ? null : "requests")} className={itemClass(active === "requests")}>
            <ItemContent Icon={Mail} label="Anfragen" count={requests.total} />
          </button>
          <Link to="/admin/terminplan" onClick={close} className={itemClass(active === "appointments")}><ItemContent Icon={CalendarClock} label="Termine" /></Link>
          <Link to="/admin/statistik" onClick={close} className={itemClass(active === "stats")}><ItemContent Icon={BarChart3} label="Statistik" /></Link>
          <button type="button" aria-expanded={menu === "more"} onClick={() => setMenu(menu === "more" ? null : "more")} className={itemClass(active === "more")}>
            <ItemContent Icon={MoreHorizontal} label="Mehr" />
          </button>
        </div>
      </nav>
    </>
  );
}

const itemClass = (active: boolean) =>
  `flex flex-col items-center justify-center gap-1 transition-colors ${active ? "text-champagne" : "text-vanilla/65 hover:text-champagne"}`;

function ItemContent({ Icon, label, count = 0 }: { Icon: Icon; label: string; count?: number }) {
  return (
    <>
      <span className="relative">
        <Icon size={21} strokeWidth={1.6} />
        {count > 0 && <span className="absolute -right-3.5 -top-2"><CountBadge value={count} /></span>}
      </span>
      <span className="text-[0.7rem] leading-none">{label}</span>
    </>
  );
}

function CountBadge({ value }: { value: number }) {
  return (
    <span className="inline-flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full bg-champagne px-1 text-[0.65rem] font-semibold leading-none text-anthracite">
      {value > 99 ? "99+" : value}
      <span className="sr-only"> offen</span>
    </span>
  );
}

function MenuSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[44] flex items-end bg-black/65" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto mb-[calc(4rem+env(safe-area-inset-bottom))] max-h-[70vh] w-full max-w-xl overflow-y-auto overscroll-contain border-t border-champagne/30 bg-card px-5 pb-5 pt-4"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-2xl text-champagne">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="-mr-2 p-2.5 text-vanilla/60 hover:text-champagne"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
