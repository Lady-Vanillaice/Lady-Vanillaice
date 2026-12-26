import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { ManualBookingForm } from "@/components/admin/admin-shared";
import { useCreateManualBooking, useEntryFormData } from "@/components/admin/use-booking-entry";
import { getChatCustomer } from "@/lib/chat.functions";
import { listCustomers } from "@/lib/customers.functions";

export const Route = createFileRoute("/_authenticated/admin/termin-extern")({
  // ?chat=<id>: Formular mit dem Kunden aus diesem Homepage-Chat füllen.
  validateSearch: (s: Record<string, unknown>): { chat?: string } =>
    typeof s.chat === "string" && /^[a-f0-9]{32}$/.test(s.chat) ? { chat: s.chat } : {},
  head: () => ({ meta: [{ title: "Externer Termin — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  const { chat } = Route.useSearch();
  const { customers, studios } = useEntryFormData();
  const mut = useCreateManualBooking();
  const chatCustomerFn = useServerFn(getChatCustomer);
  const listFn = useServerFn(listCustomers);
  // Immer frisch laden: beim Eintragen ersetzt das Formular die Angaben beim Kunden.
  const chatQ = useQuery({
    queryKey: ["chat-booking-customer", chat],
    queryFn: async () => {
      const [saved, list] = await Promise.all([chatCustomerFn({ data: { id: chat! } }), listFn()]);
      return list.find((c) => c.email.toLowerCase() === saved?.email) ?? null;
    },
    enabled: !!chat,
    staleTime: Infinity,
    gcTime: 0,
  });
  return (
    <AdminSubpage title={chat ? "Termin aus dem Chat eintragen" : "Externen Termin eintragen"}>
      {chat && (
        <p className="mb-4 text-sm text-vanilla/65">
          <a href={`/admin/chat?c=${chat}`} className="text-champagne hover:underline">← Zum Chat</a>
          {chatQ.isLoading ? " · Lädt Angaben…" : chatQ.data ? " · Seine Angaben sind schon eingetragen." : " · Die Angaben konnten nicht geladen werden. Bitte wähle den Kunden unten aus."}
        </p>
      )}
      <div className="border border-champagne/25 bg-card p-5">
        <ManualBookingForm onCreate={(values) => mut.mutateAsync(values)} pending={mut.isPending} customers={customers} studios={studios} initialCustomer={chatQ.data ?? null} />
      </div>
    </AdminSubpage>
  );
}
