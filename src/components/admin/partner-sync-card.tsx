import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, RefreshCw } from "lucide-react";
import { getPartnerSync, runPartnerSync } from "@/lib/partner-sync.functions";

/** Verbindung mit Jolies Kalender: Stand, Abgleich von Hand, Link für Jolie. */
export function PartnerSyncCard() {
  const queryClient = useQueryClient();
  const load = useServerFn(getPartnerSync);
  const run = useServerFn(runPartnerSync);
  const [copied, setCopied] = useState(false);
  const stateQ = useQuery({ queryKey: ["partner-sync"], queryFn: () => load() });
  const sync = useMutation({
    mutationFn: () => run(),
    onSettled: () => queryClient.invalidateQueries(),
  });
  const link = stateQ.data ? `https://www.lady-vanillaice.com${stateQ.data.feedPath}` : "";
  const time = stateQ.data?.lastOk
    ? new Date(stateQ.data.lastOk).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" })
    : null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Zwischenablage gesperrt: Der Link steht darunter und lässt sich markieren.
    }
  }

  return (
    <div className="space-y-3 border border-champagne/20 bg-card p-4 text-sm text-vanilla/70">
      <div>
        <span className="eyebrow block text-champagne">Verbunden mit Jolie Berrie</span>
        <p className="mt-1">
          Bestätigt Jolie einen Termin an eurem Duo-Tag, steht er nach spätestens 10 Minuten in deinem Terminplan.
        </p>
        <p className="mt-1 text-xs text-vanilla/50">
          {time ? `Zuletzt abgeglichen: ${time} Uhr` : "Noch nicht abgeglichen"}
        </p>
        {(stateQ.data?.lastError || stateQ.error || sync.error) && (
          <p className="mt-1 text-xs text-red-300">
            {stateQ.data?.lastError ?? (stateQ.error ?? sync.error)?.message}
          </p>
        )}
        {sync.data && !sync.data.lastError && (
          <p className="mt-1 text-xs text-emerald-300/80">
            {sync.data.imported > 0 ? `${sync.data.imported} neue Termine eingetragen` : "Alles aktuell, nichts Neues"}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={sync.isPending} onClick={() => sync.mutate()} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">
          <RefreshCw size={13} /> {sync.isPending ? "Gleicht ab …" : "Jetzt abgleichen"}
        </button>
        <button type="button" disabled={!link} onClick={copyLink} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">
          <Copy size={13} /> {copied ? "Kopiert" : "Kalender-Link für Jolie kopieren"}
        </button>
      </div>
      {link && <p className="select-all break-all font-mono text-xs text-vanilla/50">{link}</p>}
      <p className="text-xs text-vanilla/50">
        Der Link zeigt nur eure Duo-Termine mit Uhrzeit und Ort, keine Kundennamen, Wünsche oder Preise. Nur an Jolie geben.
      </p>
    </div>
  );
}
