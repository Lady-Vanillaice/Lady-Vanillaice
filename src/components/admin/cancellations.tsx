import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarX2, Check } from "lucide-react";
import { dismissCancellation, getCancellations } from "@/lib/appointment-page.functions";
import { useAppointment } from "@/components/admin/appointment-messages";
import { cancelSummary } from "@/lib/cancellation-rules";

type Cancellation = Omit<Awaited<ReturnType<typeof getCancellations>>[number], "id" | "guestName">;

const euro = (n: number) => `${n.toLocaleString("de-DE")} €`;
const when = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

/** Welche Regel gilt, was ist bezahlt, was ist noch offen? */
function CancelDetails({ c }: { c: Cancellation }) {
  const { rule, detail } = cancelSummary(c);
  return (
    <>
      <p className="text-sm text-vanilla/60">Termin: {when(c.start)} Uhr · storniert: {when(c.at)} Uhr</p>
      <p className="mt-2 text-sm text-champagne">{rule}</p>
      <p className="text-sm text-vanilla/80">{detail}</p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {([["Gesamt", c.total, ""], ["Bezahlt", c.paid, "text-green-300"], ["Noch fällig", c.due, c.due > 0 ? "text-red-300" : ""]] as const).map(([label, value, color]) => (
          <div key={label} className="border border-champagne/20 bg-background/50 px-1 py-2">
            <dt className="text-xs text-vanilla/60">{label}</dt>
            <dd className={`mt-0.5 tabular-nums lining-nums text-vanilla ${color}`}>{euro(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs leading-relaxed text-vanilla/60">
        Die Zeit ist im Kalender wieder frei.
        {c.outcome === "credit" && " Er steht bei den Anfragen unter „Neuer Termin“."}
        {c.due > 0 && " Den PayPal-Knopf sieht er auf seiner Seite. Ist das Geld da, trag es in der Buchung als Restzahlung ein."}
        {c.isDuo && " Duo: Sag bitte auch deiner Kollegin Bescheid."}
      </p>
    </>
  );
}

/** Startseite: Kunden, die auf der Countdown-Seite selbst storniert haben. */
export function CancellationReminder() {
  const qc = useQueryClient();
  const load = useServerFn(getCancellations);
  const dismiss = useServerFn(dismissCancellation);
  const q = useQuery({ queryKey: ["cancellations"], queryFn: () => load(), refetchInterval: 2 * 60_000 });
  const mut = useMutation({
    mutationFn: (id: string) => dismiss({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cancellations"] }),
  });
  const list = q.data ?? [];
  if (!list.length) return null;
  return (
    <div className="border-2 border-bordeaux bg-bordeaux/15 p-4 sm:col-span-2">
      <h2 className="flex items-center gap-2 font-display text-xl text-vanilla">
        <CalendarX2 size={20} className="shrink-0" /> Kunde hat storniert ({list.length})
      </h2>
      <ul className="mt-1 divide-y divide-champagne/15">
        {list.map((c) => (
          <li key={c.id} className="py-3">
            <p className="break-words text-lg text-vanilla">{c.guestName}</p>
            <CancelDetails c={c} />
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <Link to="/admin/buchung/$id" params={{ id: c.id }} className="flex items-center justify-center border border-champagne/40 px-2 py-2.5 text-champagne hover:bg-champagne/10">Buchung öffnen</Link>
              <button type="button" disabled={mut.isPending} onClick={() => mut.mutate(c.id)} className="flex items-center justify-center gap-1.5 border border-champagne/40 px-2 py-2.5 text-champagne hover:bg-champagne/10 disabled:opacity-40">
                <Check size={15} className="shrink-0" /> Erledigt
              </button>
            </div>
          </li>
        ))}
      </ul>
      {mut.error && <p role="alert" className="mt-2 text-sm text-red-300">{(mut.error as Error).message}</p>}
    </div>
  );
}

/** Buchung: bleibt dort stehen, auch wenn die Karte auf der Startseite abgehakt ist. */
export function CancellationNotice({ bookingId }: { bookingId: string }) {
  const c = useAppointment(bookingId).data?.cancellation;
  if (!c) return null;
  return (
    <aside className="mb-6 border-2 border-bordeaux bg-bordeaux/15 p-4 sm:p-5">
      <h2 className="mb-1 flex items-center gap-2 font-display text-xl text-vanilla"><CalendarX2 size={20} className="shrink-0" /> Kunde hat selbst storniert</h2>
      <CancelDetails c={c} />
    </aside>
  );
}
