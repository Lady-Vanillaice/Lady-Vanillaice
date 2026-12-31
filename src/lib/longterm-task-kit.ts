/**
 * Baukasten für Langzeit-Aufgaben: springt ein, sobald ein Kunde alle festen
 * Aufgaben aus longterm-task-pool.ts hatte. So geht der Vorrat nie aus.
 *
 * Jede Aufgabe = Auftrag + Bedingung + Beweis. Damit alles zusammenpasst:
 *  - Aufträge dauern höchstens 20 Minuten, sind diskret und ohne Sprechen
 *  - Bedingungen und Beweise passen zu jedem Auftrag
 * Neue Teile einfach unten anhängen – die id darf sich nie ändern.
 * Der Code ist öffentlich: keine Namen oder persönlichen Angaben.
 */
import type { Like, TabuTag, Utensil } from "./longterm-task-pool";

export type KitOrder = {
  id: string;
  text: string;
  needs?: Utensil[];
  likes?: Like[];
  requiresLike?: Like;
  tags?: TabuTag[];
  after?: string;
};
export type KitPart = { id: string; text: string };

export const KIT_ORDERS: KitOrder[] = [
  // ---------- für alle ----------
  { id: "knien", likes: ["regeln"], text: "Heute Abend kniest du 15 Minuten vor einer leeren Wand. Rücken gerade, Hände auf den Oberschenkeln, Blick geradeaus." },
  { id: "ecke", likes: ["regeln"], text: "Heute Abend stehst du 15 Minuten in der Ecke. Gesicht zur Wand, Hände hinter dem Rücken, Füße geschlossen." },
  { id: "buch", likes: ["regeln"], text: "Heute Abend übst du Haltung: 10 Minuten aufrecht stehen, mit einem Buch auf dem Kopf. Fällt es runter, beginnt die Zeit neu." },
  { id: "haende-kopf", likes: ["regeln"], text: "Heute Abend stehst du 5 Minuten mit den Händen hinter dem Kopf, Ellbogen weit außen. Kurze Pause, dann noch einmal 5 Minuten." },
  { id: "saetze-gehorsam", likes: ["regeln"], text: "Heute Abend schreibst du 30-mal mit der Hand: „Meine Zeit gehört meiner Lady.“ Gleich groß, gleich sauber, Zeile für Zeile." },
  { id: "saetze-geduld", likes: ["regeln", "ungewissheit"], text: "Heute Abend schreibst du 30-mal mit der Hand: „Ich warte, bis meine Lady entscheidet.“ Bei jedem Schreibfehler streichst du die Zeile und schreibst sie zweimal neu." },
  { id: "saetze-links", likes: ["regeln"], text: "Heute Abend schreibst du 15-mal „Ich lerne für meine Lady“ – mit der Hand, mit der du sonst nie schreibst. Jeder Satz muss lesbar sein." },
  { id: "boden", likes: ["regeln"], text: "Heute Abend wischst du den Boden in einem Raum deiner Wohnung. Auf den Knien, mit einem Lappen, von einer Ecke bis zur anderen." },
  { id: "bad", likes: ["regeln"], text: "Heute Abend putzt du dein Bad so, als käme ich gleich zur Kontrolle: Waschbecken, Armaturen, Spiegel. Kein Fleck, kein Kalk." },
  { id: "schublade", likes: ["regeln"], text: "Heute Abend räumst du die unordentlichste Schublade deiner Wohnung aus, wischst sie aus und sortierst alles neu ein. Unordnung dulde ich nicht." },
  { id: "schrank", likes: ["regeln"], text: "Heute Abend faltest du alle deine T-Shirts neu. Gleiche Breite, Kante auf Kante, ein exakter Stapel." },
  { id: "hemd", likes: ["regeln"], text: "Heute Abend bügelst du zwei Hemden (oder Shirts) absolut faltenfrei. Eines davon trägst du morgen – für mich." },
  { id: "besteck", likes: ["regeln"], text: "Heute Abend polierst du dein komplettes Besteck von Hand, Stück für Stück, bis du dich darin siehst." },
  { id: "tisch", likes: ["regeln"], text: "Heute Abend deckst du deinen Tisch perfekt für eine Person: für mich. Teller, Besteck, Glas, Serviette. Dann stehst du 10 Minuten still daneben." },
  { id: "bett", likes: ["regeln"], text: "Heute Abend machst du dein Bett wie im besten Hotel, ohne eine einzige Falte. Danach kniest du 5 Minuten daneben, bevor du es benutzen darfst." },
  { id: "reis", likes: ["regeln", "ungewissheit"], text: "Heute Abend zählst du genau 300 Reiskörner ab und legst sie in Zehnerreihen auf den Tisch. Verzählst du dich, beginnst du neu." },
  { id: "karten", likes: ["ungewissheit"], text: "Heute Abend mischst du ein Kartenspiel und ziehst eine Karte. Rot heißt: 10 Minuten knien. Schwarz heißt: 15 Minuten in der Ecke stehen. Beim Ass machst du beides." },
  { id: "muenze", likes: ["ungewissheit"], text: "Heute Abend wirfst du fünfmal eine Münze. Für jede Zahl kniest du 3 Minuten, für jeden Kopf schreibst du 5-mal „Danke, Lady“ mit der Hand." },
  { id: "wuerfel", likes: ["ungewissheit"], text: "Heute Abend würfelst du einmal. Die Zahl mal 3 Minuten kniest du mit geschlossenen Augen und wartest einfach nur." },
  { id: "auswendig", likes: ["regeln"], text: "Heute Abend schreibst du ein kurzes Gedicht über Gehorsam, mindestens 8 Zeilen, und lernst es auswendig. Bei der nächsten Session kann ich es abfragen." },
  { id: "kniebeugen", likes: ["regeln"], text: "Heute Abend trainierst du für mich: dreimal 10 langsame Kniebeugen. Zwischen den Runden kniest du jeweils 2 Minuten." },
  { id: "stuhl", likes: ["regeln", "ungewissheit"], text: "Heute Abend sitzt du 20 Minuten auf einem harten Stuhl. Beide Füße am Boden, Hände auf den Knien, Augen zu. Du tust nichts außer warten." },
  { id: "liste", likes: ["regeln"], text: "Heute Abend schreibst du mit der Hand auf: 10 Dinge, die du diese Woche ohne meine Erlaubnis getan hast. Bei jedem notierst du, was du stattdessen hättest tun sollen." },
  { id: "plan", likes: ["regeln"], text: "Heute Abend schreibst du deinen kompletten Plan für morgen auf, Stunde für Stunde. An drei Stellen lässt du eine Lücke. Diese Zeit widmest du mir." },

  // ---------- passend zu Vorlieben und Utensilien ----------
  { id: "kaefig-knien", needs: ["kaefig"], likes: ["keusch"], text: "Heute Abend kniest du 20 Minuten im Käfig. Hände hinter dem Rücken. Du fasst dich kein einziges Mal an." },
  { id: "kaefig-putzen", needs: ["kaefig"], likes: ["keusch", "regeln"], text: "Heute Abend putzt du 20 Minuten deine Küche – im Käfig. Bei jedem Druck erinnerst du dich, wem du gehörst." },
  { id: "kaefig-saetze", needs: ["kaefig"], likes: ["keusch", "regeln"], text: "Heute Abend legst du den Käfig an und schreibst 25-mal mit der Hand: „Meine Lust gehört meiner Lady.“" },
  { id: "kaefig-still", needs: ["kaefig"], likes: ["keusch", "ungewissheit"], text: "Heute Abend liegst du 20 Minuten im Käfig auf dem Rücken, Hände unter dem Po, und denkst nur an deine letzte Begegnung mit mir." },
  { id: "strom-still", needs: ["strom"], likes: ["strom", "regeln"], text: "Heute Abend kniest du 10 Minuten mit Reizstrom auf niedriger Stufe (nur unterhalb der Hüfte). Du bewegst dich nicht, egal was kommt." },
  { id: "strom-schreiben", needs: ["strom"], likes: ["strom", "regeln"], text: "Heute Abend legst du den Reizstrom an (nur unterhalb der Hüfte, niedrige Stufe) und schreibst dabei 15-mal: „Ich bleibe ruhig für meine Lady.“ Die Schrift muss sauber bleiben." },
  { id: "strom-warten", needs: ["strom"], likes: ["strom", "ungewissheit"], text: "Heute Abend läuft dein Reizstrom 15 Minuten im Zufallsprogramm (nur unterhalb der Hüfte, niedrige Stufe). Augen zu, Hände flach neben dir." },
  { id: "fessel-knien", needs: ["fesseln"], likes: ["fesselung"], text: "Heute Abend kniest du 15 Minuten mit gefesselten Fußgelenken, Hände frei auf den Oberschenkeln. Schere in Reichweite." },
  { id: "fessel-haende", needs: ["fesseln"], likes: ["fesselung", "ungewissheit"], text: "Heute Abend fesselst du dir die Hände locker vorne zusammen und sitzt 20 Minuten mit geschlossenen Augen da. Du musst dich jederzeit allein befreien können, Schere griffbereit." },
  { id: "fessel-ordnung", needs: ["fesseln"], likes: ["fesselung", "regeln"], text: "Heute Abend legst du alle deine Fesseln ordentlich nebeneinander, prüfst jede und reinigst sie. Danach trägst du die, die ich deiner Meinung nach wählen würde, 10 Minuten an den Fußgelenken. Schere griffbereit." },
  { id: "nylon-knien", requiresLike: "nylon", after: "nylon-kaufen", text: "Heute Abend ziehst du deine Nylons an und kniest 15 Minuten. Du spürst nur den Stoff und denkst an meine Beine." },
  { id: "nylon-waschen", requiresLike: "nylon", after: "nylon-kaufen", text: "Heute Abend wäschst du deine Nylons vorsichtig von Hand, drückst sie aus und hängst sie glatt auf. So behandelt man, was einer Lady gefällt." },
  { id: "latex-hand", requiresLike: "latex", text: "Heute Abend ziehst du Latex- oder Gummihandschuhe an und kniest 15 Minuten, Handflächen nach oben. Du riechst und spürst nur das Material." },
  { id: "leder-guertel", requiresLike: "latex", text: "Heute Abend pflegst du deinen Ledergürtel, bis er glänzt. Danach legst du ihn vor dich hin und kniest 10 Minuten davor." },
  { id: "schuhe-knien", requiresLike: "stiefel", text: "Heute Abend putzt du ein Paar Schuhe auf den Knien, 15 Minuten lang, und stellst dir vor, es wären meine Stiefel." },
  { id: "schuhe-text", requiresLike: "stiefel", text: "Heute Abend kniest du dich hin und beschreibst mit der Hand auf einer ganzen Seite, wie du meine Stiefel begrüßen würdest." },
];

export const KIT_RULES: KitPart[] = [
  { id: "puenktlich", text: "Du beginnst Punkt 21 Uhr. Eine Minute zu spät kommt ins Strafbuch." },
  { id: "fragen", text: "Bevor du anfängst, schreibst du mir: „Ich beginne jetzt, Lady.“" },
  { id: "dusche", text: "Vorher duschst du. Für mich erledigst du nichts ungepflegt." },
  { id: "still", text: "Kein Wort, kein Seufzen, bis du fertig bist." },
  { id: "aus", text: "Fernseher und Musik bleiben dabei aus. Es gibt nur dich und meine Aufgabe." },
  { id: "neu", text: "Schummelst du oder hörst du aus Faulheit auf, fängst du von vorne an." },
  { id: "kein-suess", text: "Bis es erledigt ist, gibt es heute nichts Süßes und keinen Alkohol." },
  { id: "verneigen", text: "Vorher verneigst du dich einmal tief. Ich sehe es nicht, aber du weißt, für wen du es tust." },
  { id: "drei-wecker", text: "Stell dir heute über den Tag drei Wecker. Bei jedem denkst du kurz daran, was dich am Abend erwartet." },
  { id: "hemd", text: "Du trägst dabei dein bestes Hemd, sauber und bis oben zugeknöpft." },
  { id: "vorfreude", text: "Du darfst es nicht aufschieben: Morgen zählt es nicht mehr, dann wird es eine Strafe." },
  { id: "knien-danach", text: "Wenn du fertig bist, bleibst du noch 2 Minuten auf den Knien, bevor du aufstehst." },
];

export const KIT_PROOFS: KitPart[] = [
  { id: "fuenf-saetze", text: "Danach schreibst du mir genau 5 Sätze, wie es dir dabei ging. Nicht 4, nicht 6." },
  { id: "drei-woerter", text: "Danach beschreibst du mir dein Gefühl in genau 3 Wörtern." },
  { id: "sprach", text: "Danach bekomme ich eine Sprachnachricht, höchstens 30 Sekunden: Was war am schwersten?" },
  { id: "zahl", text: "Danach schreibst du mir eine Zahl von 1 bis 10, wie schwer es war, und begründest sie." },
  { id: "zettel", text: "Danach schreibst du auf einen Zettel „Erledigt für meine Lady“ mit Datum und Uhrzeit. Foto an mich, ohne Gesicht." },
  { id: "morgen", text: "Morgen früh ist deine erste Nachricht an mich: „Aufgabe erledigt, Lady“ – und ein Satz, woran du beim Einschlafen gedacht hast." },
  { id: "zeiten", text: "Danach schickst du mir Anfangszeit, Endzeit und die Worte: „Danke für die Aufgabe, Lady.“" },
  { id: "frage", text: "Danach darfst du mir eine Frage stellen, die du dich bisher nicht getraut hast. Ob ich antworte, entscheide ich." },
  { id: "besser", text: "Danach schreibst du mir, was du beim nächsten Mal besser machst. „Nichts“ ist keine Antwort." },
  { id: "fehler", text: "Danach gestehst du mir einen Fehler, den du dabei gemacht hast. „Keinen“ glaube ich dir nicht." },
  { id: "kompliment", text: "Danach schickst du mir ein Kompliment, das ich von dir noch nie gehört habe." },
  { id: "strafe", text: "Danach schlägst du mir selbst eine Strafe vor, falls ich nicht zufrieden bin. Ist sie zu milde, verdopple ich sie." },
];

/** Zerlegt „kit:auftrag:bedingung:beweis“ – null bei festen Aufgaben. */
export function kitParts(id: string): [string, string, string] | null {
  const p = id.split(":");
  return p.length === 4 && p[0] === "kit" ? [p[1], p[2], p[3]] : null;
}
