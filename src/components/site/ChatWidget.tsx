import { LinkedText } from "@/components/site/LinkedText";
import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Send, X, Copy, Check } from "lucide-react";
import { useLang } from "@/i18n";
import { ChatProfileForm } from "@/components/site/ChatProfileForm";
import { getVisitorChat, sendVisitorMessage } from "@/lib/chat.functions";
import { CHAT_INVITE_CODE } from "@/lib/chat-invite";

type Msg = { id: string; from: "visitor" | "admin"; text: string; at: string };
type Chat = { id: string; name: string; hasEmail: boolean; profileRequested: boolean; messages: Msg[] };

const ID_KEY = "lvi-chat-id";
const SEEN_KEY = "lvi-chat-seen";
const SITE = "https://www.lady-vanillaice.com";

const timeLabel = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "de-DE", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin",
  }).format(new Date(iso));

/** Schwebender Chat-Knopf unten rechts + Chat-Fenster für Besucher. */
export function ChatWidget() {
  const { lang } = useLang();
  const en = lang === "en";
  const tr = (de: string, enText: string) => (en ? enText : de);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const getFn = useServerFn(getVisitorChat);
  const sendFn = useServerFn(sendVisitorMessage);

  const [open, setOpen] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chat, setChat] = useState<Chat | null>(null);
  const [seenAt, setSeenAt] = useState<string>("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Chat-ID aus dem Link (?chat=…) oder aus dem Browser-Speicher holen.
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const fromUrl = url.searchParams.get("chat");
      if (fromUrl && /^[a-f0-9]{32}$/.test(fromUrl)) {
        localStorage.setItem(ID_KEY, fromUrl);
        url.searchParams.delete("chat");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
        setChatId(fromUrl);
        setOpen(true);
      } else {
        // Allgemeiner Einladungs-Link (?chat=start): Chat öffnen, vorhandenen Chat behalten.
        if (fromUrl === CHAT_INVITE_CODE) {
          url.searchParams.delete("chat");
          window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
          setOpen(true);
        }
        const stored = localStorage.getItem(ID_KEY);
        if (stored && /^[a-f0-9]{32}$/.test(stored)) setChatId(stored);
      }
      setSeenAt(localStorage.getItem(SEEN_KEY) ?? "");
    } catch {
      /* Browser ohne Speicher – Chat funktioniert trotzdem für diesen Besuch */
    }
  }, []);

  // Chat laden und regelmäßig nach Antworten schauen (offen: alle 10 s, zu: jede Minute).
  useEffect(() => {
    if (!chatId) return;
    let stop = false;
    const load = async () => {
      try {
        const res = await getFn({ data: { id: chatId } });
        if (stop) return;
        if (res) setChat(res as Chat);
        else {
          // Chat wurde gelöscht → neu anfangen.
          try { localStorage.removeItem(ID_KEY); } catch { /* egal */ }
          setChatId(null);
          setChat(null);
        }
      } catch { /* nächster Versuch beim nächsten Intervall */ }
    };
    load();
    const timer = window.setInterval(load, open ? 10_000 : 60_000);
    return () => { stop = true; window.clearInterval(timer); };
  }, [chatId, open, getFn]);

  const messages = chat?.messages ?? [];
  const lastAdmin = [...messages].reverse().find((m) => m.from === "admin");
  const unread = !open && lastAdmin && lastAdmin.at > seenAt;

  // Beim Öffnen: als gelesen merken und nach unten scrollen.
  useEffect(() => {
    if (!open) return;
    const latest = messages.length ? messages[messages.length - 1].at : "";
    if (latest && latest > seenAt) {
      setSeenAt(latest);
      try { localStorage.setItem(SEEN_KEY, latest); } catch { /* egal */ }
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Die Termin-Seite hat ihren eigenen Chat.
  if (pathname.startsWith("/admin") || pathname.startsWith("/termin/")) return null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    if (!chatId && name.trim().length < 2) { setError(tr("Bitte gib einen Namen oder ein Pseudonym an.", "Please enter a name or pseudonym.")); return; }
    setSending(true);
    setError(null);
    try {
      const res = (await sendFn({
        data: { id: chatId, name: chatId ? undefined : name.trim(), email: chatId ? undefined : email.trim(), text: text.trim(), lang: en ? "en" : "de", website },
      })) as Chat;
      setChat(res);
      setText("");
      if (!chatId && res.id) {
        setChatId(res.id);
        try { localStorage.setItem(ID_KEY, res.id); } catch { /* egal */ }
      }
      window.setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }), 50);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(msg && msg.length < 160 && !msg.startsWith("[") ? msg : tr("Senden hat nicht geklappt. Bitte versuch es noch einmal.", "Sending failed. Please try again."));
    } finally {
      setSending(false);
    }
  }

  async function copyLink() {
    if (!chatId) return;
    try {
      await navigator.clipboard.writeText(`${SITE}/?chat=${chatId}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* egal */ }
  }

  return (
    <>
      {!open && (
        <div className="fixed bottom-5 right-5 z-40 [[data-menu-open]_&]:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={tr("Chat öffnen", "Open chat")}
            className="relative flex items-center gap-2 rounded-full bg-champagne text-anthracite px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.4)] hover:bg-vanilla transition-colors"
          >
            <MessageCircle size={18} />
            <span className="text-[0.7rem] uppercase tracking-[0.2em] font-medium">{tr("Chat", "Chat")}</span>
            {unread && <span className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-bordeaux ring-2 ring-background" aria-label={tr("Neue Antwort", "New reply")} />}
          </button>
        </div>
      )}
      {open && (
        <div
          role="dialog"
          aria-label={tr("Chat mit Lady Vanilla Ice", "Chat with Lady Vanilla Ice")}
          className="fixed z-50 inset-x-0 bottom-0 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px] flex flex-col max-h-[85vh] sm:max-h-[620px] border border-champagne/30 bg-background shadow-[0_12px_50px_rgba(0,0,0,0.6)]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-champagne/20 px-4 py-3">
            <div>
              <div className="font-display text-lg text-vanilla">Lady Vanilla Ice</div>
              <div className="text-[0.7rem] text-vanilla/55">{tr("Privater Chat – nur ich lese mit. Ich antworte, sobald ich kann.", "Private chat – only I can read it. I reply as soon as I can.")}</div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={tr("Schließen", "Close")} className="text-vanilla/60 hover:text-champagne p-1">
              <X size={18} />
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2 min-h-[140px]">
            {messages.length === 0 && (
              <p className="text-xs text-vanilla/60 leading-relaxed">
                {tr(
                  "Schreib mir ganz offen deine Frage oder deinen Wunsch. Ein Pseudonym reicht, deinen echten Namen brauchst du nicht zu nennen. Deine Antwort siehst du hier im Chat – auch wenn du später wiederkommst.",
                  "Feel free to write me your question or wish. A pseudonym is enough, you don't have to give your real name. You'll see my reply here in the chat – even if you come back later.",
                )}
              </p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.from === "visitor" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 text-sm whitespace-pre-wrap break-words ${m.from === "visitor" ? "bg-champagne/15 text-vanilla" : "bg-card border border-champagne/25 text-vanilla"}`}>
                  <LinkedText text={m.text} />
                  <div className="mt-1 text-[0.6rem] text-vanilla/40">{m.from === "admin" ? "Lady Vanilla Ice · " : ""}{timeLabel(m.at, lang)}</div>
                </div>
              </div>
            ))}
            {chat?.profileRequested && <ChatProfileForm key={chat.id} chatId={chat.id} hasEmail={chat.hasEmail} en={en} onDone={setChat} />}
            {messages.length > 0 && !messages.some((m) => m.from === "admin") && (
              <p className="text-[0.7rem] text-vanilla/50 pt-1">
                {chat?.hasEmail
                  ? tr("Danke! Den Link zu diesem Chat habe ich dir gerade per E-Mail geschickt. Sobald ich antworte, bekommst du auch eine E-Mail.", "Thank you! I've just e-mailed you the link to this chat. You'll also get an e-mail as soon as I reply.")
                  : tr("Danke! Schau später einfach wieder hier rein – meine Antwort erscheint in diesem Chat.", "Thank you! Just check back here later – my reply will appear in this chat.")}
              </p>
            )}
          </div>

          <form onSubmit={send} className="border-t border-champagne/20 px-4 py-3 space-y-2">
            {!chatId && (
              <div className="grid grid-cols-2 gap-2">
                <input className="input-luxe w-full !text-sm" placeholder={tr("Pseudonym *", "Pseudonym *")} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="nickname" />
                <input className="input-luxe w-full !text-sm" type="email" placeholder={tr("E-Mail (optional)", "E-mail (optional)")} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" />
              </div>
            )}
            {!chatId && (
              <p className="text-[0.7rem] text-vanilla/60">{tr("Mit E-Mail bekommst du sofort deinen persönlichen Chat-Link zugeschickt.", "With your e-mail you'll get your personal chat link right away.")}</p>
            )}
            {/* Honeypot gegen Bots – für Menschen unsichtbar */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" name="website" />
            <div className="flex gap-2">
              <textarea
                className="input-luxe w-full !text-sm resize-none"
                rows={2}
                maxLength={2000}
                placeholder={tr("Deine Nachricht…", "Your message…")}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(e as unknown as React.FormEvent); } }}
              />
              <button type="submit" disabled={sending || !text.trim()} aria-label={tr("Senden", "Send")} className="btn-gold !px-3 !py-2 disabled:opacity-40 self-end">
                <Send size={16} />
              </button>
            </div>
            {error && <p className="text-xs text-bordeaux">{error}</p>}
            {!chatId ? (
              <p className="text-[0.6rem] leading-relaxed text-vanilla/45">
                {tr("Mit dem Senden wird deine Nachricht privat gespeichert, damit ich antworten kann. Mehr in der ", "By sending, your message is stored privately so I can reply. More in the ")}
                <Link to="/datenschutz" className="underline hover:text-champagne">{tr("Datenschutzerklärung", "privacy policy")}</Link>.
              </p>
            ) : (
              <button type="button" onClick={copyLink} className="flex items-center gap-1.5 text-[0.6rem] uppercase tracking-[0.14em] text-vanilla/50 hover:text-champagne">
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? tr("Link kopiert", "Link copied") : tr("Chat-Link kopieren (zum Wiederkommen)", "Copy chat link (to come back)")}
              </button>
            )}
          </form>
        </div>
      )}
    </>
  );
}
