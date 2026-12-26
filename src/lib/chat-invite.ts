/** Allgemeiner Link, der auf der Homepage direkt den Chat öffnet (z. B. als Antwort auf E-Mails). */
export const CHAT_INVITE_CODE = "start";
export const CHAT_INVITE_LINK = `https://www.lady-vanillaice.com/?chat=${CHAT_INVITE_CODE}`;

export const CHAT_INVITE_TEXT = {
  de: [
    "Hallo,",
    "danke für deine Nachricht. Damit nichts untergeht, klären wir alles Weitere bitte in meinem privaten Chat:",
    CHAT_INVITE_LINK,
    "Schreib mir dort kurz deinen Namen und worum es geht. Wenn du auch deine E-Mail-Adresse einträgst, bekommst du eine Nachricht, sobald ich dir antworte.",
    "Lady Vanilla Ice",
  ].join("\n\n"),
  en: [
    "Hello,",
    "thank you for your message. To make sure nothing gets lost, let's discuss everything else in my private chat:",
    CHAT_INVITE_LINK,
    "Just leave your name there and tell me what it's about. If you also enter your e-mail address, you'll get a message as soon as I reply.",
    "Lady Vanilla Ice",
  ].join("\n\n"),
};
