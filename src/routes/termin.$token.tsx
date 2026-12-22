import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Calendar, Check, Clock, MapPin, Send } from "lucide-react";
import { useLang } from "@/i18n";
import { getAppointmentPage, sendAppointmentChat, updateAppointmentTask } from "@/lib/appointment-page.functions";

export const Route = createFileRoute("/termin/$token")({
  head: () => ({
    meta: [
      { title: "Dein Termin — Lady Vanilla Ice" },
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
  const { lang } = useLang();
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
            {view.phase === "cancelled" && tr("Dieser Termin findet nicht statt. Wenn du Fragen hast, schreib mir hier.", "This appointment is not taking place. If you have questions, write to me here.")}
            {view.phase === "open" && tr("Wir stimmen deinen Termin gerade noch ab. Sobald er feststeht, siehst du ihn hier.", "We are still arranging your appointment. You'll see it here once it is set.")}
          </p>
        </header>

        {active && view.start && <Countdown start={view.start} end={view.end} tr={tr} />}
        {view.start && <Details view={view} en={en} tr={tr} />}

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

        <AppointmentChat token={token} view={view} en={en} tr={tr} />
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

function Countdown({ start, end, tr }: { start: string; end: string | null; tr: Tr }) {
  const now = useNow();
  const left = now === null ? null : Math.max(0, new Date(start).getTime() - now);
  const running = left === 0 && (!end || now! < new Date(end).getTime());
  const total = left === null ? null : Math.floor(left / 1000);
  const parts: [number | null, string][] = [
    [total === null ? null : Math.floor(total / 86400), tr("Tage", "Days")],
    [total === null ? null : Math.floor((total % 86400) / 3600), tr("Stunden", "Hours")],
    [total === null ? null : Math.floor((total % 3600) / 60), tr("Minuten", "Minutes")],
    [total === null ? null : total % 60, tr("Sekunden", "Seconds")],
  ];
  if (running) {
    return <div className="border border-champagne/50 bg-champagne/10 py-8 text-center font-display text-3xl gold-text">{tr("Es ist so weit", "It's time")}</div>;
  }
  return (
    <div role="timer" aria-label={tr("Zeit bis zu deinem Termin", "Time until your appointment")} className="border border-champagne/40 bg-champagne/[0.06] px-3 py-5">
      <div className="text-center text-sm text-vanilla/70">{tr("Noch", "Only")}</div>
      <div className="mt-2 grid grid-cols-4 text-center">
        {parts.map(([value, label]) => (
          <div key={label}>
            <div className="font-display text-4xl sm:text-5xl text-champagne tabular-nums lining-nums leading-none">{value === null ? "–" : String(value).padStart(2, "0")}</div>
            <div className="mt-2 text-xs text-vanilla/60">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Details({ view, en, tr }: { view: View; en: boolean; tr: Tr }) {
  const locale = en ? "en-GB" : "de-DE";
  const start = new Date(view.start!);
  const time = (d: Date) => d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
  const hours = view.minutes ? view.minutes / 60 : null;
  const duration = view.minutes
    ? hours! >= 1 && view.minutes % 30 === 0
      ? `${hours!.toLocaleString(locale)} ${hours === 1 ? tr("Stunde", "hour") : tr("Stunden", "hours")}`
      : `${view.minutes} ${tr("Minuten", "minutes")}`
    : view.durationText;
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
          {time(start)}{view.end ? `–${time(new Date(view.end))}` : ""}{en ? "" : " Uhr"}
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
    deposit: task.done ? tr("Angekommen, danke.", "Received, thank you.") : tr("Wie du bezahlst, steht in meiner E-Mail an dich.", "My e-mail to you explains how to pay."),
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
                {m.text}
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
