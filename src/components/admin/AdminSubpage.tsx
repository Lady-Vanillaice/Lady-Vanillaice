import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

/**
 * Unterseite im Admin mit Zurück-Pfeil ganz oben.
 * Der große Abstand oben (pt-28) hält den Pfeil unter der festen Kopfzeile,
 * damit er nie hinter dem Logo liegt (Wunsch 22.12.2026, gilt für alle Seiten).
 */
export function AdminSubpage({
  title,
  backTo = "/admin/terminplan",
  backLabel = "Terminplan",
  children,
}: {
  title: ReactNode;
  backTo?: LinkProps["to"];
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-h-screen pt-28 pb-16">
      <div className="container-luxe max-w-3xl">
        <Link to={backTo} className="btn-outline-gold !py-3 !px-4 !text-[0.65rem]">
          <ArrowLeft size={16} /> {backLabel}
        </Link>
        <h1 className="mb-6 mt-8 font-display text-4xl leading-tight text-vanilla">{title}</h1>
        {children}
      </div>
    </section>
  );
}
