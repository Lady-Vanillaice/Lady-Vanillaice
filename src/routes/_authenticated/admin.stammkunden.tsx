import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { RegularsCard } from "@/components/admin/regulars-card";

export const Route = createFileRoute("/_authenticated/admin/stammkunden")({
  head: () => ({ meta: [{ title: "Stammkunden — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Stammkunden" backTo="/admin" backLabel="Übersicht">
      <RegularsCard />
    </AdminSubpage>
  );
}
