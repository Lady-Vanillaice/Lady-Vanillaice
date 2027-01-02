import { createFileRoute } from "@tanstack/react-router";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { BusinessStatisticsDashboard } from "@/components/admin/business-statistics-dashboard";
import { RegularsCard } from "@/components/admin/regulars-card";
import { HomepageVisitorStatsCard } from "@/components/admin/homepage-visitor-stats";

export const Route = createFileRoute("/_authenticated/admin/statistik")({
  head: () => ({ meta: [{ title: "Statistik — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Page,
});

function Page() {
  return (
    <AdminSubpage title="Statistik" backTo="/admin" backLabel="Übersicht">
      <HomepageVisitorStatsCard />
      <BusinessStatisticsDashboard />
      <RegularsCard />
    </AdminSubpage>
  );
}
