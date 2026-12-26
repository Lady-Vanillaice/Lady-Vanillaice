import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarPlus, ClipboardList, User, UserPlus } from "lucide-react";
import { type listAdminChats, requestChatProfile, saveChatCustomer } from "@/lib/chat.functions";
import { listCustomers, type CustomerRow } from "@/lib/customers.functions";

type ChatRow = Awaited<ReturnType<typeof listAdminChats>>[number];

const norm = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase("de-DE");
const nameOf = (c: CustomerRow) => c.note?.pseudonym || c.names[0] || c.email;
const smallButton = "!py-2 !px-3 !text-[0.6rem] disabled:opacity-40";

/** Im Admin-Chat: Gast nach Vorlieben, Tabus usw. fragen und ihn als Kunden speichern. */
export function ChatCustomerPanel({ chat }: { chat: ChatRow }) {
  const qc = useQueryClient();
  const requestFn = useServerFn(requestChatProfile);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const profile = chat.profile;
  const requested = profile?.status === "requested";
  const newAnswers = !!profile?.answeredAt && (!chat.customer || profile.answeredAt > chat.customer.savedAt);

  const request = useMutation({
    mutationFn: () => requestFn({ data: { id: chat.id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-chats"] }),
  });

  return (
    <div ref={boxRef} className="border-t border-champagne/15 p-3 space-y-3">
      <p className="text-xs text-vanilla/65">
        {newAnswers
          ? "Seine Angaben sind da. Prüf sie kurz und speichere sie beim Kunden."
          : requested
            ? "Die Fragen stehen in seinem Chat. Sobald er antwortet, siehst du es hier."
            : chat.customer
              ? `Gespeichert bei „${chat.customer.name}“.`
              : "Termin kommt zustande? Schick ihm die Fragen zu Vorlieben, Tabus, Safeword und Gesundheit."}
      </p>
      <div className="flex flex-wrap gap-2">
        {!requested && (
          <button type="button" disabled={request.isPending} onClick={() => request.mutate()} className={`${profile || chat.customer ? "btn-outline-gold" : "btn-gold"} ${smallButton}`}>
            <ClipboardList size={12} /> {request.isPending ? "Sendet…" : profile ? "Nochmal fragen" : "Fragen schicken"}
          </button>
        )}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${newAnswers ? "btn-gold" : "btn-outline-gold"} ${smallButton}`}>
          <UserPlus size={12} /> {open ? "Schließen" : newAnswers ? "Angaben prüfen" : chat.customer ? "Angaben ergänzen" : "Als Kunden anlegen"}
        </button>
        {chat.customer && (
          <>
            <Link to="/admin/kunden" search={{ chat: chat.id }} className={`btn-outline-gold ${smallButton}`}><User size={12} /> Kundenprofil</Link>
            <Link to="/admin/termin-extern" search={{ chat: chat.id }} className={`btn-outline-gold ${smallButton}`}><CalendarPlus size={12} /> Termin eintragen</Link>
          </>
        )}
      </div>
      {request.error && <p role="alert" className="text-xs text-bordeaux">{(request.error as Error).message}</p>}
      {open && <CustomerForm key={profile?.answeredAt ?? "leer"} chat={chat} onSaved={() => {
        setOpen(false);
        // Das Formular klappt zu – die Bestätigung im Bild behalten.
        window.setTimeout(() => boxRef.current?.scrollIntoView({ block: "center" }), 50);
      }} />}
    </div>
  );
}

function CustomerForm({ chat, onSaved }: { chat: ChatRow; onSaved: () => void }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listCustomers);
  const saveFn = useServerFn(saveChatCustomer);
  const customersQ = useQuery({ queryKey: ["customers"], queryFn: () => listFn(), refetchOnMount: "always" });
  const customers = customersQ.data ?? [];
  const p = chat.profile;
  const [values, setValues] = useState({
    name: chat.customer?.name ?? chat.name,
    phone: p?.phone ?? "",
    vorlieben: p?.vorlieben ?? "",
    tabus: p?.tabus ?? "",
    safeword: p?.safeword ?? "",
    gesundheit: p?.gesundheit ?? "",
  });
  // undefined = noch nichts gewählt, "" = neuer Kunde, sonst Kennung des vorhandenen Kunden
  const [choice, setChoice] = useState<string | undefined>(undefined);

  // Sicher ist die Zuordnung nur über den gespeicherten Kunden oder die E-Mail.
  const sure = customers.find((c) => norm(c.email) === norm(chat.customer?.email ?? chat.email)) ?? null;
  const sameName = sure || norm(values.name).length < 2
    ? []
    : customers.filter((c) => [c.note?.pseudonym, ...c.names].some((n) => norm(n) === norm(values.name)));
  const picked = sure ?? sameName.find((c) => c.email === choice) ?? null;
  const mustChoose = !sure && sameName.length > 0 && !picked && choice !== "";
  const knownPhone = picked?.note?.phone || picked?.phones[0] || "";

  const save = useMutation({
    mutationFn: () => saveFn({ data: { id: chat.id, existingEmail: picked?.email ?? null, ...values, name: picked ? nameOf(picked) : values.name } }),
    onSuccess: async () => {
      await Promise.all(["admin-chats", "customers", "admin-customers"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      onSaved();
    },
  });

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  const text = (key: "vorlieben" | "tabus" | "gesundheit", label: string) => (
    <label className="block"><span className="eyebrow block mb-1">{label}</span>
      <textarea rows={3} maxLength={4000} value={values[key]} onChange={set(key)} className="input-luxe w-full !text-sm" /></label>
  );

  if (customersQ.isLoading) return <p className="text-xs text-vanilla/60">Lädt…</p>;
  if (customersQ.error) return <p role="alert" className="text-xs text-bordeaux">{(customersQ.error as Error).message}</p>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!mustChoose) save.mutate(); }} className="space-y-3 border border-champagne/20 bg-background p-3">
      {sure ? (
        <p className="text-xs text-champagne">Gibt es schon: {nameOf(sure)}. Neues wird ergänzt, nichts überschrieben.</p>
      ) : (
        <label className="block"><span className="eyebrow block mb-1">Pseudonym</span>
          <input required minLength={2} maxLength={200} value={values.name} onChange={(e) => { set("name")(e); setChoice(undefined); }} className="input-luxe w-full !text-sm" /></label>
      )}
      {sameName.length > 0 && (
        <fieldset className="space-y-1.5 border border-champagne/25 p-3 text-xs text-vanilla/80">
          <legend className="px-1 text-champagne">Diesen Namen gibt es schon. Ist er es?</legend>
          {sameName.map((c) => (
            <label key={c.email} className="flex items-start gap-2">
              <input type="radio" name="kunde" checked={choice === c.email} onChange={() => setChoice(c.email)} className="mt-0.5 accent-champagne" />
              <span>Ja, {nameOf(c)} ({c.visits_count}× da gewesen{c.last_booking_at ? `, zuletzt ${new Date(c.last_booking_at).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}` : ""})</span>
            </label>
          ))}
          <label className="flex items-start gap-2">
            <input type="radio" name="kunde" checked={choice === ""} onChange={() => setChoice("")} className="mt-0.5 accent-champagne" />
            <span>Nein, neuer Kunde</span>
          </label>
        </fieldset>
      )}
      {text("vorlieben", "Vorlieben & Wünsche")}
      {text("tabus", "Tabus & Grenzen")}
      <label className="block"><span className="eyebrow block mb-1">Safeword</span>
        <input maxLength={200} value={values.safeword} onChange={set("safeword")} className="input-luxe w-full !text-sm" /></label>
      {text("gesundheit", "Gesundheit")}
      <label className="block"><span className="eyebrow block mb-1">Telefon</span>
        <input type="tel" maxLength={50} value={values.phone} onChange={set("phone")} className="input-luxe w-full !text-sm" /></label>
      {knownPhone && values.phone.trim() && knownPhone.replace(/\D/g, "") !== values.phone.replace(/\D/g, "") && (
        <p className="text-xs text-vanilla/60">Beim Kunden steht schon {knownPhone}. Diese Nummer bleibt.</p>
      )}
      {save.error && <p role="alert" className="text-xs text-bordeaux">{(save.error as Error).message}</p>}
      <button type="submit" disabled={save.isPending || mustChoose} className={`btn-gold ${smallButton}`}>
        {save.isPending ? "Speichert…" : picked ? "Beim Kunden ergänzen" : "Kunden anlegen"}
      </button>
    </form>
  );
}
