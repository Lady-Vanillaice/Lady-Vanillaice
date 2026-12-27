import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

/** Beträge werden bewusst nicht angenommen, die trägt jede selbst ein. */
/** Termin, den Jolies Admin nach dem Bestätigen schickt. */
export const partnerAppointmentSchema = z.object({
  id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
  status: z.enum(["bestaetigt", "abgesagt"]),
  /** „single“ = nur Jolie, dann zählt nur die Uhrzeit. Ohne Angabe ist es ein Duo. */
  art: z.enum(["duo", "single"]).nullish().transform((v) => v ?? "duo"),
  datum: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  uhrzeit: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  dauer_minuten: z.number().int().min(15).max(720),
  name: text(120),
  email: text(255),
  whatsapp: text(60),
  vorlieben: text(1500),
  tabus: text(1000),
  safeword: text(40),
  gesundheit: text(500),
  nachricht: text(1000),
  ort: text(200),
  wuensche: text(1000),
});
export type PartnerAppointmentInput = z.infer<typeof partnerAppointmentSchema>;
