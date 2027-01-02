import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { cancelAppointment, type getAppointmentPage } from "@/lib/appointment-page.functions";

type View = NonNullable<Awaited<ReturnType<typeof getAppointmentPage>>>;
type Payment = NonNullable<View["payment"]>;
type Cancel = NonNullable<View["cancel"]>;
type Cancelled = NonNullable<View["cancelled"]>;
type Tr = (de: string, en: string) => string;

const euro = (n: number, en: boolean) => `${n.toLocaleString(en ? "en-GB" : "de-DE")} €`;
const card = "border border-champagne/25 bg-card p-4 sm:p-5";

function Row({ label, hint, value, done, strong }: { label: string; hint?: string; value: string; done?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="min-w-0 text-[0.95rem] text-vanilla">
        {label}
        {hint && <span className={`mt-0.5 flex items-center gap-1.5 text-sm ${done ? "text-green-300" : "text-vanilla/60"}`}>{done && <Check size={15} strokeWidth={3} className="shrink-0" />}{hint}</span>}
      </dt>
      <dd className={`shrink-0 tabular-nums lining-nums ${strong ? "font-display text-2xl text-champagne" : "text-[0.95rem] text-vanilla"}`}>{value}</dd>
    </div>
  );
}

/** Auf einen Blick: Gesamtbetrag, Anzahlung und was noch offen ist. */
export function PaymentOverview({ payment: p, en, tr }: { payment: Payment; en: boolean; tr: Tr }) {
  return (
    <div className={card}>
      <h2 className="font-display text-xl text-vanilla">{tr("Deine Zahlung", "Your payment")}</h2>
      <dl className="mt-2 divide-y divide-champagne/10">
        <Row label={tr("Gesamtbetrag", "Total")} value={euro(p.total, en)} />
        {!p.noDeposit && (
          <Row label={tr("Anzahlung", "Deposit")} value={euro(p.deposit, en)} done={p.depositPaid}
            hint={p.depositPaid ? tr("Bezahlt", "Paid") : tr("Noch offen", "Still open")} />
        )}
        {p.rest > 0 && (
          <Row label={tr("Restbetrag", "Remaining amount")} value={euro(p.rest, en)} done={p.restPaid} strong={!p.restPaid}
            hint={p.restPaid ? tr("Bezahlt", "Paid") : p.restInCash ? tr("Zahlst du vor Beginn in bar", "You pay this in cash before we start") : tr("Noch offen", "Still open")} />
        )}
      </dl>
    </div>
  );
}

/** Ganz unten: Absagebedingungen und Knopf zum Stornieren. */
export function CancelCard({ token, cancel: c, en, tr }: { token: string; cancel: Cancel; en: boolean; tr: Tr }) {
  const qc = useQueryClient();
  const send = useServerFn(cancelAppointment);
  // Die Regel, die er beim Öffnen gesehen hat. Ändert sie sich währenddessen, muss er neu zustimmen.
  const [asking, setAsking] = useState<Pick<Cancel, "outcome" | "due"> | null>(null);
  const key = ["appointment-page", token];
  const due = c.outcome === "full" ? c.due : 0;
  const mut = useMutation({
    mutationFn: () => send({ data: { token, lang: en ? "en" : "de", expected: c.outcome, expectedDue: due } }),
    onMutate: () => qc.cancelQueries({ queryKey: key }),
    onSuccess: (next) => { qc.setQueryData(key, next); window.scrollTo({ top: 0, behavior: "smooth" }); },
  });
  const open = asking !== null && asking.outcome === c.outcome && asking.due === due;

  const until = c.creditUntil
    ? new Date(c.creditUntil).toLocaleString(en ? "en-GB" : "de-DE", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })
    : null;
  const late = tr("Nichterscheinen oder mehr als 20 Minuten Verspätung", "No-show or more than 20 minutes late");
  const terms = [
    {
      id: "credit",
      title: tr("Bis 48 Stunden vorher", "Up to 48 hours before"),
      text: tr("Deine Anzahlung bleibt erhalten und wird einmalig auf einen neuen Termin angerechnet.", "Your deposit is kept and credited once towards a new appointment."),
      extra: c.creditUsed
        ? tr("Deine Anzahlung wurde schon einmal übernommen. Ein zweites Mal geht das nicht.", "Your deposit has already been carried over once. This isn't possible a second time.")
        : until && tr(`Bei dir bis ${until} Uhr.`, `For you: until ${until}.`),
    },
    {
      id: "forfeit",
      title: c.fullPrice ? tr("Weniger als 48 Stunden vorher", "Less than 48 hours before") : `${tr("Weniger als 48 Stunden vorher", "Less than 48 hours before")}, ${en ? late.charAt(0).toLowerCase() + late.slice(1) : late}`,
      text: tr("Deine Anzahlung verfällt.", "Your deposit is forfeited."),
      extra: null,
    },
    ...(c.fullPrice ? [{
      id: "full",
      title: `${tr("Am Tag des Termins", "On the day of the appointment")}, ${en ? late.charAt(0).toLowerCase() + late.slice(1) : late}`,
      text: tr("Der gesamte vereinbarte Tribut ist zu zahlen. Deine Anzahlung wird darauf angerechnet.", "The full agreed tribute is payable. Your deposit is credited towards it."),
      extra: null,
    }] : []),
  ];

  const consequence = {
    free: tr("Du hast noch nichts bezahlt. Die Stornierung kostet dich nichts.", "You haven't paid anything yet. Cancelling costs you nothing."),
    credit: tr(`Deine bezahlten ${euro(c.paid, en)} bleiben erhalten. Ich rechne sie einmalig auf einen neuen Termin an.`, `The ${euro(c.paid, en)} you paid is kept. I will credit it once towards a new appointment.`),
    forfeit: c.restPaid
      ? tr("Deine Anzahlung verfällt und wird nicht auf einen neuen Termin übernommen. Wegen des Restbetrags, den du schon bezahlt hast, melde ich mich bei dir.", "Your deposit is forfeited and will not be credited towards a new appointment. I will contact you about the remaining amount you have already paid.")
      : tr(`Deine Anzahlung von ${euro(c.paid, en)} verfällt. Du bekommst sie nicht zurück, und sie wird nicht auf einen neuen Termin übernommen. Mehr musst du nicht zahlen.`, `Your deposit of ${euro(c.paid, en)} is forfeited. It is not refunded and not credited towards a new appointment. You don't have to pay anything more.`),
    full: due > 0
      ? tr(`Dein Termin ist heute, deshalb ist der volle Betrag fällig. ${c.paid > 0 ? `${euro(c.paid, en)} hast du schon bezahlt. ` : ""}Noch zu zahlen: ${euro(due, en)}. Den PayPal-Link bekommst du gleich danach hier.`, `Your appointment is today, so the full amount is due. ${c.paid > 0 ? `You have already paid ${euro(c.paid, en)}. ` : ""}Still to pay: ${euro(due, en)}. You'll get the PayPal link here right afterwards.`)
      : tr("Dein Termin ist heute, deshalb ist der volle Betrag fällig. Du hast schon alles bezahlt. Das Geld wird nicht erstattet.", "Your appointment is today, so the full amount is due. You have already paid everything. The money is not refunded."),
  }[c.outcome];

  return (
    <div className={card}>
      <h2 className="font-display text-xl text-vanilla">{tr("Absagebedingungen", "Cancellation terms")}</h2>
      <ul className="mt-2 divide-y divide-champagne/10">
        {terms.map((t) => {
          const now = t.id === c.outcome;
          return (
            <li key={t.id} className="py-3 text-sm leading-relaxed">
              {now && <span className="mb-1 inline-block bg-champagne px-2 py-0.5 text-xs text-anthracite">{tr("Gilt gerade für dich", "Applies to you right now")}</span>}
              <span className="block text-[0.95rem] text-vanilla">{t.title}</span>
              <span className="block text-vanilla/70">{t.text}</span>
              {t.extra && <span className="block text-champagne">{t.extra}</span>}
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-vanilla/60">
        {tr("Eine Auszahlung ist ausgeschlossen. Alles Weitere steht in den ", "Refunds are excluded. Everything else is in the ")}
        <Link to="/agb" className="text-champagne underline underline-offset-4">{tr("AGB", "terms and conditions")}</Link>.
      </p>

      {open ? (
        <div className="mt-4 border border-champagne/40 bg-champagne/10 p-4">
          <p className="font-display text-lg text-vanilla">{tr("Möchtest du wirklich stornieren?", "Do you really want to cancel?")}</p>
          <p className="mt-1 text-sm leading-relaxed text-vanilla/80">{consequence}</p>
          <div className="mt-4 grid gap-2">
            <button type="button" disabled={mut.isPending} onClick={() => mut.mutate()} className="w-full bg-bordeaux px-4 py-3.5 text-sm text-vanilla hover:brightness-110 disabled:opacity-50">
              {mut.isPending ? tr("Wird storniert…", "Cancelling…") : tr("Ja, verbindlich stornieren", "Yes, cancel for good")}
            </button>
            <button type="button" disabled={mut.isPending} onClick={() => { mut.reset(); setAsking(null); }} className="w-full border border-champagne/40 px-4 py-3.5 text-sm text-vanilla hover:bg-champagne/10">
              {tr("Nein, ich komme", "No, I'm coming")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => { mut.reset(); setAsking({ outcome: c.outcome, due }); }} className="mt-4 w-full border border-champagne/40 px-4 py-3.5 text-sm text-vanilla/80 hover:bg-champagne/10">
          {tr("Termin stornieren", "Cancel appointment")}
        </button>
      )}
      {mut.error && <p role="alert" className="mt-3 text-sm text-red-300">{errorText(mut.error, tr)}</p>}
    </div>
  );
}

const errorText = (error: unknown, tr: Tr) => {
  const msg = error instanceof Error ? error.message : "";
  return msg && msg.length < 160 && !msg.startsWith("[") ? msg : tr("Das hat nicht geklappt. Bitte versuch es noch einmal.", "That didn't work. Please try again.");
};

/** Nach der Stornierung: was mit dem Geld passiert, bei Bedarf mit PayPal-Knopf. */
export function CancelledCard({ cancelled: c, en, tr }: { cancelled: Cancelled; en: boolean; tr: Tr }) {
  const day = new Date(`${c.day}T12:00:00Z`).toLocaleDateString(en ? "en-GB" : "de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const title = {
    free: tr("Storniert", "Cancelled"),
    credit: tr("Deine Anzahlung bleibt erhalten", "Your deposit is kept"),
    forfeit: tr("Deine Anzahlung ist verfallen", "Your deposit is forfeited"),
    full: c.due > 0 ? tr("Der Restbetrag ist noch offen", "The remaining amount is still open") : tr("Es ist nichts mehr offen", "Nothing left to pay"),
  }[c.outcome];
  const text = {
    free: tr("Du musst nichts zahlen. Wenn du einen neuen Termin möchtest, schreib mir hier.", "You don't have to pay anything. If you would like a new appointment, write to me here."),
    credit: tr(`Ich rechne deine ${euro(c.paid, en)} einmalig auf einen neuen Termin an. Schreib mir hier, wann es dir passt.`, `I will credit your ${euro(c.paid, en)} once towards a new appointment. Write to me here and tell me when suits you.`),
    forfeit: c.restPaid
      ? tr("Sie wird nicht auf einen neuen Termin übernommen. Wegen des Restbetrags, den du schon bezahlt hast, melde ich mich bei dir.", "It will not be credited towards a new appointment. I will contact you about the remaining amount you have already paid.")
      : tr(`Die ${euro(c.paid, en)} werden nicht erstattet und nicht auf einen neuen Termin übernommen. Mehr musst du nicht zahlen.`, `The ${euro(c.paid, en)} is not refunded and not credited towards a new appointment. You don't have to pay anything more.`),
    full: tr("Du hast am Tag des Termins storniert. Deshalb ist der gesamte vereinbarte Tribut zu zahlen.", "You cancelled on the day of the appointment, so the full agreed tribute is payable."),
  }[c.outcome];

  return (
    <div className={card}>
      <p className="text-sm text-vanilla/60">{tr("Termin am", "Appointment on")} {day}</p>
      <h2 className="mt-1 font-display text-2xl text-vanilla">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-vanilla/75">{text}</p>
      {c.outcome === "full" && (
        <dl className="mt-2 divide-y divide-champagne/10">
          <Row label={tr("Gesamtbetrag", "Total")} value={euro(c.total, en)} />
          {c.paid > 0 && <Row label={tr("Schon bezahlt", "Already paid")} value={euro(c.paid, en)} />}
          {c.due > 0 && <Row label={tr("Noch zu zahlen", "Still to pay")} value={euro(c.due, en)} strong />}
        </dl>
      )}
      {c.due > 0 && c.payUrl && (
        <>
          <a href={en ? `${c.payUrl}?lang=en` : c.payUrl} className="btn-gold mt-3 flex w-full justify-center">{tr("Mit PayPal zahlen", "Pay with PayPal")}</a>
          <p className="mt-2 text-sm leading-relaxed text-vanilla/60">
            {c.payOpen
              ? tr("Bei einem Duo schreibe ich dir, welcher Anteil an mich geht. Diesen Betrag trägst du bei PayPal ein.", "For a duo, I will tell you which share goes to me. Please enter that amount at PayPal.")
              : tr("Betrag und Empfänger sind schon eingetragen. Sobald das Geld da ist, siehst du es hier.", "The amount and recipient are already filled in. Once the money has arrived, you'll see it here.")}
          </p>
        </>
      )}
    </div>
  );
}
