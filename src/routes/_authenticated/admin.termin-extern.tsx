import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { ManualBookingForm } from "@/components/admin/admin-shared";
import { useCreateManualBooking, useEntryFormData } from "@/components/admin/use-booking-entry";

export const Route = createFileRoute("/_authenticated/admin/termin-extern")({
  head: () => ({ meta: [{ title: "Externer Termin — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  const { customers, studios } = useEntryFormData();
  const mut = useCreateManualBooking();
  return (
    <AdminSubpage title="Externen Termin eintragen">
      <div className="border border-champagne/25 bg-card p-5">
        <ManualBookingForm onCreate={(values) => mut.mutateAsync(values)} pending={mut.isPending} customers={customers} studios={studios} />
      </div>
    </AdminSubpage>
  );
}
