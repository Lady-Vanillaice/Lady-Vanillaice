import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy } from "lucide-react";
import { formatEuro } from "@/lib/latex-surcharge";
import { getPaymentLink } from "@/lib/payment-link.functions";

/** Anzahlung in der Buchung: PayPal-Link zum Kopieren. amount null = Betrag trägt der Kunde ein. */
export function PaymentLinkBox({ bookingId, amount, english }: { bookingId: string; amount: number | null; english: boolean }) {
  const load = useServerFn(getPaymentLink);
  const [copied, setCopied] = useState("");
  const q = useQuery({ queryKey: ["admin-payment-link", bookingId, amount], queryFn: () => load({ data: { id: bookingId, amount } }) });
  if (q.error) return <p role="alert" className="text-sm text-destructive">Der PayPal-Link konnte nicht geladen werden.</p>;
  if (!q.data) return null;
  const url = english ? `${q.data.url}?lang=en` : q.data.url;

  return (
    <div className="border border-champagne/25 p-3">
      <div className="text-sm text-vanilla">PayPal-Link über {amount ? formatEuro(amount) : "offenen Betrag"}</div>
      <p className="mt-1 text-sm text-vanilla/65">
        {amount ? "Der Kunde tippt ihn an, Betrag und Empfänger sind schon eingetragen." : "Der Empfänger ist schon eingetragen, den Betrag gibt der Kunde selbst ein."}
      </p>
      <button
        type="button"
        onClick={async () => {
          try { await navigator.clipboard.writeText(url); setCopied(url); } catch { window.prompt("Link kopieren:", url); }
        }}
        className="mt-3 inline-flex min-h-11 items-center gap-2 border border-champagne/40 px-3 py-2 text-sm text-champagne hover:bg-champagne/10"
      >
        {copied === url ? <><Check size={15} /> Kopiert</> : <><Copy size={15} /> Link kopieren</>}
      </button>
    </div>
  );
}
