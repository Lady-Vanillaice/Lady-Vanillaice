import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { PreparationOverview } from "@/components/admin/preparation-overview";

export const Route = createFileRoute("/_authenticated/admin/vorbereitung")({
  head: () => ({ meta: [{ title: "Vorbereitung — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Vorbereitung">
      <PreparationOverview />
    </AdminSubpage>
  );
}
