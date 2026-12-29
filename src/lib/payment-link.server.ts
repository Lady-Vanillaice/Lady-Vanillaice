/**
 * PayPal-Zahlungslink für Kunden: https://www.lady-vanillaice.com/zahlen/<Code>
 * Im Code stecken Buchung und Betrag, unterschrieben mit dem Server-Schlüssel. Es wird nichts gespeichert.
 */
import { PAY_LINK_PATH } from "./payment-link";

const SITE = "https://www.lady-vanillaice.com";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNATURE_BYTES = 10;

async function sign(body: Buffer): Promise<Buffer> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Der Schlüssel für Zahlungslinks fehlt.");
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update("zahlen:").update(body).digest().subarray(0, SIGNATURE_BYTES);
}

/** amount null = der Kunde trägt den Betrag bei PayPal selbst ein. */
export async function createPaymentLink(bookingId: string, amount: number | null): Promise<string> {
  if (!UUID_RE.test(bookingId)) throw new Error("Ungültige Buchung.");
  const body = Buffer.alloc(20);
  body.write(bookingId.replace(/-/g, ""), 0, "hex");
  body.writeUInt32BE(amount && amount > 0 ? Math.round(amount * 100) : 0, 16);
  // Das „x“ am Ende: WhatsApp & Co. schneiden bei Links ein „-“ am Schluss gern ab.
  return `${SITE}${PAY_LINK_PATH}${Buffer.concat([body, await sign(body)]).toString("base64url")}x`;
}

/** Für Mails: Fehlt der Link aus irgendeinem Grund, steht dort wie früher die PayPal-Adresse. */
export async function paymentLinkFor(bookingId: string, amount: number | null): Promise<string | undefined> {
  try {
    return await createPaymentLink(bookingId, amount);
  } catch (error) {
    console.error("Zahlungslink konnte nicht erstellt werden", error);
    return undefined;
  }
}

export async function readPaymentCode(code: string): Promise<{ bookingId: string; amount: number | null } | null> {
  if (!/^[A-Za-z0-9_-]{40}x$/.test(code)) return null;
  const raw = Buffer.from(code.slice(0, -1), "base64url");
  if (raw.length !== 20 + SIGNATURE_BYTES) return null;
  const body = raw.subarray(0, 20);
  const { timingSafeEqual } = await import("node:crypto");
  if (!timingSafeEqual(raw.subarray(20), await sign(body))) return null;
  const hex = body.toString("hex", 0, 16);
  const cents = body.readUInt32BE(16);
  return {
    bookingId: [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-"),
    amount: cents > 0 ? cents / 100 : null,
  };
}
