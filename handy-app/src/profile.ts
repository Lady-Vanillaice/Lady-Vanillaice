/**
 * Alles, was die Admin-App von einer späteren Kunden-App unterscheidet.
 * Für die Kunden-App kommt hier ein zweites Profil dazu; der Rest bleibt gleich.
 */
export type AppProfile = {
  title: string;
  startUrl: string;
  /** Diese Adressen öffnen in der App, alles andere in Safari, WhatsApp usw. */
  hosts: string[];
  /** Sperre mit Face ID bzw. iPhone-Code */
  lock: boolean;
  /** So lange darf die App im Hintergrund sein, bevor sie sich wieder sperrt. */
  lockAfterMs: number;
};

export const adminProfile: AppProfile = {
  title: "LVI Admin",
  startUrl: "https://lady-vanillaice.com/admin",
  hosts: ["lady-vanillaice.com", "www.lady-vanillaice.com"],
  lock: true,
  lockAfterMs: 60_000,
};

export const profile = adminProfile;
