import { createFileRoute } from "@tanstack/react-router";

// Tägliche Datensicherung (Vercel-Cron). Läuft höchstens einmal pro Tag –
// ein zweiter Aufruf am selben Tag macht nichts.
export const Route = createFileRoute("/api/cron/daily-backup")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env.CRON_SECRET?.trim();
        if (secret) {
          const auth = request.headers.get("authorization") ?? "";
          if (auth !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
        }
        try {
          const { createBackup } = await import("@/lib/backup.server");
          const result = await createBackup();
          return Response.json({ ok: true, name: result.name, skipped: result.skipped });
        } catch (error) {
          console.error("Tägliche Sicherung fehlgeschlagen", error);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
