import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { updateCustomPartner } from "@/lib/custom-booking.functions";
import { ANY_PARTNER, parseCustomPartner, type CustomPartnerChoice } from "@/lib/custom-partner-choice";
import { DUO_PARTNER_NAMES } from "@/lib/duo-partner-image";

/** Zeigt bei Custom-Anfragen Single/Duo samt Kollegin und lässt es per Klick nachtragen. */
export function CustomPartnerEditor({ bookingId, message }: { bookingId: string; message: string | null }) {
  const qc = useQueryClient();
  const save = useServerFn(updateCustomPartner);
  const mut = useMutation({
    mutationFn: (choice: CustomPartnerChoice) =>
      save({ data: { id: bookingId, session_type: choice.isDuo ? "duo" : "single", partner: choice.partner } }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["admin-bookings"] }),
        qc.invalidateQueries({ queryKey: ["admin-booking-detail", bookingId] }),
      ]),
  });
  const current = mut.isPending ? mut.variables : parseCustomPartner(message);
  const partners = [...DUO_PARTNER_NAMES, ANY_PARTNER];
  if (current?.partner && !partners.includes(current.partner)) partners.unshift(current.partner);

  const button = (label: string, active: boolean, choice: CustomPartnerChoice) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      disabled={mut.isPending}
      onClick={() => { if (!active) mut.mutate(choice); }}
      className={`border px-3 py-2 text-xs transition ${active ? "border-champagne bg-champagne/20 text-champagne" : "border-vanilla/25 text-vanilla/70 hover:border-champagne/50"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="mb-3 border border-champagne/25 bg-champagne/5 p-3">
      <div className="mb-2 text-[0.6rem] uppercase tracking-[0.2em] text-champagne/80">
        Single oder Duo{current ? "" : " · noch nicht angegeben"}
      </div>
      <div className="flex flex-wrap gap-2">
        {button("Single", current?.isDuo === false, { isDuo: false, partner: null })}
        {button("Duo", current?.isDuo === true, { isDuo: true, partner: null })}
      </div>
      {current?.isDuo && (
        <div className="mt-3">
          <div className="mb-2 text-xs text-vanilla/60">Mit wem?</div>
          <div className="flex flex-wrap gap-2">
            {partners.map((name) =>
              button(name === ANY_PARTNER ? "Egal / meine Wahl" : name, current.partner === name, { isDuo: true, partner: name }),
            )}
          </div>
        </div>
      )}
      {mut.isError && <p role="alert" className="mt-2 text-xs text-destructive">{mut.error.message}</p>}
    </div>
  );
}
