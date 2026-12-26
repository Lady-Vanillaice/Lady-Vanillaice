import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { ProgramRequestsOverview } from "@/components/admin/program-requests-overview";

export const Route = createFileRoute("/_authenticated/admin/keyholding")({
  head: () => ({ meta: [{ title: "Keyholding — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Keyholding" backTo="/admin" backLabel="Übersicht">
      <ProgramRequestsOverview kind="keyholding" />
    </AdminSubpage>
  );
}
