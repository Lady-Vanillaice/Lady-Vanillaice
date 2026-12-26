import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { sendVisitorProfile } from "@/lib/chat.functions";

type Result = Awaited<ReturnType<typeof sendVisitorProfile>>;

/** Kurze Fragen für den Termin, direkt im Chat. Erscheint nur, wenn Lady Vanilla Ice sie gestellt hat. */
export function ChatProfileForm({ chatId, hasEmail, en, onDone }: { chatId: string; hasEmail: boolean; en: boolean; onDone: (chat: Result) => void }) {
  const tr = (de: string, enText: string) => (en ? enText : de);
  const sendFn = useServerFn(sendVisitorProfile);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ vorlieben: "", tabus: "", safeword: "", gesundheit: "", phone: "", email: "" });
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      onDone(await sendFn({ data: { id: chatId, ...values, consent: true, lang: en ? "en" : "de" } }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(msg && msg.length < 160 && !msg.startsWith("[") ? msg : tr("Senden hat nicht geklappt. Bitte versuch es noch einmal.", "Sending failed. Please try again."));
      setSending(false);
    }
  }

  const label = "block text-xs text-vanilla/75 mb-1";
  return (
    <div className="border border-champagne/40 bg-champagne/[0.06] p-3">
      <div className="flex items-center gap-2 text-sm font-medium text-vanilla"><Lock size={13} className="text-champagne" /> {tr("Fragen für deinen Termin", "Questions for your session")}</div>
      <p className="mt-1.5 text-xs leading-relaxed text-vanilla/65">
        {tr(
          "Damit ich deine Wünsche kenne und deine Grenzen achte. Nur ich lese deine Antworten, und dein Pseudonym genügt.",
          "So that I know your wishes and respect your limits. Only I read your answers, and your pseudonym is enough.",
        )}
      </p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn-gold mt-3 !py-2 !px-4 !text-[0.65rem]">{tr("Fragen beantworten", "Answer questions")}</button>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <label className="block"><span className={label}>{tr("Vorlieben & Wünsche *", "Preferences & wishes *")}</span>
            <textarea required minLength={3} maxLength={1500} rows={3} className="input-luxe w-full !text-sm" placeholder={tr("Was wünschst du dir?", "What would you like?")} {...field("vorlieben")} /></label>
          <label className="block"><span className={label}>{tr("Tabus & Grenzen *", "Taboos & limits *")}</span>
            <textarea required minLength={2} maxLength={1500} rows={3} className="input-luxe w-full !text-sm" placeholder={tr("Was darf auf keinen Fall passieren?", "What must not happen?")} {...field("tabus")} /></label>
          <label className="block"><span className={label}>{tr("Safeword (optional)", "Safeword (optional)")}</span>
            <input maxLength={60} autoComplete="off" className="input-luxe w-full !text-sm" placeholder={tr("Zum Beispiel: Rot", "For example: Red")} {...field("safeword")} /></label>
          <label className="block"><span className={label}>{tr("Gesundheit (optional)", "Health (optional)")}</span>
            <textarea maxLength={1000} rows={2} className="input-luxe w-full !text-sm" placeholder={tr("Verletzungen, Allergien, Kreislauf …", "Injuries, allergies, circulation …")} {...field("gesundheit")} /></label>
          <label className="block"><span className={label}>{tr("Telefon (optional)", "Phone (optional)")}</span>
            <input type="tel" maxLength={50} autoComplete="tel" className="input-luxe w-full !text-sm" {...field("phone")} /></label>
          {!hasEmail && (
            <label className="block"><span className={label}>{tr("E-Mail (optional, für einen Hinweis auf meine Antwort)", "E-mail (optional, to notify you when I reply)")}</span>
              <input type="email" maxLength={200} autoComplete="email" className="input-luxe w-full !text-sm" {...field("email")} /></label>
          )}
          <label className="flex items-start gap-2 text-xs leading-relaxed text-vanilla/70">
            <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-champagne" />
            <span>
              {tr("Ich bin einverstanden, dass Lady Vanilla Ice diese Angaben (auch zu Sexualität und Gesundheit) zur Vorbereitung meiner Session privat speichert. Ich kann das jederzeit widerrufen. Mehr in der ", "I agree that Lady Vanilla Ice stores these details (including on sexuality and health) privately to prepare my session. I can withdraw this at any time. More in the ")}
              <Link to="/datenschutz" target="_blank" className="underline hover:text-champagne">{tr("Datenschutzerklärung", "privacy policy")}</Link>.
            </span>
          </label>
          {error && <p role="alert" className="text-xs text-bordeaux">{error}</p>}
          <button type="submit" disabled={sending} className="btn-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">{sending ? tr("Sendet…", "Sending…") : tr("Privat absenden", "Send privately")}</button>
        </form>
      )}
    </div>
  );
}
