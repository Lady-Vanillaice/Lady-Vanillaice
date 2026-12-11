import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Download, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { createAdminBackupNow, getAdminBackupLink, listAdminBackups } from "@/lib/backup.functions";

export const Route = createFileRoute("/_authenticated/admin/sicherung")({
  head: () => ({ meta: [{ title: "Datensicherung — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminBackupPage,
});

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;
const dayLabel = (name: string) => new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${name.slice(0, 10)}T12:00:00Z`));

function AdminBackupPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAdminBackups);
  const createFn = useServerFn(createAdminBackupNow);
  const linkFn = useServerFn(getAdminBackupLink);
  const q = useQuery({ queryKey: ["admin-backups"], queryFn: () => listFn() });
  const [err, setErr] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => createFn(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-backups"] }),
  });
  async function download(name: string) {
    setErr(null);
    try { const { url } = await linkFn({ data: { name } }); window.location.href = url; } catch (e) { setErr(e instanceof Error ? e.message : "Download fehlgeschlagen."); }
  }
  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title={<>Daten<em className="font-script gold-text not-italic">sicherung</em></>}
        intro="Jede Nacht wird automatisch eine Sicherung aller Termine, Kunden, Kassenbuch-Einträge, Chats und Einstellungen gemacht. Die letzten 30 Tage bleiben aufbewahrt."
      />
      <section className="py-12">
        <div className="container-luxe max-w-2xl">
          <Link to="/admin" className="btn-outline-gold mb-6 !py-2 !px-4 !text-[0.65rem]"><ArrowLeft size={12} /> Zum Admin-Bereich</Link>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => create.mutate()} disabled={create.isPending} className="btn-gold !py-2 !px-4 !text-[0.65rem] disabled:opacity-40">
              <ShieldCheck size={12} /> {create.isPending ? "Sichert… (kann 1 Minute dauern)" : "Jetzt sichern"}
            </button>
            {create.isSuccess && <span className="text-xs text-champagne">Sicherung erstellt.</span>}
            {create.error && <span className="text-xs text-bordeaux">{(create.error as Error).message}</span>}
          </div>
          <p className="mb-6 text-xs text-vanilla/55 leading-relaxed">
            Tipp: Lade ab und zu eine Sicherung herunter und speichere sie auf deinem Computer oder in Dropbox. Fotos sind darin nicht enthalten, sie bleiben im Speicher.
          </p>
          {err && <p className="mb-4 text-xs text-bordeaux">{err}</p>}
          {q.isLoading && <p className="text-sm text-vanilla/60">Lädt…</p>}
          {q.error && <p className="text-sm text-bordeaux">{(q.error as Error).message}</p>}
          {q.data && q.data.length === 0 && <p className="text-sm text-vanilla/60">Noch keine Sicherung. Die erste kommt heute Nacht – oder klick auf „Jetzt sichern“.</p>}
          <div className="space-y-2">
            {(q.data ?? []).map((b: { name: string; size: number }) => (
              <div key={b.name} className="flex items-center justify-between gap-3 border border-champagne/20 bg-card p-3 text-sm">
                <span className="text-vanilla">{dayLabel(b.name)}</span>
                <span className="text-xs text-vanilla/45">{b.size ? mb(b.size) : ""}</span>
                <button type="button" onClick={() => download(b.name)} className="btn-outline-gold !py-1.5 !px-3 !text-[0.6rem]"><Download size={11} /> Herunterladen</button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
