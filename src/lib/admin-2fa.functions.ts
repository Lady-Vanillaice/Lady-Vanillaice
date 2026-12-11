import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Ist dieses Gerät schon mit Code bestätigt? */
export const getAdmin2faStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { currentUser, hasValid2fa } = await import("./admin-2fa.server");
  const user = await currentUser();
  return { verified: await hasValid2fa(user.id) };
});

/** Code per E-Mail schicken (höchstens 5 Mal pro Stunde). */
export const sendAdmin2faCode = createServerFn({ method: "POST" }).handler(async () => {
  const { currentUser, createAndSendCode } = await import("./admin-2fa.server");
  const user = await currentUser();
  const { enforceRateLimit } = await import("./rate-limit.server");
  await enforceRateLimit("2fa-send", 5, 60);
  return createAndSendCode(user);
});

/** Code prüfen. */
export const verifyAdmin2faCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ code: z.string().trim().regex(/^\d{6}$/, "Bitte die 6 Ziffern eingeben.") }).parse(input))
  .handler(async ({ data }) => {
    const { currentUser, verifyCode } = await import("./admin-2fa.server");
    const user = await currentUser();
    const { enforceRateLimit } = await import("./rate-limit.server");
    await enforceRateLimit("2fa-verify", 20, 60);
    return verifyCode(user.id, data.code);
  });

/** Beim Abmelden: Bestätigung auf diesem Gerät löschen. */
export const forgetAdmin2faDevice = createServerFn({ method: "POST" }).handler(async () => {
  const { clearDeviceCookie } = await import("./admin-2fa.server");
  clearDeviceCookie();
  return { ok: true };
});
