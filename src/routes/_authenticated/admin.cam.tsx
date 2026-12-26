import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { CamInterestAdmin } from "@/components/admin/cam-interest-admin";

export const Route = createFileRoute("/_authenticated/admin/cam")({
  head: () => ({ meta: [{ title: "Cam-Anfragen — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Cam-Anfragen" backTo="/admin" backLabel="Übersicht">
      <CamInterestAdmin />
    </AdminSubpage>
  );
}
