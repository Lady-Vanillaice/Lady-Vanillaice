import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { paypalCheckoutUrl } from "@/lib/payment-link";

type Lang = "de" | "en";

const TEXTS = {
  invalid: {
    de: ["Dieser Link ist unvollständig", "Bitte tippe den ganzen Link noch einmal an oder schreib mir kurz."],
    en: ["This link is incomplete", "Please tap the full link again or send me a short message."],
  },
  gone: {
    de: ["Hier ist nichts zu bezahlen", "Dieser Termin ist nicht mehr reserviert. Bitte überweise nichts und schreib mir kurz, wenn du einen neuen Termin möchtest."],
    en: ["Nothing to pay here", "This appointment is no longer reserved. Please do not send any money and write to me if you would like a new appointment."],
  },
  paid: {
    de: ["Schon bezahlt", "Dein Geld ist bei mir angekommen. Du musst nichts mehr tun."],
    en: ["Already paid", "I have received your money. There is nothing left to do."],
  },
  thanks: {
    de: ["Danke", "Sobald dein Geld bei mir angekommen ist, melde ich mich bei dir."],
    en: ["Thank you", "I will get back to you as soon as your money has arrived."],
  },
  error: {
    de: ["Das hat gerade nicht geklappt", "Bitte versuch es in ein paar Minuten noch einmal."],
    en: ["That did not work", "Please try again in a few minutes."],
  },
  share: {
    de: ["Mit PayPal zahlen", "Lady Vanilla Ice"],
    en: ["Pay with PayPal", "Lady Vanilla Ice"],
  },
} as const;

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

function page(key: keyof typeof TEXTS, lang: Lang, status = 200) {
  const [title, text] = TEXTS[key][lang];
  return new Response(
    `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${text}">
  <title>${title} — Lady Vanilla Ice</title>
  <style>
    body{margin:0;background:#09090a;color:#f4ead8;font-family:Georgia,serif;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box}
    main{width:min(560px,100%);border:1px solid #8f7448;background:#12100e;padding:42px 28px;text-align:center;box-sizing:border-box}
    h1{color:#d8b676;font-weight:400;font-size:28px;margin:0 0 12px}
    p{font-family:Arial,sans-serif;color:#d8cdbc;line-height:1.7;font-size:16px}
    a{display:inline-block;margin-top:18px;color:#d8b676;text-decoration:none;border:1px solid #8f7448;padding:12px 18px;font-family:Arial,sans-serif;font-size:14px}
  </style>
</head>
<body><main><h1>${title}</h1><p>${text}</p><a href="https://www.lady-vanillaice.com/kontakt${lang === "en" ? "?lang=en" : ""}">${lang === "en" ? "Contact me" : "Schreib mir"}</a></main></body>
</html>`,
    { status, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } },
  );
}

/** WhatsApp & Co. rufen Links für ihre Vorschau auf und bekommen nur Titel und Text. */
const PREVIEW_BOT = /whatsapp|facebookexternalhit|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview|bot\b|crawler|spider|preview/i;

/** Ein Tipp auf den Link: weiter zu PayPal, dort sind Empfänger und Betrag schon eingetragen. */
export const Route = createFileRoute("/zahlen/$code")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const lang: Lang = url.searchParams.get("lang") === "en" ? "en" : "de";
        try {
          const { readPaymentCode } = await import("@/lib/payment-link.server");
          const payment = await readPaymentCode(params.code);
          if (!payment) return page("invalid", lang, 404);
          if (url.searchParams.has("danke")) return page("thanks", lang);
          if (PREVIEW_BOT.test(request.headers.get("user-agent") ?? "")) return page("share", lang);

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const returnUrl = `https://www.lady-vanillaice.com/zahlen/${params.code}?danke=1${lang === "en" ? "&lang=en" : ""}`;
          const toPaypal = (amount: number | null) =>
            new Response(null, { status: 302, headers: { ...HEADERS, Location: paypalCheckoutUrl({ amount, returnUrl }) } });

          // Restbetrag nach einer Absage am selben Tag: gilt nur, solange die Stornierung besteht und etwas offen ist.
          if (payment.kind === "rest") {
            const { appointmentStore, loadAppointmentBooking, readStoredJson } = await import("@/lib/appointment-page.server");
            const { activeCancel, bookingMoney, cancelDue } = await import("@/lib/appointment-cancel.server");
            const cancelledBooking = await loadAppointmentBooking(supabaseAdmin, payment.bookingId);
            if (!cancelledBooking) return page("gone", lang, 404);
            if (bookingMoney(cancelledBooking).restPaid) return page("paid", lang);
            const store = await appointmentStore(supabaseAdmin, false);
            const saved = store ? await readStoredJson<any>(store, `booking/${payment.bookingId}.json`) : null;
            const due = cancelDue(activeCancel(saved, cancelledBooking), cancelledBooking);
            return due > 0 ? toPaypal(payment.amount === null ? null : due) : page("gone", lang);
          }

          const { data: booking, error } = await supabaseAdmin
            .from("bookings").select("status, anzahlung_paid, anzahlung_paid_at").eq("id", payment.bookingId).maybeSingle();
          if (error) throw new Error(error.message);
          if (booking?.anzahlung_paid || booking?.anzahlung_paid_at) return page("paid", lang);
          if (!booking || ["declined", "cancelled"].includes(booking.status)) return page("gone", lang, booking ? 200 : 404);

          return toPaypal(payment.amount);
        } catch (error) {
          console.error("Zahlungslink fehlgeschlagen", error);
          return page("error", lang, 503);
        }
      },
    },
  },
});
