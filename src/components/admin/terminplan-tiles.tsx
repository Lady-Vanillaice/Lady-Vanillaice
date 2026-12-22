import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, Crown, Luggage, MessageCircleHeart, Sparkles, Users } from "lucide-react";
import { addDaysToKey, berlinDayKey } from "@/lib/berlin-day";
import { listLongtermClients } from "@/lib/longterm.functions";
import { listPackingList } from "@/lib/packing-list.functions";
import { openPackingCount } from "@/lib/packing-list";
import { listPreparationClients, listPreparationRequests } from "@/lib/preparation.functions";

const tileClass =
  "group flex flex-col items-center justify-center gap-1.5 border border-champagne/35 bg-card px-2 py-3 text-center transition hover:border-champagne";
const labelClass = "text-xs leading-tight text-vanilla/85 group-hover:text-champagne";

/** Kleine Icons oben im Terminplan (Wunsch 22.12.2026): jedes öffnet eine eigene Seite. */
export function TerminplanTiles() {
  const longtermFn = useServerFn(listLongtermClients);
  const prepFn = useServerFn(listPreparationClients);
  const requestsFn = useServerFn(listPreparationRequests);
  const packingFn = useServerFn(listPackingList);
  const longtermQ = useQuery({ queryKey: ["longterm-clients"], queryFn: () => longtermFn(), refetchInterval: 5 * 60_000 });
  const prepQ = useQuery({ queryKey: ["preparation-clients"], queryFn: () => prepFn(), refetchInterval: 5 * 60_000 });
  const requestsQ = useQuery({ queryKey: ["preparation-requests"], queryFn: () => requestsFn(), refetchInterval: 5 * 60_000 });
  const packingQ = useQuery({ queryKey: ["packing-list"], queryFn: () => packingFn(), refetchInterval: 5 * 60_000 });
  const packingOpen = packingQ.data ? openPackingCount(packingQ.data) : undefined;
  const todayKey = berlinDayKey(new Date());
  const longtermCount = longtermQ.data?.filter((c) => c.bis >= todayKey).length;
  // Wie auf der Seite selbst: nach der Session noch 3 Tage mitzählen.
  const prepCount = prepQ.data?.filter((c) => c.sessionKey >= addDaysToKey(todayKey, -3)).length;
  const openRequests = requestsQ.data?.filter((r) => r.status === "open").length ?? 0;
  const running = (count: number | undefined) => (count === undefined ? "…" : count === 0 ? "niemand" : `${count} aktiv`);

  return (
    <nav aria-label="Terminplan-Bereiche" className="mb-8 grid grid-cols-6 gap-2">
      <Link to="/admin/vorbereitung" className={`${tileClass} col-span-2`}>
        <MessageCircleHeart size={20} className="text-champagne" />
        <span className={labelClass}>Vorbereitung</span>
        <span className={`text-[0.65rem] ${openRequests ? "text-amber-200" : "text-vanilla/50"}`}>
          {openRequests ? `${openRequests} neue ${openRequests === 1 ? "Anfrage" : "Anfragen"}` : running(prepCount)}
        </span>
      </Link>
      <Link to="/admin/langzeit" className={`${tileClass} col-span-2`}>
        <Crown size={20} className="text-champagne" />
        <span className={labelClass}>Langzeit</span>
        <span className="text-[0.65rem] text-vanilla/50">{running(longtermCount)}</span>
      </Link>
      <Link to="/admin/packliste" className={`${tileClass} col-span-2`}>
        <Luggage size={20} className="text-champagne" />
        <span className={labelClass}>Packliste</span>
        <span className="text-[0.65rem] text-vanilla/50">
          {packingOpen === undefined ? "…" : packingOpen === 0 ? "alles gepackt" : `${packingOpen} offen`}
        </span>
      </Link>
      <Link to="/admin/termin-extern" className={`${tileClass} col-span-2`}>
        <CalendarPlus size={20} className="text-champagne" />
        <span className={labelClass}>Externer Termin</span>
      </Link>
      <Link to="/admin/bi-session" className={`${tileClass} col-span-2`}>
        <Users size={20} className="text-champagne" />
        <span className={labelClass}>Bi-Session</span>
      </Link>
      <Link to="/admin/custom-content" className={`${tileClass} col-span-2`}>
        <Sparkles size={20} className="text-champagne" />
        <span className={labelClass}>Custom Content</span>
      </Link>
    </nav>
  );
}
