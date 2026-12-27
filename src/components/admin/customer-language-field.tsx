import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { CustomerLanguage } from "@/lib/customer-language";
import { getCustomerLanguage, setCustomerLanguage } from "@/lib/customer-language.functions";

type Customer = { bookingId?: string; email?: string | null };

/** Eingestellte Sprache eines Kunden (über die Buchung oder seine E-Mail). Ohne Einstellung Deutsch. */
export function useCustomerLanguage({ bookingId, email }: Customer) {
  const load = useServerFn(getCustomerLanguage);
  const address = email?.trim().toLowerCase() ?? "";
  return useQuery({
    queryKey: ["customer-language", bookingId ?? address],
    queryFn: () => load({ data: bookingId ? { bookingId } : { email: address } }),
    enabled: Boolean(bookingId) || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address),
  });
}

function LanguageButtons({ value, onChange, disabled }: { value: CustomerLanguage; onChange: (lang: CustomerLanguage) => void; disabled?: boolean }) {
  return (
    <div role="group" aria-label="Sprache" className="grid grid-cols-2 gap-2">
      {(["de", "en"] as const).map((lang) => (
        <button key={lang} type="button" aria-pressed={value === lang} disabled={disabled} onClick={() => onChange(lang)}
          className={`border px-3 py-2.5 text-sm disabled:opacity-60 ${value === lang ? "border-champagne bg-champagne text-background" : "border-champagne/30 text-vanilla/75 hover:bg-champagne/10"}`}>
          {lang === "de" ? "Deutsch" : "Englisch"}
        </button>
      ))}
    </div>
  );
}

/** In Eintragen-Formularen: value null = noch nicht angetippt, dann gilt die gespeicherte Sprache oder Deutsch. */
export function LanguageChoice({ email, value, onChange }: { email?: string | null; value: CustomerLanguage | null; onChange: (lang: CustomerLanguage) => void }) {
  const saved = useCustomerLanguage({ email });
  return (
    <div>
      <div className="eyebrow mb-1">Sprache</div>
      <LanguageButtons value={value ?? saved.data?.lang ?? "de"} onChange={onChange} />
      <p className="mt-1 text-[0.65rem] text-vanilla/55">In dieser Sprache bekommt der Kunde Mails, WhatsApp-Texte und seine Termin-Seite.</p>
    </div>
  );
}

/** Bei einem vorhandenen Kunden: speichert sofort und lädt die fertigen Texte neu. */
export function CustomerLanguageField(customer: Customer) {
  const qc = useQueryClient();
  const save = useServerFn(setCustomerLanguage);
  const saved = useCustomerLanguage(customer);
  const mut = useMutation({
    mutationFn: (lang: CustomerLanguage) => save({ data: { ...(customer.bookingId ? { bookingId: customer.bookingId } : { email: customer.email ?? "" }), lang } }),
    onSuccess: () => Promise.all(
      ["customer-language", "countdown-todos", "countdown-offer", "admin-appointment"].map((key) => qc.invalidateQueries({ queryKey: [key] })),
    ),
  });
  const lang = mut.isPending ? mut.variables : saved.data?.lang ?? "de";
  const error = mut.error ?? saved.error;
  return (
    <div>
      <div className="eyebrow mb-1.5">Sprache</div>
      <LanguageButtons value={lang} disabled={saved.isLoading || mut.isPending} onChange={(next) => mut.mutate(next)} />
      <p className="mt-1 text-xs text-vanilla/60">
        {lang === "en"
          ? "Mails, WhatsApp-Texte und Termin-Seite sind auf Englisch. Was du selbst schreibst, wird nicht übersetzt."
          : "Mails, WhatsApp-Texte und Termin-Seite sind auf Deutsch."}
      </p>
      {error && <p role="alert" className="mt-1 text-xs text-red-300">{(error as Error).message}</p>}
    </div>
  );
}
