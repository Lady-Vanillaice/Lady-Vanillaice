import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Globe } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const FLAG = "lvi-from-admin";

/** Merkt sich, dass dieses Fenster gerade im Admin war (für den Knopf „Zum Admin“ auf der Homepage). */
export function rememberAdminVisit() {
  try { window.sessionStorage.setItem(FLAG, "1"); } catch { /* Speicher gesperrt */ }
}

/** Knopf in der Admin-Übersicht: öffnet die öffentliche Startseite. */
export function HomepageButton() {
  return (
    <Link to="/" className="btn-outline-gold shrink-0 !px-3.5 !py-2.5 !text-[0.65rem]">
      <Globe size={14} /> Zur Homepage
    </Link>
  );
}

/**
 * Auf der öffentlichen Seite unten links: zurück in den Admin. In der App auf dem
 * Startbildschirm gibt es keinen Zurück-Knopf. Besucher sehen ihn nie, weil er
 * nur erscheint, wenn dasselbe Fenster vorher im Admin war.
 */
export function BackToAdminButton() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [show, setShow] = useState(false);

  useEffect(() => {
    let fromAdmin = false;
    try { fromAdmin = window.sessionStorage.getItem(FLAG) === "1"; } catch { /* Speicher gesperrt */ }
    setShow(fromAdmin && !/^\/(admin|auth)(\/|$)/.test(pathname));
  }, [pathname]);

  // Immer mithören: Abmelden passiert meist im Admin, wo der Knopf gerade nicht sichtbar ist.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      try { window.sessionStorage.removeItem(FLAG); } catch { /* Speicher gesperrt */ }
      setShow(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!show) return null;
  return (
    <Link
      to="/admin"
      className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-5 z-40 inline-flex items-center gap-2 border border-champagne/60 bg-anthracite/95 px-4 py-3 text-xs text-champagne shadow-lg hover:border-champagne print:hidden [[data-menu-open]_&]:hidden"
    >
      <ArrowLeft size={14} /> Zum Admin
    </Link>
  );
}
