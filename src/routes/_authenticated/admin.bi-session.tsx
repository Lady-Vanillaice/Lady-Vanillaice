import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { BiSessionForm } from "@/components/admin/bi-session-form";
import { useCreateBiSession, useEntryFormData } from "@/components/admin/use-booking-entry";

export const Route = createFileRoute("/_authenticated/admin/bi-session")({
  head: () => ({ meta: [{ title: "Bi-Session — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  const { customers, studios } = useEntryFormData();
  const mut = useCreateBiSession();
  return (
    <AdminSubpage title="Bi-Session eintragen">
      <div className="border border-champagne/25 bg-card p-5">
        <BiSessionForm onCreate={(values) => mut.mutateAsync(values)} pending={mut.isPending} customers={customers} studios={studios} />
      </div>
    </AdminSubpage>
  );
}
