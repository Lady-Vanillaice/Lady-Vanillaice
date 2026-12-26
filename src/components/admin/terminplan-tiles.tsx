import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, Luggage, Users } from "lucide-react";
import { listPackingList } from "@/lib/packing-list.functions";
import { openPackingCount } from "@/lib/packing-list";

const tileClass =
  "group flex flex-col items-center justify-center gap-1.5 border border-champagne/35 bg-card px-2 py-3 text-center transition hover:border-champagne";
const labelClass = "text-xs leading-tight text-vanilla/85 group-hover:text-champagne";

/** Kleine Icons oben im Terminplan. Vorbereitung, Langzeit und Custom Content stehen seit 26.12.2026 unten unter „Termine“. */
export function TerminplanTiles() {
  const packingFn = useServerFn(listPackingList);
  const packingQ = useQuery({ queryKey: ["packing-list"], queryFn: () => packingFn(), refetchInterval: 5 * 60_000 });
  const packingOpen = packingQ.data ? openPackingCount(packingQ.data) : undefined;

  return (
    <nav aria-label="Terminplan-Bereiche" className="mb-8 grid grid-cols-3 gap-2">
      <Link to="/admin/packliste" className={tileClass}>
        <Luggage size={20} className="text-champagne" />
        <span className={labelClass}>Packliste</span>
        <span className="text-[0.65rem] text-vanilla/50">
          {packingOpen === undefined ? "…" : packingOpen === 0 ? "alles gepackt" : `${packingOpen} offen`}
        </span>
      </Link>
      <Link to="/admin/termin-extern" className={tileClass}>
        <CalendarPlus size={20} className="text-champagne" />
        <span className={labelClass}>Externer Termin</span>
      </Link>
      <Link to="/admin/bi-session" className={tileClass}>
        <Users size={20} className="text-champagne" />
        <span className={labelClass}>Bi-Session</span>
      </Link>
    </nav>
  );
}
