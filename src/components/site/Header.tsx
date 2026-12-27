import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronDown, Crown, Menu, X } from "lucide-react";
import { LanguageSwitcher, useT, useTr } from "@/i18n";

function Monogram({ onClick }: { onClick: () => void }) {
  return (
    <Link to="/" onClick={onClick} className="flex items-center gap-3 group">
      <div className="relative flex items-center justify-center w-12 h-12 text-champagne/40 group-hover:text-champagne transition-colors">
        <Crown size={32} strokeWidth={1.2} />
      </div>
      <div className="leading-tight">
        <div className="font-display text-sm gold-text tracking-[0.18em] uppercase whitespace-nowrap">Lady Vanilla Ice</div>
      </div>
    </Link>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const { pathname } = useLocation();
  const t = useT();
  const tr = useTr();

  const nav = [
    { to: "/ueber-mich", label: t<string>("nav.about") },
    { to: "/leistungen", label: t<string>("nav.services") },
    { to: "/preise", label: t<string>("nav.prices") },
    { to: "/kalender", label: t<string>("nav.calendar") },
    { to: "/online", label: t<string>("nav.online") },
  ] as const;

  // Aufklappmenü: erst die wichtigsten Seiten, dann die Gruppen, dann der Rest.
  const navTop = [
    { to: "/ueber-mich", label: t<string>("nav.about") },
    { to: "/preise", label: t<string>("nav.prices") },
    { to: "/kalender", label: t<string>("nav.calendar") },
    { to: "/leistungen", label: t<string>("nav.services") },
  ] as const;

  const navBottom = [
    { to: "/geschenke-wuensche", label: tr("Geschenke", "Gifts") },
    { to: "/journal", label: t<string>("nav.journal") },
    { to: "/faq", label: t<string>("nav.faq") },
    { to: "/kontakt", label: t<string>("nav.contact") },
  ] as const;

  const navGroups = [
    {
      id: "session",
      label: "Session",
      items: [
        { to: "/vorbereitung", label: tr("Vorbereitung", "Preparation") },
        { to: "/duo-sessions", label: "Duo" },
        { to: "/erfahrungsberichte", label: t<string>("nav.reviews") },
      ],
    },
    {
      id: "online",
      label: "Online",
      items: [
        { to: "/online", label: "Online" },
        { to: "/cam", label: tr("Cam-Sessions", "Cam sessions") },
        { to: "/keyholding", label: "Keyholding" },
        { to: "/langzeiterziehung", label: tr("Langzeiterziehung", "Long-term training") },
        { to: "/custom", label: t<string>("nav.custom") },
        { to: "/content-dreh", label: tr("Content Dreh", "Content shoot") },
        { to: "/fotoshooting", label: t<string>("nav.photoshoot") },
      ],
    },
    {
      id: "extras",
      label: "Extras",
      items: [
        { to: "/getragene-waesche", label: tr("Getragene Wäsche", "Worn lingerie") },
      ],
    },
  ] as const;

  // Auch beim Zurück-Wischen das Menü schließen, sonst verdeckt es die neue Seite.
  useEffect(() => setOpen(false), [pathname]);

  // Solange das Menü offen ist, sind Seite, Chat-Knopf und „Zum Admin“
  // ausgeblendet (styles.css, ChatWidget, homepage-link).
  useEffect(() => {
    document.documentElement.toggleAttribute("data-menu-open", open);
    return () => document.documentElement.removeAttribute("data-menu-open");
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleMenu = () => {
    setOpenGroup(null);
    setOpen((v) => !v);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 ${
        open
          ? "bottom-0 flex flex-col bg-[linear-gradient(to_bottom,#0b0b0c_0%,#0e0d0c_30%,#2b2114_58%,#574120_82%,#80602e_100%)]"
          : scrolled
          ? "transition-all duration-500 bg-anthracite/92 backdrop-blur-md border-b border-champagne/15"
          : "transition-all duration-500 bg-gradient-to-b from-anthracite/70 to-transparent"
      }`}
    >
      <div className="container-luxe flex shrink-0 items-center justify-between py-4">
        <Monogram onClick={() => setOpen(false)} />

        <nav className="hidden lg:flex items-center gap-6 xl:gap-10 ml-auto">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="relative text-[0.7rem] uppercase tracking-[0.2em] xl:tracking-[0.24em] text-vanilla/75 hover:text-champagne transition-colors py-2 whitespace-nowrap"
              activeProps={{ className: "text-champagne after:absolute after:left-0 after:right-0 after:bottom-0 after:h-px after:bg-champagne" }}
            >
              {item.label}
            </Link>
          ))}
          <LanguageSwitcher />
          <button
            aria-label={t<string>("nav.openMenu")}
            aria-expanded={open}
            onClick={toggleMenu}
            className="text-vanilla p-2 hover:text-champagne transition"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSwitcher />
          <button
            aria-label={t<string>("nav.openMenu")}
            onClick={toggleMenu}
            className="text-vanilla p-2 hover:text-champagne transition"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-champagne/30">
          <nav className="container-luxe flex flex-col pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {navTop.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="py-3 text-sm uppercase tracking-[0.2em] border-b border-champagne/25 text-vanilla hover:text-champagne"
                activeProps={{ className: "text-champagne" }}
              >
                {item.label}
              </Link>
            ))}
            {navGroups.map((group) => {
              const expanded = openGroup === group.id;
              return (
                <div key={group.id} className="border-b border-champagne/25">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`menu-${group.id}`}
                    onClick={() => setOpenGroup(expanded ? null : group.id)}
                    className={`flex w-full items-center justify-between py-3 text-left text-sm uppercase tracking-[0.2em] hover:text-champagne ${expanded ? "text-champagne" : "text-vanilla"}`}
                  >
                    {group.label}
                    <ChevronDown
                      size={18}
                      strokeWidth={1.5}
                      className={`text-champagne transition-transform ${expanded ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expanded && (
                    <div id={`menu-${group.id}`} className="mb-3 ml-1 flex flex-col border-l border-champagne/40 pl-5">
                      {group.items.map((item) => (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setOpen(false)}
                          className="py-2 text-[0.95rem] text-vanilla hover:text-champagne"
                          activeProps={{ className: "text-champagne" }}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {navBottom.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="py-3 text-sm uppercase tracking-[0.2em] border-b border-champagne/25 text-vanilla hover:text-champagne"
                activeProps={{ className: "text-[#F5E0A0] font-semibold" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
