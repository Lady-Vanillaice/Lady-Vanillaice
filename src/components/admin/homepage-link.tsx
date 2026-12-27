import { Link } from "@tanstack/react-router";
import { Globe } from "lucide-react";

/** Knopf in der Admin-Übersicht: öffnet die öffentliche Startseite. */
export function HomepageButton() {
  return (
    <Link to="/" className="btn-outline-gold shrink-0 !px-3.5 !py-2.5 !text-[0.65rem]">
      <Globe size={14} /> Zur Homepage
    </Link>
  );
}
