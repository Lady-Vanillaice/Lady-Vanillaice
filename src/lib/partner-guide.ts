/** Anleitung für Jolie: Sie gibt den Text ihrem Claude, der ihre Seite betreut. */
export function partnerGuide(apiKey: string) {
  return `Hallo Jolie, damit unsere Duo-Termine automatisch in beiden Kalendern stehen, gib diesen ganzen Text bitte deinem Claude (oder wer deine Seite betreut). Der Schlüssel unten ist wie ein Passwort, bitte nicht weitergeben.

---

Aufgabe: Verbinde den Admin von jolie-berrie.de mit dem Admin von Lady Vanillaice, damit Duo-Termine samt Kundendaten in beide Richtungen übernommen werden.

Adresse: https://www.lady-vanillaice.com/api/public/partner-termine
Schlüssel: ${apiKey}
Bei jeder Anfrage mitschicken: Authorization: Bearer <Schlüssel>

SICHERHEIT (wichtig)
- Schlüssel und Kundendaten nur auf dem Server (PHP) verwenden, nie im JavaScript der Webseite.
- Kundendaten niemals in daten/inhalt.json oder eine andere öffentlich abrufbare Datei schreiben. Dort dürfen nur Uhrzeiten stehen. Schlüssel und Daten in einem von außen gesperrten Ordner speichern.
- Kundendaten nicht in Logs schreiben.

1) JOLIE → LADY VANILLAICE
Wenn Jolie im Admin auf „Bestätigen“ tippt und der Tag eine Duo-Session mit Lady Vanilla Ice ist, per POST als JSON senden (Content-Type: application/json):
{
  "id": "eigene feste ID der Anfrage (Buchstaben, Zahlen, - und _, höchstens 64 Zeichen)",
  "status": "bestaetigt",
  "datum": "2027-01-28",
  "uhrzeit": "19:00",
  "dauer_minuten": 120,
  "ort": "...",
  "name": "...",
  "email": "...",
  "whatsapp": "...",
  "vorlieben": "...",
  "tabus": "...",
  "safeword": "...",
  "nachricht": "Möchte erleben, Erfahrung, Wichtig zu wissen",
  "preis": 600
}
- Pflicht sind id, status, datum, uhrzeit und dauer_minuten. Alles andere weglassen oder null, wenn es fehlt.
- Bei Absage oder Verschiebung dieselbe id noch einmal senden, bei Absage mit "status": "abgesagt".
- Antwort: {"ok": true, "ergebnis": "..."}. Mögliche Werte: eingetragen, aktualisiert, konflikt (dort steht bei Lady Vanillaice schon etwas anderes), verschiebung_gemeldet, absage_gemeldet, bereits_abgesagt, vergangen. Bei „konflikt“ Jolie im Admin einen Hinweis zeigen.
- Klappt das Senden nicht, später noch einmal versuchen. Doppelt senden mit derselben id ist kein Problem.
- Falls das Anfrageformular noch kein Feld für Safeword und E-Mail hat, beide als freiwillige Felder ergänzen.

2) LADY VANILLAICE → JOLIE
Alle 10 Minuten per Cronjob (Hostinger) dieselbe Adresse per GET abrufen. Antwort:
{"ok": true, "termine": [{"id", "jolie_id", "datum", "uhrzeit", "dauer_minuten", "ort", "name", "email", "whatsapp", "vorlieben", "tabus", "safeword"}]}
- Termine mit jolie_id überspringen, die stammen von Jolie selbst.
- Alle anderen als bestätigten Duo-Termin in Jolies Terminen eintragen und die id merken, damit nichts doppelt entsteht. Gibt es zur selben Zeit schon denselben Termin, keinen zweiten anlegen.
- Nie überschreiben: Was bei Jolie schon eingetragen ist, bleibt genau so stehen. Nur leere Felder ergänzen. Ist die Zeit bei Jolie mit etwas anderem belegt, nichts ändern und Jolie einen Hinweis zeigen.
- Diese Termine nicht wieder per POST zurückschicken.
- Ändert sich Tag oder Uhrzeit, Jolie einen Hinweis zeigen. Fehlt er plötzlich, nicht löschen, sondern Jolie einen Hinweis zeigen. Bei einem Fehler oder ok = false nichts ändern.
- Im öffentlichen Kalender die Zeit nur als belegt anzeigen.

3) TESTEN
- Zuerst nur den GET-Abruf testen und Jolie zeigen, was ankommt.
- Das Senden erst mit einem echten Termin testen, denn jeder gesendete Termin landet sofort im Kalender von Lady Vanillaice.
`;
}
