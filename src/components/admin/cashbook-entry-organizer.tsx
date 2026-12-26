import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Building2, CalendarDays, ChevronDown, Crown, KeyRound, Megaphone, MinusCircle, PencilLine, Plus, PlusCircle, Phone, UserRound, Video } from "lucide-react";
import { createAdvertisingExpense, createCashBookEntry, createOtherExpense, createStudioRentExpense } from "@/lib/cashbook.functions";
import { saveLongtermPhone } from "@/lib/longterm.functions";
import { KEYHOLDING_PACKAGES, KEYHOLDING_STUDIO, keyholdingEndDate } from "@/lib/keyholding";

const today = () => new Date().toISOString().slice(0, 10);
const METHODS = ["Bar", "PayPal", "Überweisung", "Karte", "Sonstige"] as const;
type IncomeKind = "external" | "financial_slave" | "custom" | "phone" | "cam" | "longterm" | "keyholding";
const LONGTERM_PACKAGES: ReadonlyArray<{ name: string; amount: number | null }> = [
  { name: "Basis", amount: 300 },
  { name: "Intensiv", amount: 500 },
  { name: "Premium", amount: 750 },
  { name: "Individuell", amount: null },
];
function addOneMonth(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const target = new Date(Date.UTC(y, m, d));
  // z. B. 31.01. → 28./29.02. statt 03.03.
  if (target.getUTCDate() !== d) target.setUTCDate(0);
  return target.toISOString().slice(0, 10);
}
function formatDe(isoDate: string) {
  const [y, m, d] = isoDate.split("-");
  return y && m && d ? `${d}.${m}.${y}` : isoDate;
}
type ExpenseKind = "studio" | "advertising" | "other";
const parseAmount = (value: string) => Number(value.trim().replace(/\s/g, "").replace(",", "."));

export function CashbookEntryOrganizer() {
  const qc = useQueryClient();
  const createIncome = useServerFn(createCashBookEntry);
  const createStudioExpense = useServerFn(createStudioRentExpense);
  const createAdvertising = useServerFn(createAdvertisingExpense);
  const createOther = useServerFn(createOtherExpense);
  const savePhone = useServerFn(saveLongtermPhone);
  const [mode, setMode] = useState<"income" | "expense" | null>(null);
  const [incomeKind, setIncomeKind] = useState<IncomeKind | null>(null);
  const [expenseKind, setExpenseKind] = useState<ExpenseKind | null>(null);
  const [date, setDate] = useState(today());
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const [value, setValue] = useState("");
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [purpose, setPurpose] = useState("");
  const [minutes, setMinutes] = useState("");
  const [pkg, setPkg] = useState("");
  const [until, setUntil] = useState("");
  const [phone, setPhone] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const reset = () => { setDate(today()); setName(""); setPlace(""); setValue(""); setMethod(""); setNote(""); setPurpose(""); setMinutes(""); setPkg(""); setUntil(""); setPhone(""); };

  // Direkt aus dem Admin-Start öffnen, z. B. /admin/kassenbuch?neu=camsession
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("neu");
    const kind: IncomeKind | null = wanted === "camsession" ? "cam" : wanted === "langzeiterziehung" ? "longterm" : wanted === "keyholding" ? "keyholding" : wanted === "zahlsklave" ? "financial_slave" : wanted === "telefon" ? "phone" : null;
    if (!kind) return;
    setMode("income");
    setIncomeKind(kind);
    window.setTimeout(() => rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }, []);
  const title = useMemo(() => mode === "income"
    ? incomeKind === "cam" ? "Camsession" : incomeKind === "longterm" ? "Langzeiterziehung" : incomeKind === "keyholding" ? "Keyholding" : incomeKind === "phone" ? "Telefon-Session" : incomeKind === "external" ? "Externer Termin" : incomeKind === "financial_slave" ? "Zahlsklave" : incomeKind === "custom" ? "Custom" : ""
    : expenseKind === "studio" ? "Studiomiete" : expenseKind === "advertising" ? "Werbung" : expenseKind === "other" ? "Sonstige Ausgabe" : "", [mode, incomeKind, expenseKind]);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = parseAmount(value);
      if (!Number.isFinite(parsed) || parsed <= 0) throw new Error("Bitte einen gültigen Betrag größer als 0 € eingeben.");
      if (!method.trim()) throw new Error("Bitte eine Zahlungsart auswählen.");

      if (mode === "income") {
        if (!incomeKind || !name.trim()) throw new Error("Bitte Kategorie und Name ausfüllen.");
        if (incomeKind === "cam") {
          const duration = Number(minutes);
          if (!Number.isInteger(duration) || duration <= 0) throw new Error("Bitte die Dauer in Minuten eintragen.");
          const camNote = [`${duration} Min.`, note.trim() || null].filter(Boolean).join(" · ");
          return createIncome({ data: { studio: "Camsession", datum: date, kunde: name.trim(), anzahlung: parsed, anzahlung_method: method.trim(), anzahlung_datum: date, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: camNote } });
        }
        if (incomeKind === "longterm") {
          const endDate = until || addOneMonth(date);
          if (endDate < date) throw new Error("„Laufzeit bis“ darf nicht vor dem Zahlungsdatum liegen.");
          const longtermNote = [`Paket ${pkg || "Individuell"}`, `Laufzeit bis ${formatDe(endDate)}`, note.trim() || null].filter(Boolean).join(" · ");
          const created = await createIncome({ data: { studio: "Langzeiterziehung", datum: date, kunde: name.trim(), anzahlung: parsed, anzahlung_method: method.trim(), anzahlung_datum: date, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: longtermNote } });
          if (phone.trim()) await savePhone({ data: { kunde: name.trim(), phone: phone.trim() } });
          return created;
        }
        if (incomeKind === "keyholding") {
          const chosen = KEYHOLDING_PACKAGES.find((p) => p.name === pkg);
          if (!chosen && !until) throw new Error("Bitte die Laufzeit auswählen oder „Laufzeit bis“ eintragen.");
          const endDate = until || keyholdingEndDate(date, chosen!);
          if (endDate < date) throw new Error("„Laufzeit bis“ darf nicht vor dem Zahlungsdatum liegen.");
          const keyNote = [`Keyholding ${chosen?.name ?? "Individuell"}`, `Laufzeit bis ${formatDe(endDate)}`, note.trim() || null].filter(Boolean).join(" · ");
          return createIncome({ data: { studio: KEYHOLDING_STUDIO, datum: date, kunde: name.trim(), anzahlung: parsed, anzahlung_method: method.trim(), anzahlung_datum: date, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: keyNote } });
        }
        const studio = incomeKind === "phone" ? "Telefon-Session" : incomeKind === "financial_slave" ? "Zahlsklave" : incomeKind === "custom" ? "Custom Content" : place.trim() || "Externer Termin";
        const categoryNote = incomeKind === "financial_slave" ? "Zahlsklave" : incomeKind === "custom" ? ["Custom Content", note.trim()].filter(Boolean).join(" · ") : note.trim() || null;
        return createIncome({ data: { studio, datum: date, kunde: name.trim(), anzahlung: parsed, anzahlung_method: method.trim(), anzahlung_datum: date, bar: 0, restzahlung_method: null, restzahlung_datum: null, notiz: categoryNote } });
      }

      if (expenseKind === "studio") {
        if (!place.trim()) throw new Error("Bitte das Studio eintragen.");
        return createStudioExpense({ data: { studio: place.trim(), datum: date, betrag: parsed, zahlungsart: method.trim(), notiz: note.trim() || null } });
      }
      if (expenseKind === "advertising") {
        if (!place.trim()) throw new Error("Bitte Anbieter oder Kanal eintragen.");
        return createAdvertising({ data: { studio: place.trim(), datum: date, betrag: parsed, zahlungsart: method.trim(), notiz: note.trim() || null } });
      }
      if (expenseKind === "other") {
        if (!purpose.trim()) throw new Error("Bitte eintragen, wofür die Ausgabe war.");
        return createOther({ data: { purpose: purpose.trim(), datum: date, betrag: parsed, zahlungsart: method.trim(), notiz: note.trim() || null } });
      }
      throw new Error("Bitte eine Kategorie auswählen.");
    },
    onSuccess: async () => { reset(); await Promise.all([qc.invalidateQueries({ queryKey: ["cashbook"] }), qc.invalidateQueries({ queryKey: ["longterm-clients"] })]); },
  });

  return <>
    <div ref={rootRef} className="cashbook-organizer scroll-mt-24 bg-card border border-champagne/25 p-3 md:p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="eyebrow text-champagne">Eintrag hinzufügen</div>
        <ChevronDown size={15} className="text-vanilla/45" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { setMode(mode === "income" ? null : "income"); setIncomeKind(null); setExpenseKind(null); reset(); }} className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-sm uppercase tracking-[0.08em] ${mode === "income" ? "border-champagne bg-champagne/10 text-champagne" : "border-champagne/30 text-vanilla/80"}`}><PlusCircle size={16}/>Einnahmen</button>
        <button type="button" onClick={() => { setMode(mode === "expense" ? null : "expense"); setIncomeKind(null); setExpenseKind(null); reset(); }} className={`flex items-center justify-center gap-2 border px-3 py-2.5 text-sm uppercase tracking-[0.08em] ${mode === "expense" ? "border-bordeaux/70 bg-bordeaux/10 text-champagne" : "border-bordeaux/35 text-vanilla/80"}`}><MinusCircle size={16}/>Ausgaben</button>
      </div>

      {mode === "income" && <div className="space-y-3 border-t border-champagne/15 pt-3">
        <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
          <CategoryButton active={incomeKind === "cam"} onClick={() => { setIncomeKind("cam"); reset(); }} icon={<Video size={14}/>} label="Camsession" />
          <CategoryButton active={incomeKind === "longterm"} onClick={() => { setIncomeKind("longterm"); reset(); }} icon={<Crown size={14}/>} label="Langzeiterziehung" />
          <CategoryButton active={incomeKind === "keyholding"} onClick={() => { setIncomeKind("keyholding"); reset(); }} icon={<KeyRound size={14}/>} label="Keyholding" />
          <CategoryButton active={incomeKind === "phone"} onClick={() => { setIncomeKind("phone"); reset(); }} icon={<Phone size={14}/>} label="Telefon-Session" />
          <CategoryButton active={incomeKind === "external"} onClick={() => { setIncomeKind("external"); reset(); }} icon={<CalendarDays size={14}/>} label="Externer Termin" />
          <CategoryButton active={incomeKind === "financial_slave"} onClick={() => { setIncomeKind("financial_slave"); reset(); }} icon={<UserRound size={14}/>} label="Zahlsklave" />
          <CategoryButton active={incomeKind === "custom"} onClick={() => { setIncomeKind("custom"); reset(); }} icon={<PencilLine size={14}/>} label="Custom" />
        </div>
        {incomeKind === "longterm" && <div>
          <div className="eyebrow mb-1.5 text-[0.6rem]">Paket</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">{LONGTERM_PACKAGES.map(p => <button key={p.name} type="button" onClick={() => { setPkg(p.name); if (p.amount != null) setValue(String(p.amount)); mutation.reset(); }} className={`border px-2 py-2 text-xs ${pkg === p.name ? "border-champagne bg-champagne/10 text-champagne" : "border-champagne/25 text-vanilla/75"}`}>{p.name}<span className="block text-[0.65rem] text-vanilla/50">{p.amount != null ? `${p.amount} € / Monat` : "Preis frei"}</span></button>)}</div>
          <label className="mt-3 block">
            <span className="eyebrow mb-1.5 block text-[0.6rem]">Laufzeit bis (optional)</span>
            <input type="date" value={until} min={date} onChange={(e) => { setUntil(e.target.value); mutation.reset(); }} className="luxe-input w-full" />
            <span className="mt-1 block text-[0.65rem] text-vanilla/50">
              {until ? `Läuft bis ${formatDe(until)}.` : `Leer lassen = genau 1 Monat (bis ${formatDe(addOneMonth(date))}).`} Den Betrag kannst du unten frei ändern, z. B. zum Reinschnuppern.
            </span>
          </label>
          <label className="mt-3 block">
            <span className="eyebrow mb-1.5 block text-[0.6rem]">Handynummer (WhatsApp)</span>
            <input type="tel" inputMode="tel" placeholder="z. B. +49 170 1234567" value={phone} onChange={(e) => { setPhone(e.target.value); mutation.reset(); }} className="luxe-input w-full" />
            <span className="mt-1 block text-[0.65rem] text-vanilla/50">Wird beim Kunden gespeichert. Dann gehen die Aufgaben per WhatsApp-Knopf direkt an ihn.</span>
          </label>
        </div>}
        {incomeKind === "keyholding" && <div>
          <div className="eyebrow mb-1.5 text-[0.6rem]">Laufzeit</div>
          <div className="grid grid-cols-3 gap-1.5">{KEYHOLDING_PACKAGES.map(p => <button key={p.name} type="button" onClick={() => { setPkg(p.name); setUntil(""); if (p.price != null) setValue(String(p.price)); mutation.reset(); }} className={`border px-2 py-2 text-xs ${pkg === p.name ? "border-champagne bg-champagne/10 text-champagne" : "border-champagne/25 text-vanilla/75"}`}>{p.name}<span className="block text-[0.65rem] text-vanilla/50">{p.price != null ? `${p.price} €` : "Preis frei"}</span></button>)}</div>
          <label className="mt-3 block">
            <span className="eyebrow mb-1.5 block text-[0.6rem]">Laufzeit bis (optional)</span>
            <input type="date" value={until} min={date} onChange={(e) => { setUntil(e.target.value); mutation.reset(); }} className="luxe-input w-full" />
            <span className="mt-1 block text-[0.65rem] text-vanilla/50">
              {until ? `Läuft bis ${formatDe(until)}.` : pkg ? `Leer lassen = bis ${formatDe(keyholdingEndDate(date, KEYHOLDING_PACKAGES.find((p) => p.name === pkg) ?? { months: 1 }))}.` : "Oder oben eine Laufzeit antippen."}
            </span>
          </label>
        </div>}
        {incomeKind && <EntryForm fixedAmounts={incomeKind === "phone" ? [50, 75, 100] : undefined} mode="income" title={title} date={date} setDate={setDate} name={name} setName={setName} place={place} setPlace={setPlace} value={value} setValue={setValue} method={method} setMethod={setMethod} note={note} setNote={setNote} showPlace={incomeKind === "external"} placeLabel="Studio / Ort" showMinutes={incomeKind === "cam"} minutes={minutes} setMinutes={setMinutes} pending={mutation.isPending} error={mutation.error} onSubmit={() => mutation.mutate()} />}
      </div>}

      {mode === "expense" && <div className="space-y-3 border-t border-champagne/15 pt-3">
        <div className="grid grid-cols-3 gap-1.5">
          <CategoryButton active={expenseKind === "studio"} onClick={() => { setExpenseKind("studio"); reset(); }} icon={<Building2 size={14}/>} label="Studiomiete" expense />
          <CategoryButton active={expenseKind === "advertising"} onClick={() => { setExpenseKind("advertising"); reset(); }} icon={<Megaphone size={14}/>} label="Werbung" expense />
          <CategoryButton active={expenseKind === "other"} onClick={() => { setExpenseKind("other"); reset(); }} icon={<PencilLine size={14}/>} label="Sonstiges" expense />
        </div>
        {expenseKind && <EntryForm mode="expense" title={title} date={date} setDate={setDate} name={name} setName={setName} place={place} setPlace={setPlace} value={value} setValue={setValue} method={method} setMethod={setMethod} note={note} setNote={setNote} showPlace={expenseKind !== "other"} placeLabel={expenseKind === "studio" ? "Studio" : "Anbieter / Kanal"} showPurpose={expenseKind === "other"} purpose={purpose} setPurpose={setPurpose} pending={mutation.isPending} error={mutation.error} onSubmit={() => mutation.mutate()} />}
      </div>}
    </div>
    <style>{`
      @media (max-width: 639px) {
        .cashbook-organizer input[type="date"] {
          display: block;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          -webkit-appearance: none;
          appearance: none;
          box-sizing: border-box;
        }
        .cashbook-organizer input[type="date"]::-webkit-date-and-time-value { text-align: left; }
        .cashbook-organizer .luxe-input {
          min-height: 42px;
          padding: .48rem .55rem !important;
          font-size: .95rem;
        }
      }
    `}</style>
  </>;
}

function CategoryButton({ active, onClick, icon, label, expense = false }: { active:boolean; onClick:()=>void; icon:ReactNode; label:string; expense?:boolean }) {
  return <button type="button" onClick={onClick} className={`flex min-h-[42px] items-center justify-center gap-1.5 border px-2 py-2 text-[9px] uppercase tracking-[0.06em] ${active ? (expense ? "border-bordeaux/70 bg-bordeaux/10 text-champagne" : "border-champagne bg-champagne/10 text-champagne") : (expense ? "border-bordeaux/25 text-vanilla/60" : "border-champagne/20 text-vanilla/60")}`}>{icon}<span className="leading-tight">{label}</span></button>;
}

function EntryForm(props: { showMinutes?: boolean; minutes?: string; setMinutes?: (v: string) => void; fixedAmounts?: number[]; mode:"income"|"expense"; title:string; date:string; setDate:(v:string)=>void; name:string; setName:(v:string)=>void; place:string; setPlace:(v:string)=>void; value:string; setValue:(v:string)=>void; method:string; setMethod:(v:string)=>void; note:string; setNote:(v:string)=>void; showPlace:boolean; placeLabel:string; showPurpose?:boolean; purpose?:string; setPurpose?:(v:string)=>void; pending:boolean; error:unknown; onSubmit:()=>void }) {
  return <form onSubmit={e => { e.preventDefault(); props.onSubmit(); }} className="border border-champagne/15 p-3 space-y-3">
    <div className="font-display text-base text-champagne">{props.title}</div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <Field label="Betrag (€)">{props.fixedAmounts ? <select required value={props.value} onChange={e=>props.setValue(e.target.value)} className="luxe-input"><option value="">Betrag auswählen</option>{props.fixedAmounts.map(amount => <option key={amount} value={amount}>{amount} €</option>)}</select> : <input required inputMode="decimal" value={props.value} onChange={e=>props.setValue(e.target.value)} placeholder="0,00" className="luxe-input"/>}</Field>
      <Field label={props.mode === "income" ? "Zahlungsart" : "Bezahlt mit"}><select required value={props.method} onChange={e=>props.setMethod(e.target.value)} className="luxe-input"><option value="">Auswählen</option>{METHODS.map(m=><option key={m}>{m}</option>)}</select></Field>
      <Field label={props.mode === "income" ? "Bezahlt am" : "Datum"}><input required type="date" value={props.date} onChange={e=>props.setDate(e.target.value)} className="luxe-input"/></Field>
      {props.mode === "income" && <Field label="Name"><input required value={props.name} onChange={e=>props.setName(e.target.value)} className="luxe-input"/></Field>}
      {props.showMinutes && <Field label="Dauer (Minuten)"><input required type="number" inputMode="numeric" min={1} step={1} value={props.minutes ?? ""} onChange={e=>props.setMinutes?.(e.target.value)} placeholder="z. B. 30" className="luxe-input"/></Field>}
      {props.showPlace && <Field label={props.placeLabel}><input required value={props.place} onChange={e=>props.setPlace(e.target.value)} className="luxe-input"/></Field>}
      {props.showPurpose && <Field label="Wofür?"><input required value={props.purpose ?? ""} onChange={e=>props.setPurpose?.(e.target.value)} placeholder="z. B. Deko" className="luxe-input"/></Field>}
      <div className="col-span-2 lg:col-span-4"><Field label="Notiz (optional)"><input value={props.note} onChange={e=>props.setNote(e.target.value)} className="luxe-input"/></Field></div>
    </div>
    <button disabled={props.pending} className="btn-gold flex w-full items-center justify-center gap-2 !px-3 !py-2.5 text-sm"><Plus size={14}/>{props.pending ? "Speichere…" : "Speichern"}</button>
    {props.error instanceof Error && <p className="text-sm text-bordeaux">{props.error.message}</p>}
  </form>;
}

function Field({ label, children }: { label:string; children:ReactNode }) { return <label className="block min-w-0 space-y-1"><span className="block text-[9px] uppercase tracking-[.16em] text-vanilla/55">{label}</span>{children}</label>; }
