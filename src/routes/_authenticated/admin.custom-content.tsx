import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { CustomContentForm } from "@/components/admin/custom-content-form";
import { useCreateManualBooking, useEntryFormData } from "@/components/admin/use-booking-entry";

export const Route = createFileRoute("/_authenticated/admin/custom-content")({
  head: () => ({ meta: [{ title: "Custom Content — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  const { studios } = useEntryFormData();
  const mut = useCreateManualBooking();
  return (
    <AdminSubpage title="Custom Content eintragen">
      <div className="border border-champagne/25 bg-card p-5">
        <CustomContentForm onCreate={(values) => mut.mutateAsync(values)} pending={mut.isPending} studios={studios} />
      </div>
    </AdminSubpage>
  );
}
