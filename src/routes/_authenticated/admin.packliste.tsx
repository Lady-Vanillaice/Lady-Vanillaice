import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { PackingListOverview } from "@/components/admin/packing-list-overview";

export const Route = createFileRoute("/_authenticated/admin/packliste")({
  head: () => ({ meta: [{ title: "Packliste — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Packliste">
      <PackingListOverview />
    </AdminSubpage>
  );
}
