import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireAdmin(context: any) {
  const role = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) throw new Error("Forbidden");
}

export const listAdminBackups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { listBackups } = await import("./backup.server");
    return listBackups();
  });

export const createAdminBackupNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { createBackup } = await import("./backup.server");
    return createBackup(undefined, true);
  });

export const getAdminBackupLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ name: z.string().regex(/^\d{4}-\d{2}-\d{2}\.json$/) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { backupDownloadUrl } = await import("./backup.server");
    return { url: await backupDownloadUrl(data.name) };
  });
