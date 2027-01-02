import { LinkedText } from "@/components/site/LinkedText";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarCheck, Check, ChevronDown, Copy, ExternalLink, Mail, MailCheck, MessageSquare, Send, X } from "lucide-react";
import { getAdminAppointment, saveAppointmentExtraTasks, sendAdminAppointmentChat } from "@/lib/appointment-page.functions";
import { FoldCard } from "@/components/admin/fold-card";
import { useMarkCountdownSent } from "@/components/admin/countdown-todo";
import { previewEmail } from "@/lib/booking.functions";
import { messageApp, messageLink } from "@/lib/customer-contact";
import { markAdminChatRead } from "@/lib/chat.functions";

const when = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));

export function useAppointment(bookingId: string) {
  const load = useServerFn(getAdminAppointment);
  return useQuery({
    queryKey: ["admin-appointment", bookingId],
    queryFn: () => load({ data: { id: bookingId } }),
    refetchInterval: 20_000,
  });
}

/** Kleine Marke im Kopf der Buchung: Hat der Kunde zugesagt? Neue Chat-Nachrichten? */
export function AppointmentBadges({ bookingId, onOpen }: { bookingId: string; onOpen: () => void }) {
  const { data } = useAppointment(bookingId);
  if (!data || (!data.confirmed && !data.unread)) return null;
  return (
    <>
      {data.confirmed && <span className="px-2 py-1 bg-green-700/30 text-green-200">Kunde kommt ✓</span>}
      {data.unread > 0 && (
        <button type="button" onClick={onOpen} className="px-2 py-1 bg-bordeaux text-vanilla">
          {data.unread} neue Nachricht{data.unread === 1 ? "" : "en"}
        </button>
      )}
    </>
  );
}

const TASK_LABEL = { deposit: "Anzahlung", confirm: "Zugesagt", envelope: "Umschlag mit Geld", shower: "Dusche", extra: "" } as const;

/** Termin-Link, Aufgaben und Chat mit dem Kunden. */
export function AppointmentPanel({ bookingId, guestName }: { bookingId: string; guestName: string }) {
  const qc = useQueryClient();
  const q = useAppointment(bookingId);
  const saveTasks = useServerFn(saveAppointmentExtraTasks);
  const sendChat = useServerFn(sendAdminAppointmentChat);
  const markRead = useServerFn(markAdminChatRead);
  const markSent = useMarkCountdownSent();
  const [copied, setCopied] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [text, setText] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const data = q.data;
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-appointment", bookingId] });

  const tasksMut = useMutation({
    mutationFn: (tasks: { id?: string; text: string }[]) => saveTasks({ data: { id: bookingId, tasks } }),
    onSuccess: (next) => { setNewTask(""); qc.setQueryData(["admin-appointment", bookingId], next); },
  });
  const chatMut = useMutation({
    mutationFn: () => sendChat({ data: { id: bookingId, text: text.trim() } }),
    onSuccess: (res) => {
      setText("");
      setInfo(res.mailed ? "Gesendet. Der Kunde bekommt eine E-Mail."
        : res.hasEmail ? "Gesendet. Die letzte Hinweis-Mail ist keine 15 Minuten her, darum geht keine neue raus."
          : "Gesendet. Er hat keine E-Mail-Adresse, schick ihm den Link am besten selbst.");
      refresh();
      qc.invalidateQueries({ queryKey: ["admin-chats"] });
      qc.invalidateQueries({ queryKey: ["admin-booking-detail", bookingId] });
    },
  });

  const messageCount = data?.messages.length ?? 0;
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    if (data?.chatId && data.unread > 0) markRead({ data: { id: data.chatId } }).then(refresh).catch(() => {});
  }, [messageCount]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isLoading) return <div className="bg-card border border-champagne/15 p-4 mb-3 text-sm text-vanilla/60">Termin-Seite wird geladen…</div>;
  if (q.error) return <div className="bg-card border border-champagne/15 p-4 mb-3 text-sm text-red-300">{(q.error as Error).message}</div>;
  if (!data) return <div className="bg-card border border-champagne/15 p-4 mb-3 text-sm text-vanilla/60">Sobald ein Termin eingetragen ist, gibt es hier den Link für den Kunden.</div>;

  const extras = data.extraTasks;
  const needsLink = !data.hasEmail && data.fixedUpcoming && !data.linkSent;
  const done = data.tasks.filter((task) => task.done).length;
  const pageInfo = needsLink ? "Link noch nicht geschickt"
    : [data.tasks.length ? `${done} von ${data.tasks.length} erledigt` : "", data.confirmed ? "er hat zugesagt" : ""].filter(Boolean).join(" · ") || "Link, Countdown und Aufgaben";

  return (
    <>
      <div className="bg-card border border-champagne/25 p-4 sm:p-5 mb-3">
        <h2 className="font-display text-xl text-vanilla">Chat mit {guestName}</h2>
        {messageCount === 0 ? (
          <p className="mt-1 text-sm text-vanilla/60">Noch keine Nachrichten.</p>
        ) : (
          <div ref={listRef} className="mt-3 max-h-96 space-y-2 overflow-y-auto">
            {data.messages.map((m) => (
              <div key={m.id} className={`flex ${m.from === "admin" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap break-words px-3 py-2 text-sm text-vanilla ${m.from === "admin" ? "bg-champagne/15" : "border border-champagne/20 bg-background"}`}>
                  <LinkedText text={m.text} />
                  <div className="mt-1 text-[0.7rem] text-vanilla/50">{m.from === "admin" ? "Du · " : ""}{when(m.at)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !chatMut.isPending) chatMut.mutate(); }}>
          <textarea aria-label="Chat-Nachricht" className="input-luxe w-full resize-none !text-base" rows={2} maxLength={4000} placeholder="Nachricht schreiben…" value={text} onChange={(e) => { setText(e.target.value); setInfo(null); }} />
          <button type="submit" aria-label="Senden" disabled={chatMut.isPending || !text.trim()} className="btn-gold !px-4 !py-3.5 disabled:opacity-40"><Send size={18} /></button>
        </form>
        {info && <p role="status" className="mt-2 text-sm text-champagne">{info}</p>}
        {chatMut.error && <p role="alert" className="mt-2 text-sm text-red-300">{(chatMut.error as Error).message}</p>}
      </div>
      <FoldCard icon={CalendarCheck} title="Termin-Seite für den Kunden" info={pageInfo} tone={needsLink ? "warn" : data.confirmed ? "good" : "normal"} defaultOpen={needsLink}>
        <p className="text-sm text-vanilla/60">Mit Countdown, Ort und Aufgaben. {data.hasEmail ? "Der Link steht automatisch in deinen E-Mails an ihn." : "Er hat keine E-Mail hinterlegt, schick ihm den Link selbst."}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <button type="button" onClick={() => navigator.clipboard?.writeText(data.url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); })} className="flex items-center justify-center gap-1 border border-champagne/40 px-1 py-2.5 text-champagne hover:bg-champagne/10">
            {copied ? <Check size={14} className="shrink-0" /> : <Copy size={14} className="shrink-0" />} {copied ? "Kopiert" : "Kopieren"}
          </button>
          <a {...messageLink(data.way, { number: data.phone, email: data.email }, data.shareText)} className="flex items-center justify-center gap-1 border border-green-500/50 px-1 py-2.5 text-green-300 hover:bg-green-500/10">
            <MessageSquare size={14} className="shrink-0" /> {messageApp(data.way)}
          </a>
          <a href={data.url} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1 border border-champagne/40 px-1 py-2.5 text-champagne hover:bg-champagne/10">
            <ExternalLink size={14} className="shrink-0" /> Ansehen
          </a>
        </div>
        {!data.hasEmail && data.fixedUpcoming && (
          <button type="button" disabled={markSent.isPending} onClick={() => markSent.mutate({ id: bookingId, sent: !data.linkSent })} className={`mt-2 flex w-full items-center justify-center gap-1.5 border px-2 py-2.5 text-sm disabled:opacity-40 ${data.linkSent ? "border-green-500/50 text-green-300" : "border-champagne/40 text-champagne hover:bg-champagne/10"}`}>
            <Check size={14} className="shrink-0" /> {data.linkSent ? "Link ist geschickt (antippen zum Zurücknehmen)" : "Als geschickt abhaken"}
          </button>
        )}
        {markSent.error && <p role="alert" className="mt-2 text-sm text-red-300">{(markSent.error as Error).message}</p>}

        {data.tasks.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-champagne/15 pt-4 text-sm">
            {data.tasks.map((task) => (
              <li key={task.id} className="flex items-start gap-2.5">
                <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${task.done ? "border-green-400 text-green-400" : "border-vanilla/30"}`}>{task.done && <Check size={11} strokeWidth={3} />}</span>
                <span className={`min-w-0 flex-1 break-words ${task.done ? "text-vanilla" : "text-vanilla/65"}`}>
                  {task.kind === "extra" ? task.text : TASK_LABEL[task.kind]}
                  {task.amount ? ` (${task.amount.toLocaleString("de-DE")} €)` : ""}
                  {task.kind === "shower" && data.shower ? `: ${data.shower === "home" ? "zu Hause" : "vor Ort"}` : ""}
                  {task.kind === "confirm" && (data.confirmedAt ? ` am ${when(data.confirmedAt)}` : ": noch nicht (geht ab dem Vortag)")}
                </span>
                {task.kind === "extra" && (
                  <button type="button" aria-label={`Aufgabe „${task.text}“ entfernen`} disabled={tasksMut.isPending} onClick={() => tasksMut.mutate(extras.filter((t) => t.id !== task.id))} className="p-1 text-vanilla/50 hover:text-red-300"><X size={14} /></button>
                )}
              </li>
            ))}
          </ul>
        )}
        {(data.phase === "fixed" || data.phase === "reserved") && (
          <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newTask.trim()) tasksMut.mutate([...extras, { text: newTask.trim() }]); }}>
            <input aria-label="Eigene Aufgabe" className="input-luxe w-full !py-2.5 !text-sm" maxLength={300} placeholder="Eigene Aufgabe für ihn…" value={newTask} onChange={(e) => setNewTask(e.target.value)} />
            <button type="submit" disabled={!newTask.trim() || tasksMut.isPending} className="shrink-0 border border-champagne/40 px-3 text-sm text-champagne hover:bg-champagne/10 disabled:opacity-40">Hinzufügen</button>
          </form>
        )}
        {tasksMut.error && <p role="alert" className="mt-2 text-sm text-red-300">{(tasksMut.error as Error).message}</p>}
      </FoldCard>
    </>
  );
}

const EMAIL_LABEL: Record<string, string> = {
  "booking-confirmation": "Anfrage erhalten",
  "booking-confirmed": "Termin bestätigt / reserviert",
  "booking-declined": "Absage",
  "booking-reminder": "Erinnerung am Vortag",
  "booking-followup": "Danke nach dem Termin",
  "payment-reminder": "Zahlungserinnerung",
  "personal-message": "Persönliche Nachricht",
  "contentdreh-reply": "Antwort zum Content-Dreh",
  "appointment-countdown": "Termin fix: Countdown-Link",
  "chat-welcome": "Chat-Link für den Gast",
  "chat-reply": "Hinweis auf deine Chat-Antwort",
  "duo-price-confirmation": "Duo-Anfrage erhalten",
  "worn-items-offer": "Preisvorschlag Wäsche",
  newsletter: "Newsletter",
};

const statusOf = (status: string) =>
  status === "sent" ? { text: "Verschickt", cls: "text-green-300" }
    : status === "pending" ? { text: "Wird verschickt", cls: "text-vanilla/60" }
      : { text: "Nicht angekommen", cls: "text-red-300" };

export type SentEmail = { id: string; template_name: string; status: string; error_message: string | null; created_at: string; recipient_email: string };

/** Eine verschickte E-Mail: antippen klappt den Text auf, der wirklich rausging. */
export function SentEmailItem({ email, onRetry, retrying }: { email: SentEmail; onRetry: (id: string) => void; retrying: boolean }) {
  const [open, setOpen] = useState(false);
  const load = useServerFn(previewEmail);
  const q = useQuery({
    queryKey: ["email-preview", email.id],
    queryFn: () => load({ data: { logId: email.id } }),
    enabled: open,
    staleTime: Infinity,
  });
  const status = statusOf(email.status);
  return (
    <div className="border border-champagne/20">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-champagne/5">
        <Mail size={16} className="shrink-0 text-champagne" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-vanilla">{EMAIL_LABEL[email.template_name] ?? email.template_name}</span>
          <span className="block text-xs text-vanilla/60">{when(email.created_at)} · <span className={status.cls}>{status.text}</span></span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-vanilla/60 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-champagne/15 p-3 space-y-2">
          {q.isLoading && <p className="text-sm text-vanilla/60">Text wird geladen…</p>}
          {q.error && <p className="text-sm text-red-300">{(q.error as Error).message}</p>}
          {q.data && (
            <>
              <p className="break-words text-xs text-vanilla/70">Betreff: {q.data.subject || "–"}<br />An: {email.recipient_email}</p>
              {q.data.html
                ? <iframe title="Verschickter Text" srcDoc={q.data.html} sandbox="" className="h-[460px] w-full bg-white" />
                : <p className="text-sm text-vanilla/60">Der Text dieser Nachricht wurde nicht gespeichert.</p>}
            </>
          )}
          {email.error_message && <p className="text-xs text-red-300">{email.error_message}</p>}
          {email.status !== "sent" && (
            <button type="button" disabled={retrying} onClick={() => onRetry(email.id)} className="text-sm text-champagne underline underline-offset-4 disabled:opacity-40">{retrying ? "Sende erneut…" : "Erneut senden"}</button>
          )}
        </div>
      )}
    </div>
  );
}

export function SentEmailList({ emails, onRetry, retrying }: { emails: SentEmail[]; onRetry: (id: string) => void; retrying: boolean }) {
  const [all, setAll] = useState(false);
  const list = emails.filter((e) => e.template_name !== "booking-notification");
  const failed = list.filter((e) => !["sent", "pending"].includes(e.status)).length;
  return (
    <FoldCard
      icon={MailCheck}
      title="Verschickte E-Mails"
      info={failed ? `${failed} nicht angekommen` : list.length ? `${list.length} verschickt, zuletzt ${when(list[0].created_at)}` : "Noch keine"}
      tone={failed ? "warn" : "normal"}
    >
      <p className="mb-3 text-sm text-vanilla/60">{list.length ? "Antippen, um den Text zu lesen, den er bekommen hat." : "An diesen Kunden ging noch keine E-Mail raus."}</p>
      <div className="space-y-2">
        {(all ? list : list.slice(0, 5)).map((e) => <SentEmailItem key={e.id} email={e} onRetry={onRetry} retrying={retrying} />)}
      </div>
      {!all && list.length > 5 && <button type="button" onClick={() => setAll(true)} className="mt-3 text-sm text-champagne underline underline-offset-4">Alle {list.length} anzeigen</button>}
    </FoldCard>
  );
}
