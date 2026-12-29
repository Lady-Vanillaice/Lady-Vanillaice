import { LinkedText } from "@/components/site/LinkedText";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Copy, Mail, Send, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { deleteAdminChat, listAdminChats, markAdminChatRead, sendAdminChatReply } from "@/lib/chat.functions";
import { ChatCustomerPanel } from "@/components/admin/chat-customer-panel";
import { CHAT_INVITE_LINK, CHAT_INVITE_TEXT } from "@/lib/chat-invite";

export const Route = createFileRoute("/_authenticated/admin/chat")({
  head: () => ({
    meta: [
      { title: "Chat — Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminChatPage,
});

type ChatRow = Awaited<ReturnType<typeof listAdminChats>>[number];

const when = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }).format(new Date(iso));

function AdminChatPage() {
  const listFn = useServerFn(listAdminChats);
  const q = useQuery({ queryKey: ["admin-chats"], queryFn: () => listFn(), refetchInterval: 15_000 });
  const chats = q.data ?? [];
  const [selected, setSelected] = useState<string | null>(null);

  // Aus der Push-Nachricht: /admin/chat?c=<id> öffnet direkt diesen Chat.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("c");
    if (c && /^[a-f0-9]{32}$/.test(c)) setSelected(c);
  }, []);

  const current = chats.find((c) => c.id === selected) ?? null;
  const unreadTotal = chats.reduce((n, c) => n + c.unread, 0);

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={<>Chat-<em className="font-script gold-text not-italic">Nachrichten</em></>}
        intro="Hier landen alle Nachrichten aus dem Chat auf deiner Homepage. Wer eine Anfrage mit E-Mail schickt, bekommt seinen Chat-Link automatisch. Nur du siehst sie. Antworte direkt hier – der Gast sieht die Antwort im Chat (und bekommt eine E-Mail, wenn er eine angegeben hat)."
      />
      <section className="py-10 sm:py-14">
        <div className="container-luxe max-w-5xl">
          <Link to="/admin" className="btn-outline-gold mb-6 !py-2 !px-4 !text-[0.65rem]">
            <ArrowLeft size={12} /> Zum Admin-Bereich
          </Link>
          {/* Am Handy ausblenden, solange ein Chat offen ist */}
          <div className={current ? "hidden md:block" : ""}><ChatInvite /></div>
          {q.isLoading && <p className="text-sm text-vanilla/60">Lädt…</p>}
          {q.error && <p className="text-sm text-bordeaux">{(q.error as Error).message}</p>}
          {q.data && chats.length === 0 && <p className="text-sm text-vanilla/60">Noch keine Chat-Nachrichten.</p>}

          {chats.length > 0 && (
            <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
              <div className={`${current ? "hidden md:block" : ""}`}>
                <div className="eyebrow mb-3">Unterhaltungen ({chats.length}){unreadTotal ? ` · ${unreadTotal} neu` : ""}</div>
                <div className="space-y-2">
                  {chats.map((c) => {
                    const last = c.messages[c.messages.length - 1];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelected(c.id)}
                        className={`block w-full text-left border p-3 text-sm transition-colors ${
                          c.id === selected ? "border-champagne/60 bg-champagne/[0.07]" : c.unread ? "border-amber-200/40 bg-amber-200/[0.04]" : "border-champagne/20 bg-card hover:border-champagne/40"
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-vanilla truncate">{c.name}{c.appointment && <span className="ml-1.5 text-[0.6rem] font-normal text-champagne">Termin</span>}{c.request && <span className="ml-1.5 text-[0.6rem] font-normal text-champagne">{c.request.topic}</span>}{c.profile?.status === "answered" && !c.customer && <span className="ml-1.5 text-[0.6rem] font-normal text-champagne">Angaben da</span>}{c.customer && <span className="ml-1.5 text-[0.6rem] font-normal text-champagne">Kunde</span>}</span>
                          <span className="text-[0.65rem] text-vanilla/45 shrink-0">{when(c.updated_at)}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-xs text-vanilla/55 truncate">{last ? `${last.from === "admin" ? "Du: " : ""}${last.text}` : ""}</span>
                          {c.unread > 0 && <span className="shrink-0 rounded-full bg-bordeaux px-2 py-0.5 text-[0.6rem] text-vanilla">{c.unread}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                {current ? (
                  <ChatDetail key={current.id} chat={current} onBack={() => setSelected(null)} />
                ) : (
                  <p className="hidden md:block text-sm text-vanilla/50 border border-champagne/15 p-6">Links eine Unterhaltung auswählen.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/** Fertiger Text mit Chat-Link, z. B. als Antwort auf eine E-Mail. */
function ChatInvite() {
  const [lang, setLang] = useState<"de" | "en">("de");
  const [text, setText] = useState(CHAT_INVITE_TEXT.de);
  const [info, setInfo] = useState<string | null>(null);

  const copy = async (value: string, done: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setInfo(done);
    } catch {
      setInfo("Kopieren hat nicht geklappt. Bitte den Text markieren und kopieren.");
    }
  };

  return (
    <div className="mb-8 border border-champagne/25 bg-card p-4">
      <div className="eyebrow mb-1">Jemand schreibt dir per E‑Mail?</div>
      <p className="text-xs text-vanilla/60">
        Kopier diesen Text und schick ihn als Antwort. Der Link öffnet direkt deinen Chat, und die Nachricht landet hier.
      </p>
      <div className="mt-3 flex gap-4">
        {(["de", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            onClick={() => { setLang(l); setText(CHAT_INVITE_TEXT[l]); setInfo(null); }}
            className={`py-1 text-xs ${lang === l ? "text-champagne underline underline-offset-4" : "text-vanilla/50 hover:text-champagne"}`}
          >
            {l === "de" ? "Deutsch" : "Englisch"}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => copy(text, "Text mit Link kopiert.")} className="btn-gold !py-2 !px-4 !text-[0.65rem]">
          <Copy size={12} /> Text kopieren
        </button>
        <button type="button" onClick={() => copy(CHAT_INVITE_LINK, "Link kopiert.")} className="btn-outline-gold !py-2 !px-4 !text-[0.65rem]">
          <Copy size={12} /> Nur Link
        </button>
        {info && <span role="status" className="text-xs text-champagne">{info}</span>}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-vanilla/60 hover:text-champagne">Text ansehen oder ändern</summary>
        <textarea
          aria-label="Text mit Chat-Link"
          className="input-luxe mt-2 w-full !text-sm"
          rows={23}
          value={text}
          onChange={(e) => { setText(e.target.value); setInfo(null); }}
        />
      </details>
    </div>
  );
}

function ChatDetail({ chat, onBack }: { chat: ChatRow; onBack: () => void }) {
  const qc = useQueryClient();
  const readFn = useServerFn(markAdminChatRead);
  const replyFn = useServerFn(sendAdminChatReply);
  const deleteFn = useServerFn(deleteAdminChat);
  const [text, setText] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Beim Öffnen und bei neuen Nachrichten als gelesen markieren.
  useEffect(() => {
    if (chat.unread > 0) {
      readFn({ data: { id: chat.id } }).then(() => qc.invalidateQueries({ queryKey: ["admin-chats"] })).catch(() => {});
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [chat.id, chat.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const reply = useMutation({
    mutationFn: () => replyFn({ data: { id: chat.id, text: text.trim() } }),
    onSuccess: (res) => {
      setText("");
      setInfo(res.mailed ? "Gesendet – der Gast bekommt eine E-Mail." : "Gesendet – der Gast sieht es im Chat.");
      qc.invalidateQueries({ queryKey: ["admin-chats"] });
    },
  });
  const remove = useMutation({
    mutationFn: () => deleteFn({ data: { id: chat.id } }),
    onSuccess: () => { onBack(); qc.invalidateQueries({ queryKey: ["admin-chats"] }); },
  });

  return (
    <div className="border border-champagne/25 bg-card flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-champagne/15 p-3">
        <div>
          <button type="button" onClick={onBack} className="md:hidden mb-1 text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-champagne">← Alle Chats</button>
          <div className="font-medium text-vanilla">{chat.name}</div>
          <div className="text-xs text-vanilla/55 flex flex-wrap gap-x-3">
            {chat.email ? <a href={`mailto:${chat.email}`} className="hover:text-champagne inline-flex items-center gap-1"><Mail size={11} /> {chat.email}</a> : <span>keine E-Mail angegeben</span>}
            <span>seit {when(chat.created_at)}</span>
            {chat.appointment && <Link to="/admin/buchung/$id" params={{ id: chat.appointment.bookingId }} className="text-champagne hover:underline">Zur Buchung</Link>}
            {chat.request && <a href={chat.request.path} className="text-champagne hover:underline">Zur Anfrage: {chat.request.topic}</a>}
            {chat.lang === "en" && <span>Englisch</span>}
          </div>
        </div>
        <div className="flex gap-3">
          <button type="button" title="Link zu diesem Chat kopieren (für den Gast)" onClick={() => navigator.clipboard?.writeText(chat.link).then(() => setInfo("Chat-Link kopiert."))} className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-champagne inline-flex items-center gap-1">
            <Copy size={11} /> Link
          </button>
          <button
            type="button"
            onClick={() => { if (window.confirm(`Chat mit ${chat.name} wirklich löschen?`)) remove.mutate(); }}
            className="text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/40 hover:text-bordeaux inline-flex items-center gap-1"
          >
            <Trash2 size={11} /> Löschen
          </button>
        </div>
      </div>
      <div ref={listRef} className="max-h-[55vh] min-h-[200px] overflow-y-auto p-3 space-y-2">
        {chat.messages.map((m) => (
          <div key={m.id} className={`flex ${m.from === "admin" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] px-3 py-2 text-sm whitespace-pre-wrap break-words ${m.from === "admin" ? "bg-champagne/15 text-vanilla" : "bg-background border border-champagne/20 text-vanilla"}`}>
              <LinkedText text={m.text} />
              <div className="mt-1 text-[0.6rem] text-vanilla/40">{m.from === "admin" ? "Du · " : ""}{when(m.at)}</div>
            </div>
          </div>
        ))}
      </div>
      {!chat.appointment && <ChatCustomerPanel chat={chat} />}
      <form
        onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(); }}
        className="border-t border-champagne/15 p-3 space-y-2"
      >
        <textarea
          className="input-luxe w-full !text-sm"
          rows={3}
          maxLength={4000}
          placeholder={`Antwort an ${chat.name}…`}
          value={text}
          onChange={(e) => { setText(e.target.value); setInfo(null); }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={reply.isPending || !text.trim()} className="btn-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
            <Send size={12} /> {reply.isPending ? "Sendet…" : "Antworten"}
          </button>
          {info && <span className="text-xs text-champagne">{info}</span>}
          {reply.error && <span className="text-xs text-bordeaux">{(reply.error as Error).message}</span>}
          {remove.error && <span className="text-xs text-bordeaux">{(remove.error as Error).message}</span>}
        </div>
      </form>
    </div>
  );
}
