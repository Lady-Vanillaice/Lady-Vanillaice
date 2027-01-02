import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HeartHandshake } from "lucide-react";
import { FoldCard, SAVE_BUTTON } from "@/components/admin/fold-card";
import { decideProfileShare, getProfileChangeTodos, getProfileShare } from "@/lib/appointment-page.functions";
import { SHARE_FIELDS, SHARE_LABEL, SHARE_MAX, type ShareField, type ShareValues } from "@/lib/customer-profile-share";

/** Buchung: Was der Kunde bei Vorlieben, Tabus und Safeword sieht. Änderungen von ihm werden hier bestätigt. */
export function ProfileShareCard({ bookingId }: { bookingId: string }) {
  const qc = useQueryClient();
  const load = useServerFn(getProfileShare);
  const decide = useServerFn(decideProfileShare);
  const key = ["profile-share", bookingId];
  const q = useQuery({ queryKey: key, queryFn: () => load({ data: { id: bookingId } }), refetchInterval: 60_000 });
  const [edits, setEdits] = useState<Partial<ShareValues>>({});
  const mut = useMutation({
    mutationFn: (v: { action: "accept" | "decline" | "release"; values?: Partial<ShareValues> }) => decide({ data: { id: bookingId, values: {}, ...v } }),
    onSuccess: (next) => {
      setEdits({});
      qc.setQueryData(key, next);
      ["profile-change-todos", "admin-booking-detail", "customers"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    },
  });
  const data = q.data;
  if (!data) return q.error ? <p role="alert" className="mb-3 text-sm text-red-300">{(q.error as Error).message}</p> : null;

  const pending = data.pending?.fields ?? null;
  const input = (field: ShareField, start: string) => {
    const props = {
      "aria-label": SHARE_LABEL[field],
      className: "input-luxe mt-1 w-full !text-base",
      maxLength: SHARE_MAX[field],
      value: edits[field] ?? start,
      onChange: (e: { target: { value: string } }) => setEdits((old) => ({ ...old, [field]: e.target.value })),
    };
    return field === "safeword" ? <input {...props} /> : <textarea rows={5} {...props} />;
  };
  const error = mut.error && <p role="alert" className="mt-3 text-sm text-red-300">{(mut.error as Error).message}</p>;

  if (pending) {
    const changed = SHARE_FIELDS.filter((f) => pending[f] !== undefined);
    return (
      <section className="mb-4 border-2 border-champagne bg-champagne/10 p-4">
        <h2 className="font-display text-xl text-champagne">Er möchte etwas ändern</h2>
        <p className="mt-1 text-sm text-vanilla/70">
          Erst wenn du übernimmst, steht es so im CRM. Du kannst den Text vorher noch anpassen.
          {data.isNew ? " Er ist noch nicht im CRM und wird dabei angelegt." : data.customer ? ` Gespeichert wird bei „${data.customer}“.` : ""}
        </p>
        {changed.map((field) => (
          <div key={field} className="mt-4">
            <h3 className="text-base text-vanilla">{SHARE_LABEL[field]}</h3>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-vanilla/60">Bisher: {data.current[field] || "nichts eingetragen"}</p>
            {data.hidden.includes(field) && <p className="mt-1 text-sm text-amber-200">Diesen bisherigen Text sieht er nicht. Beim Übernehmen kommt er in deine private Notiz.</p>}
            <div className="mt-2 text-sm text-champagne">Neu{pending[field] ? "" : " (er hat alles gelöscht)"}:</div>
            {input(field, pending[field]!)}
          </div>
        ))}
        <button type="button" disabled={mut.isPending} className={`mt-4 ${SAVE_BUTTON}`}
          onClick={() => mut.mutate({ action: "accept", values: Object.fromEntries(changed.map((f) => [f, edits[f] ?? pending[f]!])) })}>
          {mut.isPending ? "Speichere…" : "Übernehmen"}
        </button>
        <button type="button" disabled={mut.isPending} onClick={() => mut.mutate({ action: "decline" })} className="mt-2 w-full border border-champagne/40 px-4 py-3 text-base text-champagne hover:bg-champagne/10 disabled:opacity-40">Ablehnen</button>
        {error}
      </section>
    );
  }

  const hidden = data.hidden;
  const shown = SHARE_FIELDS.filter((f) => data.visible[f]);
  return (
    <FoldCard icon={HeartHandshake} title="Das sieht er: Vorlieben & Tabus" tone={hidden.length ? "warn" : "normal"}
      info={hidden.length ? `Noch verborgen: ${hidden.map((f) => SHARE_LABEL[f]).join(", ")}` : shown.length ? `${shown.map((f) => SHARE_LABEL[f]).join(", ")} sichtbar` : "Noch nichts eingetragen"}>
      <p className="text-sm text-vanilla/60">Steht auf seiner Termin-Seite. Deine Notizen, Gesundheit und Sonderregelungen sieht er nie. Bemerkungen über ihn schreibst du am besten immer in die Notiz.</p>
      {shown.map((field) => (
        <div key={field} className="mt-3 text-sm">
          <div className="text-champagne">{SHARE_LABEL[field]}</div>
          <p className="whitespace-pre-wrap break-words text-vanilla/85">{data.visible[field]}</p>
        </div>
      ))}
      {hidden.length > 0 && (
        <div className="mt-4 border-t border-champagne/15 pt-4">
          <p className="text-sm text-amber-200">Das hier sieht er noch nicht, weil es nach einer Bemerkung von dir klingt. Lösch raus, was er nicht lesen soll, und tippe dann auf den Knopf darunter. Dein bisheriger Text bleibt in deiner privaten Notiz.</p>
          {hidden.map((field) => (
            <div key={field} className="mt-3">
              <div className="text-sm text-champagne">{SHARE_LABEL[field]}</div>
              {input(field, data.current[field])}
              <button type="button" disabled={mut.isPending} onClick={() => mut.mutate({ action: "release", values: { [field]: edits[field] ?? data.current[field] } })}
                className="mt-2 w-full border border-champagne/40 px-4 py-2.5 text-sm text-champagne hover:bg-champagne/10 disabled:opacity-40">{SHARE_LABEL[field]} ihm zeigen</button>
            </div>
          ))}
        </div>
      )}
      {error}
    </FoldCard>
  );
}

/** Startseite: Kunden, die Vorlieben, Tabus oder Safeword ändern möchten. */
export function ProfileChangeReminder() {
  const load = useServerFn(getProfileChangeTodos);
  const q = useQuery({ queryKey: ["profile-change-todos"], queryFn: () => load(), refetchInterval: 5 * 60_000 });
  const todos = q.data ?? [];
  if (!todos.length) return null;
  return (
    <div className="border-2 border-champagne sm:col-span-2 bg-champagne/10 p-4">
      <h2 className="mb-1 flex items-center gap-2 font-display text-xl text-champagne"><HeartHandshake size={20} className="shrink-0" /> Vorlieben & Tabus bestätigen ({todos.length})</h2>
      <ul className="divide-y divide-champagne/15">
        {todos.map((t) => (
          <li key={t.id}><Link to="/admin/buchung/$id" params={{ id: t.id }} className="block break-words py-3 text-vanilla">{t.guestName} <span className="text-sm text-vanilla/60">möchte etwas ändern · ansehen</span></Link></li>
        ))}
      </ul>
    </div>
  );
}
