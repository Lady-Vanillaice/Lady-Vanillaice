/** Allgemeiner Link, der auf der Homepage direkt den Chat öffnet (z. B. als Antwort auf E-Mails). */
export const CHAT_INVITE_CODE = "start";
export const CHAT_INVITE_LINK = `https://www.lady-vanillaice.com/?chat=${CHAT_INVITE_CODE}`;

export const CHAT_INVITE_TEXT = {
  de: [
    "Hallo,",
    "danke für deine Nachricht. Damit nichts untergeht, klären wir alles Weitere bitte in meinem privaten Chat:",
    CHAT_INVITE_LINK,
    "Du musst dir dabei keine Sorgen machen: Der Chat ist privat und diskret, nur ich lese mit. Deinen echten Namen brauchst du nicht zu nennen, ein Pseudonym reicht.",
    "Schreib mir dort ganz offen, worum es geht. Deine E-Mail-Adresse ist freiwillig. Wenn du sie einträgst, bekommst du eine Nachricht, sobald ich dir antworte.",
    "Lady Vanilla Ice",
  ].join("\n\n"),
  en: [
    "Hello,",
    "thank you for your message. To make sure nothing gets lost, let's discuss everything else in my private chat:",
    CHAT_INVITE_LINK,
    "There's no need to worry: the chat is private and discreet, and only I read it. You don't have to give your real name, a pseudonym is enough.",
    "Feel free to tell me openly what it's about. Your e-mail address is optional. If you enter it, you'll get a message as soon as I reply.",
    "Lady Vanilla Ice",
  ].join("\n\n"),
};
