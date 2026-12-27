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
  "art": "duo",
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
  "gesundheit": "...",
  "wuensche": "spezielle Wünsche, z. B. Outfit",
  "nachricht": "Möchte erleben, Erfahrung, Wichtig zu wissen"
}
- Pflicht sind id, status, datum, uhrzeit und dauer_minuten. Alles andere weglassen oder null, wenn es fehlt.
- Der Name muss immer dabei sein (Vor- und Nachname, wenn bekannt), auch bei Terminen, die Jolie von Hand einträgt. Nie einen Platzhalter wie „Kunde“ schicken.
- Vor jedem Senden in Jolies Kundenkartei (CRM) und in früheren Terminen nachsehen: über E-Mail, WhatsApp-Nummer oder den vollen Namen. Alles ergänzen, was in der Anfrage fehlt: Name, Kontakt, Vorlieben, Tabus, Safeword, Gesundheit und Wünsche. Nur den Vornamen nicht zum Zuordnen benutzen, damit nie Daten eines anderen Kunden mitgehen.
- Kennt Jolies Kartei den Namen auch nicht, Jolie im Admin einen Hinweis zeigen, dass der Name fehlt, und nach dem Eintragen dieselbe id noch einmal senden. Dasselbe gilt, wenn die Antwort "name_fehlt": true enthält.
- Alle schon bestätigten kommenden Duo-Termine mit Lady Vanillaice einmal nachträglich senden, damit auch dort Name und Angaben ankommen.
- Betrag und Anzahlung nicht mitschicken, die trägt jede selbst ein. Interne Vermerke auch nicht.
- Hat Jolie an einem gemeinsamen Duo-Tag einen eigenen Single-Termin (nur sie allein), auch den senden, aber mit "art": "single" und nur mit id, status, datum, uhrzeit und dauer_minuten. Keine Kundendaten. Lady Vanillaice sieht dann nur die Uhrzeit und weiß, dass sie sich dort selbst einen Single-Termin eintragen kann. Schon bestätigte kommende Single-Termine an gemeinsamen Tagen einmal nachsenden.
- Bei Absage oder Verschiebung dieselbe id noch einmal senden, bei Absage mit "status": "abgesagt".
- Antwort: {"ok": true, "ergebnis": "..."}. Mögliche Werte: eingetragen, aktualisiert, konflikt (dort steht bei Lady Vanillaice schon etwas anderes), verschiebung_gemeldet, absage_gemeldet, bereits_abgesagt, vergangen, unbekannt, single_gemerkt. Bei „konflikt“ Jolie im Admin einen Hinweis zeigen.
- Klappt das Senden nicht, später noch einmal versuchen. Doppelt senden mit derselben id ist kein Problem.
- Im Anfrageformular ein eigenes Häkchen einbauen, das nur bei Duo-Sessions mit Lady Vanilla Ice erscheint, nicht vorab angekreuzt und Pflicht ist: „Ich bin damit einverstanden, dass meine Angaben zu dieser Duo-Session (Name, Kontakt, Vorlieben, Tabus, Safeword und Hinweise zur Gesundheit) auch an Lady Vanilla Ice gehen, damit wir uns beide vorbereiten können. Das kann ich jederzeit widerrufen.“ Die Datenschutzerklärung entsprechend ergänzen.
- Falls das Anfrageformular noch kein Feld für Safeword und E-Mail hat, beide als freiwillige Felder ergänzen.

2) LADY VANILLAICE → JOLIE
Alle 10 Minuten per Cronjob (Hostinger) dieselbe Adresse per GET abrufen. Antwort:
{"ok": true, "termine": [{"id", "jolie_id", "datum", "uhrzeit", "dauer_minuten", "ort", "name", "email", "whatsapp", "vorlieben", "tabus", "safeword", "gesundheit", "wuensche", "nachricht"}], "single_zeiten": [{"datum", "uhrzeit", "dauer_minuten"}]}
- single_zeiten sind eigene Single-Termine von Lady Vanillaice an gemeinsamen Duo-Tagen. In Jolies Admin-Kalender am passenden Tag anzeigen, zum Beispiel „Lady Vanillaice: Single-Termin 13:00–14:00 Uhr, du kannst dir hier selbst einen Single-Termin eintragen“. Die Zeit bei Jolie nicht als belegt sperren, keinen Termin daraus machen, nicht öffentlich zeigen. Bei jedem Abruf die Liste durch die neue ersetzen.
- Termine mit jolie_id gehören zu dem Termin mit dieser id bei Jolie. Keinen neuen anlegen, nur fehlende Angaben ergänzen.
- Alle anderen als Duo-Termin „Noch zu bestätigen“ in Jolies Terminen eintragen (siehe Punkt 4) und die id merken, damit nichts doppelt entsteht. Gibt es zur selben Zeit schon denselben Termin, keinen zweiten anlegen.
- Nie überschreiben: Was bei Jolie schon eingetragen ist, bleibt genau so stehen. Leere Felder ergänzen. Steht bei Vorlieben, Tabus oder Gesundheit schon ein anderer Text, den neuen darunter anfügen, falls er noch nicht enthalten ist. Ist die Zeit bei Jolie mit etwas anderem belegt, nichts ändern und Jolie einen Hinweis zeigen.
- Alle Angaben bei Jolie sichtbar anzeigen, das Safeword und die Tabus gut erkennbar. Betrag und Anzahlung leer lassen, die trägt Jolie beim Bestätigen selbst ein.
- Kommen später Angaben dazu, zum Beispiel ein Safeword, beim nächsten Abruf genauso ergänzen.
- Bei jedem dieser Termine auch in Jolies Kundenkartei und früheren Terminen nachsehen (E-Mail, WhatsApp-Nummer oder voller Name). Ist name leer, den Namen aus dem Termin nehmen, der bei Jolie zur selben Zeit steht.
- Weiß Jolies Seite etwas, das in der Antwort fehlt (zum Beispiel Name, Safeword oder Tabus), nur diese fehlenden Angaben per POST senden: "id" ist die jolie_id, oder ohne jolie_id "lv-" und direkt dahinter die id aus der Antwort. status, datum, uhrzeit und dauer_minuten unverändert übernehmen.
- Fehlt nichts, diese Termine nicht per POST zurückschicken. Dieselben Angaben nicht mehrmals senden.
- Ändert sich Tag oder Uhrzeit, Jolie einen Hinweis zeigen. Fehlt er plötzlich, nicht löschen, sondern Jolie einen Hinweis zeigen. Bei einem Fehler oder ok = false nichts ändern.
- Im öffentlichen Kalender die Zeit nur als belegt anzeigen.

3) KUNDENKARTEI (CRM) IN JOLIES ADMIN, SO WIE BEI LADY VANILLAICE
Zuerst prüfen, was es in Jolies Admin schon gibt. Nur Fehlendes ergänzen, nichts Vorhandenes löschen oder überschreiben.
- Ein Eintrag pro Kunde: Name, frühere Pseudonyme, E-Mail, WhatsApp, Vorlieben, Tabus, Safeword, Gesundheit, spezielle Wünsche, eigene interne Notiz und frühere Sessions. Die interne Notiz und Beträge gehen nie an Lady Vanillaice.
- Angaben aus jedem Termin und jeder Anfrage automatisch beim Kunden merken, damit sie beim nächsten Termin schon da sind.
- Denselben Kunden über E-Mail, WhatsApp-Nummer oder vollen Namen wiedererkennen, damit keiner doppelt angelegt wird.
- Bei jedem Termin die gespeicherten Kundenangaben direkt anzeigen, Tabus und Safeword gut sichtbar. Dazu eine Kundenliste mit Suche.
- Für beide Seiten gilt: Egal in welcher der beiden Karteien etwas steht, am Ende sollen beide alle Angaben zum gemeinsamen Termin haben.
- Die Kartei ist nur im angemeldeten Admin sichtbar und liegt in einem von außen gesperrten Ordner.

4) NACHRICHT, EIGENER BETRAG UND BESTÄTIGUNG
Das gilt für jeden Termin, der von Lady Vanillaice bei Jolie ankommt. Lady Vanillaice macht es bei Terminen von Jolie genauso.
- Sofort nach dem Abruf eine Nachricht an Jolie schicken, über den Weg, den ihr Admin schon nutzt (Push aufs Handy, sonst E-Mail). In der Nachricht nur Name, Tag und Uhrzeit nennen, keine Vorlieben oder Gesundheitsangaben.
- Den Termin als „Noch zu bestätigen“ eintragen. Die Zeit ist ab sofort belegt, damit niemand doppelt bucht.
- Jolie öffnet den Termin, trägt ihren eigenen Betrag und die Anzahlung ein (auch „keine“ ist möglich) und tippt auf „Termin bestätigen“. Erst dann gilt er als fest eingetragen. Ohne Betrag lässt er sich nicht bestätigen.
- Solange er offen ist, oben auf der Startseite des Admins anzeigen und im Terminplan deutlich markieren.
- Beträge und die Bestätigung bleiben bei Jolie und werden nicht an Lady Vanillaice geschickt. Bei erneutem Abruf weder Betrag noch Bestätigung zurücksetzen und keine zweite Nachricht schicken.
- Termine, die Jolie selbst schon mit Betrag bestätigt hat, müssen nicht noch einmal bestätigt werden.
- Der Kunde bekommt durch diese Bestätigung keine automatische Nachricht.

5) DAMIT ES DAUERHAFT FUNKTIONIERT
- Diese Regeln in den Projekt-Notizen festhalten und einen automatischen Test anlegen, der bei jeder Änderung am Programm mitläuft.
- Unbekannte neue Felder in der Antwort ignorieren, fehlende Felder als leer behandeln.
- Schlägt der Abruf mehrmals hintereinander fehl, Jolie im Admin einen Hinweis zeigen.

6) TESTEN
- Zuerst nur den GET-Abruf testen und Jolie zeigen, was ankommt.
- Das Senden erst mit einem echten Termin testen, denn jeder gesendete Termin landet sofort im Kalender von Lady Vanillaice.
`;
}
