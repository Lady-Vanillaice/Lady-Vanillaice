import { berlinDayKey } from "@/lib/berlin-day";
import { LinkedText } from "@/components/site/LinkedText";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Calendar, Check, Clock, Crown, Gift, MapPin, Send } from "lucide-react";
import { useLang } from "@/i18n";
import { CancelCard, CancelledCard, PaymentOverview } from "@/components/site/AppointmentCancel";
import { toEnglish } from "@/lib/email/localize";
import { getAppointmentPage, requestProfileChange, sendAppointmentChat, updateAppointmentTask } from "@/lib/appointment-page.functions";

export const Route = createFileRoute("/termin/$token")({
  validateSearch: (search: Record<string, unknown>): { lang?: "de" | "en" } =>
    search.lang === "en" || search.lang === "de" ? { lang: search.lang } : {},
  head: ({ match }) => ({
    meta: [
      { title: match.search.lang === "en" ? "Your appointment — Lady Vanilla Ice" : "Dein Termin — Lady Vanilla Ice" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AppointmentPage,
});

type View = NonNullable<Awaited<ReturnType<typeof getAppointmentPage>>>;
type Task = View["tasks"][number];
type Action = Parameters<typeof updateAppointmentTask>[0]["data"]["action"];
type Tr = (de: string, en: string) => string;

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const errorText = (error: unknown, tr: Tr) => {
  const msg = error instanceof Error ? error.message : "";
  return msg && msg.length < 160 && !msg.startsWith("[")
    ? msg
    : tr("Das hat nicht geklappt. Bitte versuch es noch einmal.", "That didn't work. Please try again.");
};

function AppointmentPage() {
  const { token } = Route.useParams();
  const { lang, setLang } = useLang();
  const en = lang === "en";
  const tr: Tr = (de, enText) => (en ? enText : de);
  const qc = useQueryClient();
  const load = useServerFn(getAppointmentPage);
  const update = useServerFn(updateAppointmentTask);
  const valid = /^[a-f0-9]{24}$/.test(token);
  const key = ["appointment-page", token];

  const q = useQuery({
    queryKey: key,
    queryFn: () => load({ data: { token } }),
    enabled: valid,
    refetchInterval: (query) => (query.state.data === null ? false : 20_000),
  });
  const act = useMutation({
    mutationFn: (action: Action) => update({ data: { token, lang: en ? "en" : "de", action } }),
    onMutate: () => qc.cancelQueries({ queryKey: key }),
    onSuccess: (view) => qc.setQueryData(key, view),
  });

  // Beim Öffnen gilt die Sprache, die beim Kunden eingestellt ist. Umschalten kann er danach selbst.
  const preset = useRef(false);
  const customerLang = q.data?.lang;
  useEffect(() => {
    if (!q.data || preset.current) return;
    preset.current = true;
    if (customerLang) setLang(customerLang, { remember: false });
  }, [q.data, customerLang, setLang]);

  const view = q.data;
  if (!valid || view === null) {
    return (
      <Message title={tr("Link nicht gefunden", "Link not found")}>
        {tr("Dieser Termin-Link ist nicht (mehr) gültig. Schreib mir einfach kurz.", "This appointment link is not valid (any more). Just send me a short message.")}
        <div className="mt-6"><Link to="/kontakt" className="btn-outline-gold">{tr("Kontakt", "Contact")}</Link></div>
      </Message>
    );
  }
  if (!view) {
    return <Message title={q.error ? tr("Kurz nicht erreichbar", "Temporarily unavailable") : tr("Dein Termin", "Your appointment")}>{q.error ? errorText(q.error, tr) : tr("Wird geladen…", "Loading…")}</Message>;
  }

  const open = view.tasks.filter((t) => !t.done).length;
  const active = view.phase === "fixed" || view.phase === "reserved";

  return (
    <section className="pt-28 pb-24">
      <div className="mx-auto w-full max-w-xl px-5 space-y-5">
        <header className="text-center">
          <h1 className="font-display text-3xl sm:text-4xl text-vanilla break-words">{tr("Hallo", "Hello")} {view.guestName}</h1>
          <p className="mt-2 text-sm text-vanilla/70">
            {view.phase === "fixed" && tr("Dein Termin bei mir steht fest.", "Your appointment with me is set.")}
            {view.phase === "reserved" && tr("Dein Termin ist vorgemerkt. Fest gebucht ist er, sobald deine Anzahlung da ist.", "Your appointment is on hold. It is booked as soon as your deposit has arrived.")}
            {view.phase === "past" && tr("Danke für deinen Besuch und dein Vertrauen.", "Thank you for your visit and your trust.")}
            {view.cancelled && tr("Du hast deinen Termin storniert.", "You have cancelled your appointment.")}
            {!view.cancelled && view.phase === "cancelled" && (view.custom ? tr("Diese Anfrage setze ich nicht um. Wenn du Fragen hast, schreib mir hier.", "I won't be fulfilling this request. If you have questions, write to me here.") : tr("Dieser Termin findet nicht statt. Wenn du Fragen hast, schreib mir hier.", "This appointment is not taking place. If you have questions, write to me here."))}
            {view.phase === "open" && view.custom === "open" && tr("Deine Custom-Anfrage ist bei mir. Preis und Zahlung stehen hier im Chat, und du kannst mir direkt schreiben.", "I have received your custom request. Price and payment are here in the chat, and you can write to me directly.")}
            {view.phase === "open" && view.custom === "paid" && tr("Deine Zahlung ist bei mir angekommen. Wenn du Fragen hast, schreib mir hier.", "I have received your payment. If you have questions, write to me here.")}
            {!view.cancelled && view.phase === "open" && !view.custom && tr("Deine Anfrage ist bei mir. Hier im Chat klären wir alles Weitere. Sobald ein Termin feststeht, siehst du ihn auch hier.", "I have received your request. We'll sort out everything else here in the chat. Once an appointment is set, you'll see it here too.")}
          </p>
        </header>

        {active && view.start && <Countdown start={view.start} end={view.end} tr={tr} />}
        {view.reservedDay && <DaysCountdown day={view.reservedDay} tr={tr} />}
        {(view.start || view.reservedDay) && <Details view={view} en={en} tr={tr} />}
        {view.cancelled && <CancelledCard cancelled={view.cancelled} en={en} tr={tr} />}
        {view.payment && <PaymentOverview payment={view.payment} en={en} tr={tr} />}

        {active && (
          <div className="border border-champagne/25 bg-card p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl text-vanilla">{tr("Das musst du noch erledigen", "What you still need to do")}</h2>
              <span className="shrink-0 text-xs text-champagne">{open === 0 ? tr("Alles erledigt", "All done") : `${view.tasks.length - open} / ${view.tasks.length}`}</span>
            </div>
            <ul className="mt-3 divide-y divide-champagne/10">
              {view.tasks.map((task) => (
                <TaskRow key={task.id} task={task} view={view} en={en} tr={tr} busy={act.isPending} onAction={(a) => act.mutate(a)} />
              ))}
            </ul>
            {act.error && <p role="alert" className="mt-3 text-sm text-red-300">{errorText(act.error, tr)}</p>}
          </div>
        )}

        {active && view.profile && <ProfileCard token={token} profile={view.profile} en={en} tr={tr} />}

        {active && <GiftHint tr={tr} />}

        <AppointmentChat token={token} view={view} en={en} tr={tr} />
        {view.cancel && <CancelCard token={token} cancel={view.cancel} en={en} tr={tr} />}
        <p className="text-center text-xs text-vanilla/50">
          {tr("Dieser Link ist nur für dich. Gib ihn bitte nicht weiter.", "This link is only for you. Please don't share it.")}
        </p>
      </div>
    </section>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-h-[70vh] pt-40 pb-20 px-6 text-center">
      <h1 className="font-display text-3xl text-vanilla">{title}</h1>
      <div className="mx-auto mt-4 max-w-md text-sm text-vanilla/70">{children}</div>
    </section>
  );
}

/** Verzierte Goldecke; für die anderen drei Ecken wird sie gespiegelt. */
function FrameCorner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className={`pointer-events-none absolute h-[4.5rem] w-[4.5rem] sm:h-24 sm:w-24 ${className}`} fill="none" stroke="url(#termin-gold)" strokeLinecap="round">
      <path d="M13 78V33c0-11 9-20 20-20h45" strokeWidth="1" />
      <path d="M13 52c14 0 22-7 22-17 0-7-5-11-10-11s-8 4-8 8 3 6 6 6 5-2 5-4" strokeWidth="1.6" />
      <path d="M52 13c0 14-7 22-17 22" strokeWidth="1.6" />
      <path d="M35 35c6 6 13 7 19 5-2-6-7-11-13-12M35 35c6 6 7 13 5 19-6-2-11-7-12-13" strokeWidth="1.3" />
      <circle cx="78" cy="13" r="2.2" fill="url(#termin-gold)" stroke="none" />
      <circle cx="13" cy="78" r="2.2" fill="url(#termin-gold)" stroke="none" />
    </svg>
  );
}

function Divider() {
  return (
    <div aria-hidden="true" className="mx-auto flex w-52 items-center gap-3">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4B483]" />
      <span className="h-2 w-2 rotate-45 bg-[#E8CFA0]" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4B483]" />
    </div>
  );
}

/** Goldrahmen für beide Countdowns. */
function CountdownFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="timer" aria-label={label} className="termin-frame relative !mt-12 px-4 pb-12 pt-14 text-center sm:px-8 sm:pb-14 sm:pt-16">
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <linearGradient id="termin-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFF1BF" /><stop offset=".35" stopColor="#D4B483" /><stop offset=".65" stopColor="#9C7440" /><stop offset="1" stopColor="#F0D78C" />
          </linearGradient>
        </defs>
      </svg>
      <span aria-hidden="true" className="termin-frame-shine" />
      <FrameCorner className="-left-1 -top-1" />
      <FrameCorner className="-right-1 -top-1 -scale-x-100" />
      <FrameCorner className="-bottom-1 -left-1 -scale-y-100" />
      <FrameCorner className="-bottom-1 -right-1 -scale-100" />
      <span aria-hidden="true" className="absolute left-1/2 top-0 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#D4B483] bg-[#120d08] shadow-[0_0_30px_rgba(212,180,131,0.35)] outline outline-1 outline-offset-4 outline-[#D4B483]/40">
        <Crown size={28} strokeWidth={1.3} className="text-[#F0D78C]" />
      </span>
      {children}
    </div>
  );
}

/** Anzahlung noch offen: nur die Tage, denn Stunden und Minuten würden die Uhrzeit verraten. */
function DaysCountdown({ day, tr }: { day: string; tr: Tr }) {
  const now = useNow();
  const days = now === null ? null : Math.max(0, Math.round((Date.parse(day) - Date.parse(berlinDayKey(new Date(now)))) / 86_400_000));
  return (
    <CountdownFrame label={tr("Tage bis zu deinem Termin", "Days until your appointment")}>
      <p className="font-display text-xl italic text-vanilla/80">{days === 0 ? tr("Du gehörst mir", "You are mine") : tr("Du gehörst mir in", "You are mine in")}</p>
      {days === 0 ? (
        <div className="gold-text my-6 font-display text-6xl sm:text-7xl">{tr("Heute", "Today")}</div>
      ) : (
        <>
          <div className="gold-text mt-1 font-display text-[8.5rem] font-medium leading-[0.95] tabular-nums lining-nums sm:text-[11rem]">{days ?? "–"}</div>
          <div className="mb-6 font-display text-3xl text-[#E8CFA0]">{days === 1 ? tr("Tag", "day") : tr("Tagen", "days")}</div>
        </>
      )}
      <Divider />
      <p className="mx-auto mt-6 max-w-xs text-sm leading-relaxed text-vanilla/70">
        {tr("Die genaue Uhrzeit und der Countdown bis auf die Sekunde erscheinen hier, sobald deine Anzahlung da ist.", "The exact time and the countdown to the second will appear here as soon as your deposit has arrived.")}
      </p>
    </CountdownFrame>
  );
}

function Countdown({ start, end, tr }: { start: string; end: string | null; tr: Tr }) {
  const now = useNow();
  const left = now === null ? null : Math.max(0, new Date(start).getTime() - now);
  const running = left === 0 && (!end || now! < new Date(end).getTime());
  const total = left === null ? null : Math.floor(left / 1000);
  const days = total === null ? null : Math.floor(total / 86400);
  const two = (value: number | null) => (value === null ? "––" : String(value).padStart(2, "0"));
  const clock: [string, string][] = [
    [two(total === null ? null : Math.floor((total % 86400) / 3600)), tr("Stunden", "Hours")],
    [two(total === null ? null : Math.floor((total % 3600) / 60)), tr("Minuten", "Minutes")],
    [two(total === null ? null : total % 60), tr("Sekunden", "Seconds")],
  ];
  const lastDay = days === 0;

  return (
    <CountdownFrame label={tr("Zeit bis zu deinem Termin", "Time until your appointment")}>
      {running ? (
        <div className="gold-text py-10 font-display text-5xl sm:text-6xl">{tr("Es ist so weit", "It's time")}</div>
      ) : (
        <>
          <p className="font-display text-xl italic text-vanilla/80">{tr("Du gehörst mir in", "You are mine in")}</p>
          {!lastDay && (
            <>
              <div className="gold-text mt-1 font-display text-[8.5rem] font-medium leading-[0.95] tabular-nums lining-nums sm:text-[11rem]">{days ?? "–"}</div>
              <div className="mb-6 font-display text-3xl text-[#E8CFA0]">{days === 1 ? tr("Tag", "day") : tr("Tagen", "days")}</div>
              <Divider />
            </>
          )}
          <div className={`grid grid-cols-3 divide-x divide-[#D4B483]/30 ${lastDay ? "mt-8" : "mt-6"}`}>
            {clock.map(([value, label]) => (
              <div key={label}>
                <div className={`gold-text font-display font-medium leading-none tabular-nums lining-nums ${lastDay ? "text-[4.5rem] sm:text-8xl" : "text-[3.4rem] sm:text-7xl"}`}>{value}</div>
                <div className="mt-2 text-sm text-vanilla/70">{label}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </CountdownFrame>
  );
}

function Details({ view, en, tr }: { view: View; en: boolean; tr: Tr }) {
  const locale = en ? "en-GB" : "de-DE";
  // Vor der Anzahlung gibt es nur den Tag (mittags, damit er in jeder Zeitzone stimmt).
  const start = new Date(view.start ?? `${view.reservedDay}T12:00:00Z`);
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  const hours = view.minutes ? view.minutes / 60 : null;
  const duration = view.minutes
    ? hours! >= 1 && view.minutes % 30 === 0
      ? `${hours!.toLocaleString(locale)} ${hours === 1 ? tr("Stunde", "hour") : tr("Stunden", "hours")}`
      : `${view.minutes} ${tr("Minuten", "minutes")}`
    : en && view.durationText ? toEnglish(view.durationText) : view.durationText;
  const place = view.place;
  const isStudio60 = /studio\s*60/i.test(place?.name ?? "");
  const mapUrl = place?.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.address)}` : null;

  return (
    <div className="border border-champagne/25 bg-card p-4 sm:p-5 space-y-3 text-[0.95rem] text-vanilla">
      <div className="flex gap-3">
        <Calendar size={18} className="mt-0.5 shrink-0 text-champagne" />
        <span>{start.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" })}</span>
      </div>
      <div className="flex gap-3">
        <Clock size={18} className="mt-0.5 shrink-0 text-champagne" />
        <span>
          {view.reservedDay
            ? <span className="text-vanilla/70">{tr("Die Uhrzeit siehst du hier, sobald deine Anzahlung da ist.", "You'll see the time here once your deposit has arrived.")}</span>
            : <>{time(start)}{view.end ? `–${time(new Date(view.end))}` : ""}{en ? "" : " Uhr"}</>}
          <span className="block text-sm text-vanilla/60">{[duration, view.isDuo ? tr("Duo-Session", "Duo session") : null].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      {view.phase !== "past" && (
        <div className="flex gap-3">
          <MapPin size={18} className="mt-0.5 shrink-0 text-champagne" />
          <div>
            {!place
              ? <span className="text-vanilla/70">{tr("Den Ort siehst du hier, sobald dein Termin fest gebucht ist.", "You'll see the location here once your appointment is booked.")}</span>
              : place.private
                ? tr("Am Ort, den wir privat vereinbart haben", "At the place we agreed on privately")
                : place.name || place.address
                  ? <>
                      {place.name}
                      {place.address && <span className="block text-sm text-vanilla/60 whitespace-pre-line">{place.address}</span>}
                      {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block py-1 text-sm text-champagne underline underline-offset-4">{tr("Route öffnen", "Get directions")}</a>}
                    </>
                  : <span className="text-vanilla/70">{tr("Den Ort teile ich dir noch mit.", "I'll let you know the location.")}</span>}
          </div>
        </div>
      )}
      {place?.arrival && (
        <div className="border-t border-champagne/15 pt-3 text-sm">
          <p className="text-champagne">{tr("So findest du zu mir", "How to find me")}</p>
          {(en ? place.arrival.en : place.arrival.de).map((line) => (
            <p key={line} className="mt-2 leading-relaxed text-vanilla/75">{line}</p>
          ))}
        </div>
      )}
      {isStudio60 && (
        <details className="border-t border-champagne/15 pt-3 text-sm">
          <summary className="cursor-pointer text-champagne">{tr("So findest du den Eingang", "How to find the entrance")}</summary>
          <p className="mt-2 leading-relaxed text-vanilla/75">
            {tr(
              "Du kannst direkt vor Ort parken. Geh nicht die Treppen am Eingang hinauf, sondern einmal um das Haus herum. Nimm dort die Treppe nach oben und klingele bei „Studio 60“. Geh dann bis ganz nach oben ins oberste Stockwerk und klingele dort noch einmal.",
              "You can park right there. Don't take the stairs at the entrance; walk around the house instead. Take the stairs there and ring at “Studio 60”. Then go all the way up to the top floor and ring once more.",
            )}
          </p>
        </details>
      )}
    </div>
  );
}

function TaskRow({ task, view, en, tr, busy, onAction }: { task: Task; view: View; en: boolean; tr: Tr; busy: boolean; onAction: (a: Action) => void }) {
  const locale = en ? "en-GB" : "de-DE";
  const euro = task.amount ? `${task.amount.toLocaleString(locale)} €` : null;
  const checkable = task.kind === "envelope" || task.kind === "extra";
  const day = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });

  const title = {
    deposit: euro ? tr(`Anzahlung: ${euro}`, `Deposit: ${euro}`) : tr("Anzahlung", "Deposit"),
    envelope: euro ? tr(`Umschlag mit ${euro} in bar`, `Envelope with ${euro} in cash`) : tr("Umschlag mit dem vereinbarten Betrag in bar", "Envelope with the agreed amount in cash"),
    shower: tr("Frisch geduscht", "Freshly showered"),
    confirm: tr("Bestätigen, dass du kommst", "Confirm that you're coming"),
    extra: task.text ?? "",
  }[task.kind];

  const hint = {
    deposit: task.done ? tr("Angekommen, danke.", "Received, thank you.") : task.payUrl ? task.payOpen ? tr("Trag bei PayPal bitte den Betrag ein, den ich dir geschrieben habe. Der Empfänger steht schon da.", "At PayPal, please enter the amount I sent you. The recipient is already filled in.") : tr("Betrag und Empfänger sind bei PayPal schon eingetragen.", "The amount and recipient are already filled in at PayPal.") : tr("Wie du bezahlst, steht in meiner E-Mail an dich.", "My e-mail to you explains how to pay."),
    envelope: tr("Leg das Geld bitte schon vorher in einen Umschlag. Kartenzahlung geht vor Ort nicht.", "Please put the money in an envelope beforehand. Card payment isn't possible on site."),
    shower: tr("Sag mir, wo du duschst:", "Tell me where you'll shower:"),
    confirm: view.confirmed
      ? tr("Danke, ich weiß Bescheid und freue mich auf dich.", "Thank you, noted. I'm looking forward to seeing you.")
      : view.canConfirm
        ? tr("Bitte gib mir kurz Bescheid. Falls etwas dazwischenkommt, schreib mir unten im Chat.", "Please let me know. If something comes up, write to me in the chat below.")
        : view.phase === "reserved"
          ? tr("Das geht, sobald deine Anzahlung da ist.", "Possible once your deposit has arrived.")
          : view.confirmFrom
            ? tr(`Das geht ab ${day(view.confirmFrom)} hier auf dieser Seite.`, `Possible from ${day(view.confirmFrom)} here on this page.`)
            : null,
    extra: null,
  }[task.kind];

  const box = (
    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border ${task.done ? "border-champagne bg-champagne text-anthracite" : "border-champagne/50"}`}>
      {task.done && <Check size={16} strokeWidth={3} />}
    </span>
  );
  const body = (
    <span className="min-w-0 flex-1">
      <span className={`block break-words text-[0.95rem] ${task.done ? "text-vanilla/60" : "text-vanilla"}`}>{title}</span>
      {hint && <span className="mt-0.5 block text-sm leading-relaxed text-vanilla/60">{hint}</span>}
      {task.payUrl && !task.done && (
        <a href={en ? `${task.payUrl}?lang=en` : task.payUrl} className="btn-gold mt-3 inline-flex">{tr("Mit PayPal zahlen", "Pay with PayPal")}</a>
      )}
    </span>
  );

  return (
    <li className="py-3">
      {checkable ? (
        <button type="button" role="checkbox" aria-checked={task.done} disabled={busy} onClick={() => onAction({ type: "check", taskId: task.id, done: !task.done })} className="flex w-full gap-3 text-left">
          {box}{body}
        </button>
      ) : (
        <div className="flex gap-3">{box}{body}</div>
      )}
      {task.kind === "shower" && (
        <div className="mt-3 grid grid-cols-2 gap-2 pl-9">
          {([["home", tr("Zu Hause", "At home")], ["studio", tr("Vor Ort", "On site")]] as const).map(([choice, label]) => (
            <button key={choice} type="button" aria-pressed={view.shower === choice} disabled={busy} onClick={() => onAction({ type: "shower", choice })}
              className={`border px-3 py-2.5 text-sm ${view.shower === choice ? "border-champagne bg-champagne/20 text-vanilla" : "border-champagne/30 text-vanilla/75 hover:border-champagne/60"}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {task.kind === "confirm" && view.canConfirm && (
        <div className="mt-3 pl-9">
          <button type="button" disabled={busy} onClick={() => onAction({ type: "confirm" })} className="btn-gold w-full !px-4 !py-3.5 !text-sm !tracking-normal !normal-case disabled:opacity-50">
            {tr("Ja, ich komme", "Yes, I'm coming")}
          </button>
        </div>
      )}
    </li>
  );
}

/** Vorlieben, Tabus und Safeword: ansehen und Änderungen vorschlagen. Übernommen wird erst nach ihrer Bestätigung. */
function ProfileCard({ token, profile, en, tr }: { token: string; profile: NonNullable<View["profile"]>; en: boolean; tr: Tr }) {
  const qc = useQueryClient();
  const send = useServerFn(requestProfileChange);
  const [draft, setDraft] = useState<typeof profile.values | null>(null);
  const mut = useMutation({
    mutationFn: (values: typeof profile.values) => send({ data: { token, lang: en ? "en" : "de", values } }),
    onMutate: () => qc.cancelQueries({ queryKey: ["appointment-page", token] }),
    onSuccess: (next) => { setDraft(null); qc.setQueryData(["appointment-page", token], next); },
  });
  const fields = [
    { key: "vorlieben", label: tr("Vorlieben", "Preferences"), max: 2000 },
    { key: "tabus", label: tr("Tabus", "Taboos"), max: 2000 },
    { key: "safeword", label: "Safeword", max: 100 },
  ] as const;

  return (
    <div className="border border-champagne/25 bg-card p-4 sm:p-5">
      <h2 className="font-display text-xl text-vanilla">{tr("Deine Vorlieben und Tabus", "Your preferences and taboos")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-vanilla/60">
        {tr("Schau bitte noch einmal drüber. Du kannst gerne etwas ergänzen oder löschen.", "Please take another look. Feel free to add or remove anything.")}
      </p>
      {profile.pending && !draft && (
        <p role="status" className="mt-3 border border-champagne/40 bg-champagne/10 px-3 py-2 text-sm text-champagne">
          {tr("Deine Änderung ist bei mir. Sie gilt, sobald ich sie bestätigt habe.", "I have received your change. It applies once I have confirmed it.")}
        </p>
      )}
      {profile.decision && !draft && (
        <p role="status" className="mt-3 text-sm text-champagne">
          {profile.decision === "accepted"
            ? tr("Ich habe deine Änderung übernommen.", "I have accepted your change.")
            : tr("Deine letzte Änderung habe ich nicht übernommen. Wenn du Fragen hast, schreib mir unten im Chat.", "I did not accept your last change. If you have questions, write to me in the chat below.")}
        </p>
      )}
      {draft ? (
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); if (!mut.isPending) mut.mutate(draft); }}>
          {fields.map(({ key, label, max }) => (
            <label key={key} className="block text-sm text-champagne">
              {label}
              {key === "safeword"
                ? <input className="input-luxe mt-1 w-full !text-base" maxLength={max} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
                : <textarea className="input-luxe mt-1 w-full !text-base" rows={key === "vorlieben" ? 7 : 4} maxLength={max} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />}
            </label>
          ))}
          <button type="submit" disabled={mut.isPending} className="btn-gold w-full !px-4 !py-3.5 !text-sm !tracking-normal !normal-case disabled:opacity-50">
            {mut.isPending ? tr("Wird geschickt…", "Sending…") : tr("An Lady Vanilla Ice schicken", "Send to Lady Vanilla Ice")}
          </button>
          <button type="button" disabled={mut.isPending} onClick={() => { mut.reset(); setDraft(null); }} className="w-full py-2 text-sm text-vanilla/70 underline underline-offset-4">{tr("Abbrechen", "Cancel")}</button>
          {mut.error && <p role="alert" className="text-sm text-red-300">{errorText(mut.error, tr)}</p>}
        </form>
      ) : (
        <>
          <dl className="mt-4 space-y-3">
            {fields.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-sm text-champagne">{label}</dt>
                <dd className={`mt-0.5 whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed ${profile.values[key] ? "text-vanilla" : "text-vanilla/50"}`}>
                  {profile.values[key] || tr("Noch nichts eingetragen", "Nothing entered yet")}
                </dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={() => setDraft({ ...profile.values })} className="btn-outline-gold mt-5 w-full">{tr("Ergänzen oder ändern", "Add or change")}</button>
        </>
      )}
    </div>
  );
}

/** Freiwilliger Hinweis auf die Wunschliste. Bewusst keine Aufgabe und ohne Häkchen. */
function GiftHint({ tr }: { tr: Tr }) {
  return (
    <div className="border border-champagne/25 bg-card px-4 py-6 text-center sm:px-5">
      <Gift size={26} strokeWidth={1.3} aria-hidden="true" className="mx-auto text-champagne" />
      <h2 className="mt-3 font-display text-2xl text-vanilla">{tr("Du willst deiner Herrin eine Freude machen?", "Would you like to please your Mistress?")}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-vanilla/70">
        {tr("Hier findest du Geschenke, über die ich mich besonders freue. Ganz freiwillig.", "Here you'll find gifts I especially enjoy. Entirely up to you.")}
      </p>
      <Link to="/geschenke-wuensche" className="btn-outline-gold mt-5">{tr("Zu den Geschenken", "See the gifts")}</Link>
    </div>
  );
}

function AppointmentChat({ token, view, en, tr }: { token: string; view: View; en: boolean; tr: Tr }) {
  const qc = useQueryClient();
  const send = useServerFn(sendAppointmentChat);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const mut = useMutation({
    mutationFn: () => send({ data: { token, lang: en ? "en" : "de", text: text.trim() } }),
    onSuccess: (next) => { setText(""); qc.setQueryData(["appointment-page", token], next); },
  });

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [view.messages.length]);
  // Aus der Antwort-Mail (…#chat) direkt zum Chat springen.
  useEffect(() => { if (window.location.hash === "#chat") boxRef.current?.scrollIntoView({ block: "center" }); }, []);

  const when = (iso: string) => new Date(iso).toLocaleString(en ? "en-GB" : "de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

  return (
    <div id="chat" ref={boxRef} className="border border-champagne/25 bg-card p-4 sm:p-5">
      <h2 className="font-display text-xl text-vanilla">{tr("Schreib mir", "Write to me")}</h2>
      <p className="mt-1 text-sm text-vanilla/60">{tr("Nur ich lese mit. Ich antworte hier, sobald ich kann.", "Only I can read this. I reply here as soon as I can.")}</p>
      {view.messages.length > 0 && (
        <div ref={listRef} className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {view.messages.map((m) => (
            <div key={m.id} className={`flex ${m.from === "visitor" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap break-words px-3 py-2 text-sm text-vanilla ${m.from === "visitor" ? "bg-champagne/15" : "border border-champagne/25 bg-background"}`}>
                <LinkedText text={m.text} />
                <div className="mt-1 text-[0.7rem] text-vanilla/50">{m.from === "admin" ? "Lady Vanilla Ice · " : ""}{when(m.at)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !mut.isPending) mut.mutate(); }}>
        <textarea aria-label={tr("Deine Nachricht", "Your message")} className="input-luxe w-full resize-none !text-base" rows={2} maxLength={2000} placeholder={tr("Deine Nachricht…", "Your message…")} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" aria-label={tr("Senden", "Send")} disabled={mut.isPending || !text.trim()} className="btn-gold !px-4 !py-3.5 disabled:opacity-40"><Send size={18} /></button>
      </form>
      {mut.error && <p role="alert" className="mt-2 text-sm text-red-300">{errorText(mut.error, tr)}</p>}
    </div>
  );
}
