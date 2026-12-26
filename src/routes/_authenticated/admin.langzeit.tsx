import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { LongtermOverview } from "@/components/admin/longterm-overview";
import { ProgramRequestsOverview } from "@/components/admin/program-requests-overview";

export const Route = createFileRoute("/_authenticated/admin/langzeit")({
  head: () => ({ meta: [{ title: "Langzeiterziehung — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Langzeiterziehung">
      <ProgramRequestsOverview kind="langzeit" />
      <h2 className="mb-4 mt-12 font-display text-2xl text-vanilla">Laufende Erziehungen</h2>
      <LongtermOverview />
    </AdminSubpage>
  );
}
