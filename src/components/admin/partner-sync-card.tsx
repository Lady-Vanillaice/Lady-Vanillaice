import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, RefreshCw } from "lucide-react";
import { partnerGuide } from "@/lib/partner-guide";
import { getPartnerSync, runPartnerSync } from "@/lib/partner-sync.functions";

/** Verbindung mit Jolies Kalender: Stand, Abgleich von Hand, Link für Jolie. */
export function PartnerSyncCard() {
  const queryClient = useQueryClient();
  const load = useServerFn(getPartnerSync);
  const run = useServerFn(runPartnerSync);
  const [copied, setCopied] = useState<"guide" | "link" | null>(null);
  const stateQ = useQuery({ queryKey: ["partner-sync"], queryFn: () => load() });
  const sync = useMutation({
    mutationFn: () => run(),
    onSettled: () => queryClient.invalidateQueries(),
  });
  const link = stateQ.data ? `https://www.lady-vanillaice.com${stateQ.data.feedPath}` : "";
  const time = stateQ.data?.lastOk
    ? new Date(stateQ.data.lastOk).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" })
    : null;

  const guide = stateQ.data ? partnerGuide(stateQ.data.apiKey) : "";

  async function copy(kind: "guide" | "link") {
    try {
      await navigator.clipboard.writeText(kind === "guide" ? guide : link);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Zwischenablage gesperrt: Der Text steht darunter und lässt sich markieren.
    }
  }

  return (
    <div className="space-y-3 border border-champagne/20 bg-card p-4 text-sm text-vanilla/70">
      <div>
        <span className="eyebrow block text-champagne">Verbunden mit Jolie Berrie</span>
        <p className="mt-1">
          Bestätigt Jolie einen Duo-Termin mit dir, steht er kurz danach in deinem Terminplan. Du bekommst eine Nachricht, trägst deinen Betrag ein und bestätigst ihn. Hat Jolie an eurem Tag einen eigenen Termin, siehst du die Uhrzeit im Terminplan, im Kalender und auf dem Handy.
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
            {sync.data.singles > 0 ? `Abgeglichen. Eigene Termine von Jolie an euren Tagen: ${sync.data.singles}` : "Alles aktuell, Jolie hat keine eigenen Termine an euren Tagen"}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={sync.isPending} onClick={() => sync.mutate()} className="btn-outline-gold !py-2 !px-3 !text-[0.65rem]">
          <RefreshCw size={13} /> {sync.isPending ? "Gleicht ab …" : "Jetzt abgleichen"}
        </button>
        <button type="button" disabled={!guide} onClick={() => copy("guide")} className="btn-gold !py-2 !px-3 !text-[0.65rem]">
          <Copy size={13} /> {copied === "guide" ? "Kopiert" : "Anleitung für Jolie kopieren"}
        </button>
      </div>
      <p className="text-xs text-vanilla/50">
        In der Anleitung steht ein geheimer Schlüssel. Damit sieht Jolie alle Kundenangaben (auch Safeword und Gesundheit)
        eurer gemeinsamen Duo-Termine, aber keine Beträge und keine internen Vermerke. Nur direkt an Jolie schicken.
      </p>
      {guide && (
        <details className="text-xs">
          <summary className="cursor-pointer text-champagne">Anleitung ansehen</summary>
          <pre className="mt-2 max-h-80 select-all overflow-auto whitespace-pre-wrap break-words border border-champagne/15 p-3 font-sans text-vanilla/70">{guide}</pre>
        </details>
      )}
      {link && (
        <details className="text-xs">
          <summary className="cursor-pointer text-champagne">Einfacher Kalender-Link (nur Uhrzeiten, ohne Kundendaten)</summary>
          <p className="mt-2 select-all break-all font-mono text-vanilla/50">{link}</p>
          <button type="button" onClick={() => copy("link")} className="mt-2 text-champagne underline">
            {copied === "link" ? "Kopiert" : "Link kopieren"}
          </button>
        </details>
      )}
    </div>
  );
}
