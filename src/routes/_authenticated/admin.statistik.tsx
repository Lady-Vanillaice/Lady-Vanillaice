import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Repeat } from "lucide-react";
import { AdminSubpage } from "@/components/admin/AdminSubpage";
import { BusinessStatisticsDashboard } from "@/components/admin/business-statistics-dashboard";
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
      <Link to="/admin/stammkunden" className="flex min-h-12 items-center gap-3 border border-champagne/25 bg-card p-4 text-sm text-vanilla hover:text-champagne">
        <Repeat size={18} className="shrink-0 text-champagne" />
        <span className="flex-1">Stammkunden: wann sie wiederkommen</span>
        <ChevronRight size={15} className="shrink-0 text-vanilla/40" />
      </Link>
    </AdminSubpage>
  );
}
