import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { LongtermOverview } from "@/components/admin/longterm-overview";

export const Route = createFileRoute("/_authenticated/admin/langzeit")({
  head: () => ({ meta: [{ title: "Langzeiterziehung — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Langzeiterziehung">
      <LongtermOverview />
    </AdminSubpage>
  );
}
