import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { whatsappNumber } from "@/lib/countdown-share";
import type { ContactWay } from "@/lib/customer-contact";
import { getContactWay, setContactWay } from "@/lib/customer-contact.functions";

type Customer = { bookingId?: string; email?: string | null; phone?: string | null };

const target = ({ bookingId, email, phone }: Customer) =>
  bookingId ? { bookingId } : { email: email?.trim().toLowerCase() || undefined, phone: whatsappNumber(phone) || undefined };

function useContactQuery(customer: Customer) {
  const load = useServerFn(getContactWay);
  const data = target(customer);
  return useQuery({
    queryKey: ["contact-way", data],
    queryFn: () => load({ data }),
    enabled: Boolean(data.bookingId || data.phone || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email ?? "")),
    staleTime: 60_000,
  });
}

/** Schreibt der Kunde über WhatsApp oder die Nachrichten-App? Ohne Einstellung WhatsApp. */
export const useContactWay = (customer: Customer): ContactWay => useContactQuery(customer).data?.way ?? "whatsapp";

/** Speichert sofort und lädt alle Knöpfe neu, die davon abhängen. */
export function useSetContactWay() {
  const qc = useQueryClient();
  const save = useServerFn(setContactWay);
  return useMutation({
    mutationFn: ({ way, ...customer }: Customer & { way: ContactWay }) => save({ data: { ...target(customer), way } }),
    onSuccess: () => Promise.all(
      ["contact-way", "countdown-todos", "countdown-offer", "admin-appointment"].map((key) => qc.invalidateQueries({ queryKey: [key] })),
    ),
  });
}

function ContactButtons({ value, onChange, disabled }: { value: ContactWay; onChange: (way: ContactWay) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="Schreibt über" className="grid grid-cols-2 gap-2">
      {(["whatsapp", "sms"] as const).map((way) => (
        <button key={way} type="button" aria-pressed={value === way} disabled={disabled} onClick={() => onChange(way)}
          className={`border px-2 py-2.5 text-sm disabled:opacity-60 ${value === way ? "border-champagne bg-champagne text-background" : "border-champagne/30 text-vanilla/75 hover:bg-champagne/10"}`}>
          {way === "sms" ? "Nachrichten (SMS)" : "WhatsApp"}
        </button>
      ))}
    </div>
  );
}

/** In Eintragen-Formularen: value null = noch nicht angetippt, dann gilt das Gespeicherte oder WhatsApp. */
export function ContactChoice({ email, phone, value, onChange }: { email?: string | null; phone?: string | null; value: ContactWay | null; onChange: (way: ContactWay) => void }) {
  const saved = useContactWay({ email, phone });
  return (
    <div>
      <div className="eyebrow mb-1">Schreibt über</div>
      <ContactButtons value={value ?? saved} onChange={onChange} />
      <p className="mt-1 text-[0.65rem] text-vanilla/55">Fertige Texte öffnen sich dann in dieser App.</p>
    </div>
  );
}

/** Bei einem vorhandenen Kunden oder Termin: speichert sofort. */
export function ContactWayField(customer: Customer) {
  const saved = useContactQuery(customer);
  const mut = useSetContactWay();
  const way = mut.isPending ? mut.variables.way : saved.data?.way ?? "whatsapp";
  const error = mut.error ?? saved.error;
  return (
    <div>
      <div className="eyebrow mb-1.5">Schreibt über</div>
      <ContactButtons value={way} disabled={saved.isLoading || mut.isPending} onChange={(next) => mut.mutate({ ...customer, way: next })} />
      <p className="mt-1 text-xs text-vanilla/60">
        {way === "sms" ? "Fertige Texte öffnen sich in der Nachrichten-App statt in WhatsApp." : "Fertige Texte öffnen sich in WhatsApp."}
      </p>
      {error && <p role="alert" className="mt-1 text-xs text-red-300">{(error as Error).message}</p>}
    </div>
  );
}
