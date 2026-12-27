import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UserRound } from "lucide-react";
import type { PartnerSingle } from "@/lib/partner-sync";
import { listPartnerSingles } from "@/lib/partner-sync.functions";

const hm = (ms: number) => new Date(ms).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });

function usePartnerSingles() {
  const listFn = useServerFn(listPartnerSingles);
  return useQuery({ queryKey: ["partner-singles"], queryFn: () => listFn(), refetchInterval: 5 * 60_000 }).data ?? [];
}

function SingleLine({ item, date = false }: { item: PartnerSingle; date?: boolean }) {
  return (
    <div className="flex items-start gap-2 border border-sky-300/40 bg-sky-300/10 px-3 py-2 text-sm">
      <UserRound size={15} className="mt-0.5 shrink-0 text-sky-200" />
      <div>
        <div className="text-vanilla">
          {date ? `${item.dayKey.split("-").reverse().join(".")} · ` : ""}{hm(item.startMs)}–{hm(item.endMs)} Uhr · Jolie: {item.sicher ? "Single-Termin" : "eigener Termin"}
        </div>
        <div className="text-xs text-vanilla/60">
          {item.frei ? "Du kannst dir hier selbst einen Single-Termin eintragen." : "Du hast in dieser Zeit selbst einen Termin."}
          {item.sicher ? "" : " Vermutlich Single, Jolies Seite hat die Art nicht mitgeschickt."}
        </div>
      </div>
    </div>
  );
}

/** Jolies eigene Termine an einem gemeinsamen Tag (nur Uhrzeiten). */
export function PartnerSinglesForDay({ dayKey, className = "" }: { dayKey: string; className?: string }) {
  const items = usePartnerSingles().filter((item) => item.dayKey === dayKey);
  if (!items.length) return null;
  return <div className={`space-y-2 ${className}`}>{items.map((item) => <SingleLine key={item.startMs} item={item} />)}</div>;
}

/** Tage, die in der Liste sonst nicht vorkommen, weil dort noch kein eigener Termin steht. */
export function PartnerSinglesOtherDays({ shownDays }: { shownDays: string[] }) {
  const items = usePartnerSingles().filter((item) => !shownDays.includes(item.dayKey));
  if (!items.length) return null;
  return <div className="mb-8 space-y-2">{items.map((item) => <SingleLine key={item.startMs} item={item} date />)}</div>;
}
