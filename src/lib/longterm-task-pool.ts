/**
 * Vorrat an Aufgaben für Langzeiterziehungen.
 *
 * Der Admin trägt für jeden Aufgaben-Tag automatisch eine passende Aufgabe ein
 * (siehe longterm-reminder.server.ts → ensureAutoTaskIdeas). Passend heißt:
 *  - `needs`: nur, wenn der Kunde das Utensil zu Hause hat (Kunden → „Utensilien zu Hause“)
 *  - `requiresLike`: nur, wenn es in seinen Vorlieben steht
 *  - `likes`: wird bevorzugt, wenn es in seinen Vorlieben steht
 *  - `tags`: fällt weg, wenn es zu seinen Tabus passt (z. B. Schmerz, Füße)
 * Jede Aufgabe bekommt ein Kunde höchstens einmal („nie dieselbe“).
 * Neue Aufgaben einfach unten anhängen – die id darf sich nie ändern.
 * Hat ein Kunde alle festen Aufgaben gehabt, baut longterm-task-kit.ts immer
 * weitere zusammen. Der Vorrat ist also nie leer.
 */
import { KIT_ORDERS, KIT_PROOFS, KIT_RULES, kitParts } from "./longterm-task-kit";

export type Utensil = "kaefig" | "strom" | "box" | "fesseln";
export type Like =
  | "regeln" | "ungewissheit" | "keusch" | "latex" | "stiefel" | "nylon"
  | "anal" | "fesselung" | "strom" | "schmerz";
export type TabuTag = "schmerz" | "fuesse" | "spuren" | "anal";

export type PoolTask = {
  id: string;
  text: string;
  needs?: Utensil[];
  likes?: Like[];
  requiresLike?: Like;
  tags?: TabuTag[];
  /** Erst, wenn diese Aufgabe schon dran war. */
  after?: string;
  /** Erst, wenn der Kunde schon so viele Aufgaben hatte. */
  minUsed?: number;
};

export const TASK_POOL: PoolTask[] = [
  // ---------- Gehorsam, Regeln, Rituale (für alle) ----------
  {
    id: "regelwerk",
    likes: ["regeln"],
    text: "Schreib mit der Hand 5 Regeln auf, nach denen du ab jetzt für mich lebst. Darunter: „Verstoße ich gegen eine Regel, bestimmt Lady Vanilla Ice die Strafe.“ Unterschreib nur mit deinen Initialen.\nFoto davon bis 22 Uhr an mich. Kein Gesicht, kein voller Name.",
  },
  {
    id: "strafbuch",
    likes: ["regeln"],
    text: "Ab heute führst du ein Strafbuch (ein kleines Heft). Jeder Fehler, jede Verspätung, jede vergessene Antwort kommt da rein – mit Datum.\nErster Eintrag: 3 Dinge, in denen du ein besserer Sklave werden willst.\nFoto von der ersten Seite an mich. Das Heft zeigst du mir ab jetzt jede Woche.",
  },
  {
    id: "wecker-nacht",
    likes: ["regeln", "ungewissheit"],
    text: "Heute Nacht entscheide ich, wann du wach bist.\nStell dir drei Wecker: 22:17, 01:43 und 05:09.\nBei jedem Wecker: aufstehen, hinknien, mir „Ja, Lady“ schreiben. Ich sehe die Uhrzeit. Mehr als 5 Minuten zu spät = Eintrag ins Strafbuch.",
  },
  {
    id: "drei-zahlen",
    likes: ["ungewissheit"],
    text: "Heute geht es um Ungewissheit. Wähle eine Zahl: 1, 2 oder 3.\nDu erfährst erst danach, was sie bedeutet. Antworte nur mit der Zahl – und dann wartest du, bis ich dir sage, was dich erwartet.",
  },
  {
    id: "knie-zeit",
    likes: ["regeln"],
    text: "Heute Abend kniest du 20 Minuten. Rücken gerade, Hände auf den Oberschenkeln, Blick nach unten. Kein Handy, keine Musik.\nDu denkst die ganze Zeit nur an eine Frage: Warum verdienst du es, mir zu dienen?\nDanach schreibst du mir deine Antwort in mindestens 5 Sätzen.",
  },
  {
    id: "brief-an-lady",
    likes: ["regeln"],
    text: "Schreib mir heute einen Brief mit der Hand. Thema: „Was ich meiner Lady gestehen muss.“\nMindestens eine ganze Seite. Ehrlich, nichts beschönigen.\nFoto bis 22 Uhr an mich.",
  },
  {
    id: "antwort-zeit",
    likes: ["regeln"],
    text: "Heute gilt: Jede Nachricht von mir beantwortest du innerhalb von 10 Minuten mit „Ja, Lady“ – egal was du gerade machst.\nIch schreibe dir irgendwann zwischen 12 und 22 Uhr. Vielleicht einmal, vielleicht fünfmal.\nJede Verspätung kommt ins Strafbuch.",
  },
  {
    id: "100-saetze",
    likes: ["regeln"],
    text: "Strafarbeit, ganz klassisch: Schreib 50-mal mit der Hand „Ich gehorche meiner Lady ohne Widerworte.“\nSauber, ohne Fehler. Jeder Fehler = 5 Sätze mehr.\nFoto aller Seiten an mich.",
  },
  {
    id: "tagesbericht",
    likes: ["regeln"],
    text: "Heute bekomme ich einen Tagesbericht von dir.\nUm 22 Uhr schreibst du mir: Was hast du heute für mich getan? Wo warst du ungehorsam? Woran hast du gedacht, als du an mich gedacht hast?\nMindestens 10 Sätze. Kurz und lieblos gibt es nicht.",
  },
  {
    id: "dankbarkeit",
    likes: ["regeln"],
    text: "Heute bedankst du dich. Schick mir 7 Nachrichten über den Tag verteilt, jede beginnt mit „Danke, Lady, dass …“ – und jede muss etwas anderes sein.\nDie letzte kommt vor dem Einschlafen.",
  },
  {
    id: "wunschzettel-preis",
    likes: ["ungewissheit"],
    text: "Schreib mir heute deinen Wunschzettel: 3 Dinge, die du einmal mit mir erleben willst.\nAber Vorsicht – jeder Wunsch hat einen Preis, den ich bestimme. Und ich entscheide, ob und wann du ihn bezahlst.",
  },
  {
    id: "stiefel-300",
    requiresLike: "stiefel",
    text: "Anfassen darfst du meine Stiefel nur, wenn du es dir verdient hast.\nSchreib mir 300 Wörter: „Warum ich es verdiene, die Stiefel meiner Lady putzen zu dürfen.“\nUnd besorg Lederpflege und ein weiches Tuch. Das bringst du zu deiner nächsten Session mit.",
  },
  {
    id: "einkaufsliste",
    likes: ["latex"],
    text: "Such 3 Teile für dich raus (zum Beispiel Halsband, Latex-Handschuhe, Lack-Slip) und schick mir die Links mit Preis.\nIch entscheide, welches du kaufst. Das wirst du bei einer späteren Aufgabe tragen.",
  },
  {
    id: "bilanz",
    likes: ["regeln"],
    minUsed: 10,
    text: "Zeit für eine Bilanz.\nSchreib mir: Welche 3 Aufgaben haben dich am meisten erwischt? Was war zu viel? Und was möchtest du neu auf deine Vorlieben-Liste setzen?\nZum Schluss sagst du mir ehrlich, ob du noch einen Monat mir gehören willst.",
  },
  {
    id: "kalte-dusche",
    likes: ["regeln", "keusch"],
    text: "Heute duschst du nur kalt. Komplett, mindestens 2 Minuten.\nWährend das Wasser läuft, sagst du laut: „Ich gehöre Lady Vanilla Ice.“\nDanach schreibst du mir, wie oft du kurz davor warst, abzubrechen.",
  },
  {
    id: "handy-hintergrund",
    likes: ["regeln"],
    text: "Ab heute erinnert dich ein Wort jedes Mal an mich, wenn du dein Handy entsperrst: Stell dir als Sperrbildschirm nur das Wort „GEHORSAM“ ein (schwarzer Hintergrund, ganz unauffällig).\nScreenshot an mich. Der bleibt so, bis ich etwas anderes sage.",
  },
  {
    id: "zehn-regeln-auswendig",
    likes: ["regeln"],
    after: "regelwerk",
    text: "Lern deine Regeln auswendig. Heute Abend schicke ich dir eine Sprachnachricht mit einer Nummer – du antwortest mit einer Sprachnachricht und sagst die Regel Wort für Wort auf.\nFalsch oder gezögert = Strafbuch.",
  },
  {
    id: "positionen",
    likes: ["regeln"],
    text: "Heute lernst du drei Positionen:\n1) Knien, Hände auf den Oberschenkeln\n2) Knien, Stirn am Boden, Hände nach vorne\n3) Stehen, Hände hinter dem Kopf\nÜbe jede 5 Minuten. Schick mir je ein Foto ohne Gesicht. Bei der nächsten Session will ich sie auf Kommando sehen.",
  },

  // ---------- Keuschheitskäfig ----------
  {
    id: "bescherung",
    needs: ["kaefig", "box"],
    likes: ["keusch"],
    text: "Heute machst DU mir ein Geschenk: deine Freiheit.\nKäfig an. Den Schlüssel packst du wie ein Geschenk ein (Papier, Schleife) und legst ihn in die Schlüsselbox. Timer: 48 Stunden.\nFoto vom eingepackten Schlüssel, bevor die Box zugeht.",
  },
  {
    id: "box-app",
    needs: ["box"],
    likes: ["keusch", "ungewissheit"],
    text: "Schick mir, welche App deine Schlüsselbox hat. Ab jetzt entscheide ich, wann sie aufgeht.\nBis ich dir die Freigabe gebe, bleibt der Schlüssel drin – egal, wie sehr du bettelst.",
  },
  {
    id: "kaefig-zaehler",
    needs: ["kaefig"],
    likes: ["keusch"],
    text: "Ab heute zählst du. Käfig an, und jeden Abend um 21 Uhr schickst du mir genau eine Nachricht: „Tag X verschlossen, danke Lady.“\nVergisst du es einen Abend, fängt der Zähler wieder bei 1 an.",
  },
  {
    id: "kaefig-bettelbrief",
    needs: ["kaefig"],
    likes: ["keusch"],
    text: "Du willst raus? Dann bettel richtig.\nSchreib mir einen Bettelbrief, warum ich dich aus dem Käfig lassen sollte. Mindestens 200 Wörter.\nIch lese ihn – und entscheide dann, ob er gut genug war. Wahrscheinlich nicht.",
  },
  {
    id: "kaefig-timer-wuerfel",
    needs: ["kaefig", "box"],
    likes: ["keusch", "ungewissheit"],
    text: "Würfelspiel: Käfig an, Schlüssel in die Box.\nWürfle einmal. Die Zahl mal 12 Stunden ist dein Timer. Bei einer 6 würfelst du noch einmal und rechnest es dazu.\nVideo vom Würfeln (nur Hand und Würfel) an mich.",
  },
  {
    id: "kaefig-tease",
    needs: ["kaefig"],
    likes: ["keusch"],
    text: "Heute Abend schicke ich dir eine Sprachnachricht. Du hörst sie dir dreimal an – im Käfig, auf den Knien.\nDanach schreibst du mir ehrlich, wie sehr der Käfig gerade drückt. Mitleid gibt es keins.",
  },
  {
    id: "kaefig-schlafen",
    needs: ["kaefig"],
    likes: ["keusch"],
    text: "Heute Nacht schläfst du im Käfig. Bevor du das Licht ausmachst, schreibst du mir: „Ich schlafe verschlossen für meine Lady.“\nMorgen früh als Erstes: „Guten Morgen, Lady, ich bin noch verschlossen.“",
  },

  // ---------- Reizstrom ----------
  {
    id: "stufe-vanilla",
    needs: ["strom"],
    likes: ["schmerz", "strom"],
    text: "Heute finden wir deine Grenze.\nReizstrom an (nur unterhalb der Hüfte). Geh langsam von Stufe 1 hoch und schreib mir zu jeder Stufe ein Wort, wie es sich anfühlt. Hör auf, bevor es wirklich zu viel wird.\nDie Stufe, die gerade noch auszuhalten ist, heißt ab heute „Stufe Vanilla“.",
  },
  {
    id: "statue",
    needs: ["strom", "fesseln"],
    likes: ["fesselung", "strom"],
    text: "Heute lernst du stillzuhalten.\nUm 21 Uhr: Fesseln an, Reizstrom angelegt (unterhalb der Hüfte). Du kniest 15 Minuten still.\nAlle 3 Minuten ein kurzer Impuls – und du sagst laut: „Ich halte still für meine Lady.“\nNimm nur den Ton auf und schick ihn mir.",
  },
  {
    id: "strom-zaehlen",
    needs: ["strom"],
    after: "stufe-vanilla",
    likes: ["strom", "regeln"],
    tags: ["schmerz"],
    text: "Abrechnung. Hol dein Strafbuch (oder zähl deine Fehler dieser Woche).\nFür jeden Fehler 5 Impulse auf einer Stufe, die du deutlich spürst. Du zählst jeden laut mit: „Eins, danke Lady …“\nNur den Ton aufnehmen und an mich schicken.",
  },
  {
    id: "strom-zufall",
    needs: ["strom"],
    likes: ["strom", "ungewissheit"],
    text: "Ungewissheit mit Strom: Stell im Gerät ein Zufalls- oder Intervallprogramm ein, niedrige Stufe, 20 Minuten.\nDu liegst still auf dem Rücken, Augen zu, und weißt nie, wann der nächste Impuls kommt.\nDanach schreibst du mir, wie oft du zusammengezuckt bist.",
  },
  {
    id: "strom-sprachnachricht",
    needs: ["strom"],
    likes: ["strom", "regeln"],
    text: "Heute um 21 Uhr schickst du mir: „Bereit, Lady.“ Gerät angelegt, niedrige Stufe.\nIch schreibe dir dann Zahlen. Jede Zahl ist die Anzahl Impulse, die du dir sofort gibst. Erst wenn ich „Ende“ schreibe, darfst du ablegen.",
  },

  // ---------- Fesseln ----------
  {
    id: "fesselpruefung",
    needs: ["fesseln"],
    likes: ["fesselung"],
    text: "Lern deine Fesseln richtig zu benutzen.\nSuch dir eine Fesselung für Hand- und Fußgelenke raus, die du allein schaffst und sicher wieder lösen kannst (Schere in Reichweite).\nFessle dich, knie dich in Position und schick mir ein Foto ohne Gesicht. Ich bewerte von 1 bis 10. Unter 7 machst du es nochmal.",
  },
  {
    id: "blind-gehorchen",
    needs: ["fesseln"],
    likes: ["fesselung", "ungewissheit"],
    text: "Heute um 21 Uhr bekommst du eine Sprachnachricht von mir.\nVorher: Augen verbinden (Schal reicht), Hände vorne gefesselt. Erst dann hörst du sie an – und tust genau, was ich sage.\nDanach schreibst du mir: „Erledigt, Lady.“",
  },
  {
    id: "fessel-film",
    needs: ["fesseln"],
    likes: ["fesselung"],
    text: "Heute Abend bleibst du eine ganze Folge deiner Lieblingsserie lang gefesselt (Hände vorne, Fußgelenke zusammen). Fernbedienung und Handy darfst du nicht anfassen.\nSchere griffbereit. Danach schreibst du mir, was in der Folge passiert ist – wenn du dich konzentrieren konntest.",
  },
  {
    id: "fessel-hausarbeit",
    needs: ["fesseln"],
    likes: ["fesselung", "regeln"],
    text: "Hausarbeit mit Handicap: Fußgelenke locker zusammengebunden (kleine Schritte möglich), so räumst du heute deine Küche komplett auf.\nVorher- und Nachher-Foto der Küche an mich.",
  },

  // ---------- Nylon ----------
  {
    id: "nylon-tragen",
    requiresLike: "nylon",
    after: "nylon-kaufen",
    text: "Heute trägst du den ganzen Tag eine Nylonstrumpfhose unter deiner normalen Kleidung. Niemand sieht es – aber du spürst es bei jedem Schritt.\nAbends Foto (nur Beine, kein Gesicht) und 3 Sätze, wie es sich angefühlt hat.",
  },
  {
    id: "nylon-kaufen",
    requiresLike: "nylon",
    text: "Kauf dir heute eine hautfarbene und eine schwarze Nylonstrumpfhose (20 den).\nSchick mir ein Foto der Packungen. Du darfst sie erst öffnen, wenn ich es dir erlaube.",
  },
  {
    id: "nylon-bitte",
    requiresLike: "nylon",
    text: "Du willst einmal getragene Nylons von mir? Dann verdien es dir.\nSchreib mir 250 Wörter, warum ausgerechnet du so etwas Kostbares verdienst – und was du bereit bist, dafür zu tun.",
  },
  {
    id: "nylon-ritual",
    requiresLike: "nylon",
    after: "nylon-kaufen",
    text: "Abendritual: Zieh deine Nylons langsam an, knie dich hin und streich 5 Minuten mit den Händen über deine Beine – dabei sagst du leise: „Ich trage das für meine Lady.“\nDanach schreibst du mir: „Ritual erledigt, Lady.“",
  },

  // ---------- Anal (Anfänger) ----------
  {
    id: "plug-kaufen",
    requiresLike: "anal",
    tags: ["anal"],
    text: "Wir fangen langsam an. Kauf dir einen kleinen Anfänger-Plug (Silikon, mit breitem Fuß) und Gleitgel auf Wasserbasis.\nFoto von beidem (noch verpackt) an mich. Erst dann geht es weiter.",
  },
  {
    id: "plug-10min",
    requiresLike: "anal",
    after: "plug-kaufen",
    tags: ["anal"],
    text: "Heute dein erstes Training: Plug mit viel Gleitgel, langsam, ohne Druck. Er bleibt 10 Minuten drin, während du still kniest.\nTut es weh, hörst du sofort auf und sagst es mir. Danach schreibst du mir ehrlich, wie es war.",
  },
  {
    id: "plug-alltag",
    requiresLike: "anal",
    after: "plug-10min",
    tags: ["anal"],
    text: "Training Stufe 2: Plug rein und so machst du 30 Minuten ganz normal Hausarbeit (Spülmaschine, Staubsaugen …).\nJedes Mal, wenn du ihn spürst, denkst du: „Lady Vanilla Ice hat mich so gemacht.“\nDanach eine Nachricht: „Training erledigt, Lady.“",
  },

  // ---------- Lack, Leder, Latex ----------
  {
    id: "latex-handschuhe",
    requiresLike: "latex",
    text: "Heute erledigst du deinen Abwasch nur mit Latex- oder Gummihandschuhen. Danach behältst du sie 20 Minuten an und kniest.\nFoto deiner Hände (ohne Gesicht) an mich.",
  },
  {
    id: "leder-pflege",
    requiresLike: "latex",
    text: "Such dir in deiner Wohnung alles aus Leder (Schuhe, Gürtel, Jacke). Du pflegst heute jedes einzelne Teil gründlich.\nSchick mir ein Foto von allem nebeneinander. So sorgfältig wirst du später meine Sachen pflegen.",
  },

  // ---------- Stiefel ----------
  {
    id: "stiefel-schuhe-putzen",
    requiresLike: "stiefel",
    text: "Übung für später: Putz heute alle deine eigenen Schuhe, bis sie glänzen. Auf den Knien.\nFoto aller Schuhe in einer Reihe. Ich will sehen, ob du gut genug bist, irgendwann meine Stiefel anfassen zu dürfen.",
  },

  // ---------- Nachschub 31.12.2026: für alle ----------
  {
    id: "stundenplan",
    likes: ["regeln"],
    text: "Heute gehört jede volle Stunde mir. Von 17 bis 22 Uhr schickst du mir pünktlich zur vollen Stunde ein einziges Wort: was du gerade fühlst.\nSechs Nachrichten, sechs verschiedene Wörter. Vergessen oder doppelt = Strafbuch.",
  },
  {
    id: "erlaubnis-tag",
    likes: ["regeln", "ungewissheit"],
    text: "Heute Abend ab 19 Uhr fragst du mich um Erlaubnis: für Süßes, für Alkohol, fürs Fernsehen. Jede Frage beginnt mit „Darf ich, Lady …“\nAntworte ich nicht, heißt das Nein.",
  },
  {
    id: "stuhl-weg",
    likes: ["regeln"],
    text: "Heute Abend sind Sofa und Sessel für dich verboten. Du sitzt auf dem Boden, bis du ins Bett gehst.\nMöbel sind ein Privileg. Schreib mir um 22 Uhr, wie oft du fast vergessen hättest, wo dein Platz ist.",
  },
  {
    id: "brief-zukunft",
    likes: ["regeln"],
    text: "Schreib mit der Hand einen Brief an dich selbst in einem Jahr: Was hat Lady Vanilla Ice aus dir gemacht?\nMindestens eine Seite. Foto an mich, dann verschließt du ihn im Umschlag. Ich sage dir, wann du ihn öffnen darfst.",
  },
  {
    id: "drei-luegen",
    likes: ["ungewissheit"],
    text: "Schick mir heute drei Sätze über deine geheimsten Fantasien. Zwei sind wahr, einer ist gelogen.\nIch rate. Liege ich richtig, bekommst du eine Strafe. Liege ich falsch, überlege ich mir erst recht eine.",
  },
  {
    id: "umschlaege",
    likes: ["ungewissheit"],
    text: "Nimm 5 Zettel. Schreib auf jeden eine kleine Strafe, die du wirklich fürchtest. Falte sie, leg sie in ein Glas und schick mir ein Foto davon.\nAb jetzt steht das Glas bereit. Wann du ziehen musst, erfährst du von mir.",
  },
  {
    id: "umschlag-ziehen",
    after: "umschlaege",
    likes: ["ungewissheit"],
    text: "Hol das Glas mit deinen Zetteln. Heute ziehst du.\nFoto vom gezogenen Zettel an mich, bevor du anfängst. Du erledigst die Strafe noch heute Abend und schreibst mir danach: „Danke für meine Strafe, Lady.“",
  },
  {
    id: "alphabet",
    likes: ["regeln"],
    text: "Heute schreibst du mir ein Alphabet der Unterwerfung: zu jedem Buchstaben von A bis Z ein Wort, das zu deinem Dienst bei mir passt.\nMit der Hand, ordentlich untereinander. Foto bis 22 Uhr.",
  },
  {
    id: "handschlag",
    likes: ["regeln"],
    text: "Übe heute deine Begrüßung für mich: eintreten, stehen bleiben, Blick senken, hinknien, „Guten Tag, Lady Vanilla Ice.“\n20 Wiederholungen, jede ruhiger als die davor. Bei der nächsten Session sehe ich sofort, ob du geübt hast.",
  },
  {
    id: "verzicht",
    likes: ["regeln", "keusch"],
    text: "Nenn mir heute drei Dinge, auf die du nur schwer verzichten kannst.\nIch suche eines aus. Darauf verzichtest du ab sofort, bis ich es dir zurückgebe.",
  },
  {
    id: "geheimwort",
    likes: ["ungewissheit"],
    text: "Das Wort des Tages ist „Eis“. Jedes Mal, wenn du es heute hörst, liest oder denkst, schreibst du einen Strich auf einen Zettel.\nHeute Abend kniest du für jeden Strich eine Minute, mindestens 5, höchstens 20. Foto vom Zettel an mich.",
  },
  {
    id: "frueh-aufstehen",
    likes: ["regeln"],
    text: "Morgen stehst du 45 Minuten früher auf als sonst. Diese Zeit gehört mir.\nErst Bett machen, dann 10 Minuten knien, dann schreibst du mir: „Guten Morgen, Lady, dein Sklave ist wach.“ Ich sehe die Uhrzeit.",
  },
  {
    id: "komplimente",
    likes: ["regeln"],
    text: "Schreib mir heute 10 Gründe, warum du ausgerechnet mir gehorchst und keiner anderen.\nKeine Floskeln. Ist einer davon langweilig, schreibst du morgen 10 neue.",
  },
  {
    id: "interview",
    likes: ["regeln"],
    text: "Verhör. Beantworte mir ehrlich und in ganzen Sätzen:\n1) Wann hast du zuletzt nicht gehorcht?\n2) Wovor hast du bei mir am meisten Respekt?\n3) Was hast du mir bisher verschwiegen?\nDu hast bis 21 Uhr Zeit. Ausweichen erkenne ich.",
  },
  {
    id: "vertrag",
    likes: ["regeln"],
    after: "regelwerk",
    text: "Schreib mit der Hand deinen eigenen Sklavenvertrag: 5 Pflichten für dich, 5 Rechte für mich.\nUnterschreib nur mit Initialen, Foto an mich. Bei der nächsten Session bringst du ihn mit. Vielleicht unterschreibe ich.",
  },
  {
    id: "strafbuch-kontrolle",
    after: "strafbuch",
    likes: ["regeln"],
    text: "Kontrolle. Foto von allen Seiten deines Strafbuchs an mich, sofort wenn du das liest.\nFür jeden offenen Eintrag kniest du heute 3 Minuten (höchstens 20). Ist es leer, schreibst du mir eine Seite darüber, warum ich dir das glauben soll.",
  },

  // ---------- Nachschub: Käfig und Box ----------
  {
    id: "kaefig-tagebuch",
    needs: ["kaefig"],
    likes: ["keusch"],
    text: "Heute führst du ein Käfig-Tagebuch. Käfig an, und dreimal am Tag notierst du mit Uhrzeit: Was hast du gedacht, was hast du gespürt, wie sehr willst du raus?\nHeute Abend Foto der Seite an mich.",
  },
  {
    id: "kaefig-tausch",
    needs: ["kaefig"],
    likes: ["keusch", "ungewissheit"],
    text: "Käfig an. Jetzt handeln wir: Schreib mir ein Angebot, was du tun würdest, um 24 Stunden früher rauszukommen.\nIst es gut, denke ich nach. Ist es schlecht, kommen 24 Stunden dazu.",
  },
  {
    id: "box-ehrlich",
    needs: ["kaefig", "box"],
    likes: ["keusch", "regeln"],
    text: "Käfig an, Schlüssel in die Box, Timer auf 24 Stunden. Screenshot der App an mich.\nIn der Zeit schickst du mir drei Nachrichten, wann immer du am liebsten aufmachen würdest. Jede beginnt mit: „Ich bleibe verschlossen, Lady, weil …“",
  },
  {
    id: "box-handy",
    needs: ["box"],
    likes: ["regeln", "ungewissheit"],
    text: "Heute kommt nicht der Schlüssel in die Box, sondern etwas, das du abends ständig benutzt: Fernbedienung, Controller oder Süßigkeiten.\nTimer auf 24 Stunden, Foto vor dem Schließen. Morgen schreibst du mir, was du mit der Zeit für mich angefangen hast.",
  },

  // ---------- Nachschub: Reizstrom ----------
  {
    id: "strom-lesen",
    needs: ["strom"],
    likes: ["strom", "regeln"],
    text: "Reizstrom an, niedrige Stufe, Intervall (nur unterhalb der Hüfte). Dabei liest du 10 Minuten laut aus einem Buch vor.\nJedes Mal, wenn deine Stimme zittert, beginnst du den Satz neu. Nimm eine Minute davon auf und schick sie mir.",
  },
  {
    id: "strom-muenze",
    needs: ["strom"],
    likes: ["strom", "ungewissheit"],
    text: "Reizstrom an, niedrige Stufe (nur unterhalb der Hüfte). Wirf zehnmal eine Münze.\nKopf: ein kurzer Impuls. Zahl: 30 Sekunden warten und nicht wissen, was als Nächstes kommt.\nDanach schickst du mir das Ergebnis und sagst mir, was schlimmer war.",
  },

  // ---------- Nachschub: Fesseln ----------
  {
    id: "fessel-schreiben",
    needs: ["fesseln"],
    likes: ["fesselung", "regeln"],
    text: "Fessle dir die Hände locker vorne zusammen (Schere in Reichweite) und schreib so eine halbe Seite: „Warum ich in Fesseln ruhiger werde.“\nFoto vom Text an mich. Ich will sehen, wie sehr du dich bemüht hast.",
  },
  {
    id: "fessel-wahl",
    needs: ["fesseln"],
    likes: ["fesselung", "ungewissheit"],
    text: "Leg alle deine Fesseln nebeneinander und schick mir ein Foto. Schreib dazu eine Nummer unter jede.\nIch nenne dir eine Zahl. Diese trägst du heute Abend 20 Minuten an den Fußgelenken, kniend, mit der Schere griffbereit.",
  },

  // ---------- Nachschub: Nylon, Lack und Leder, Stiefel ----------
  {
    id: "nylon-beschreiben",
    requiresLike: "nylon",
    text: "Beschreib mir heute in mindestens 200 Wörtern den Moment, in dem du zum ersten Mal gemerkt hast, was Nylon mit dir macht.\nWo warst du, was hast du gesehen, was hast du gefühlt? Ich will jedes Detail.",
  },
  {
    id: "nylon-schlafen",
    requiresLike: "nylon",
    after: "nylon-kaufen",
    text: "Heute Nacht schläfst du in Nylons. Bevor du das Licht ausmachst, schreibst du mir: „Ich trage heute Nacht Nylon für meine Lady.“\nMorgen früh erzählst du mir in 3 Sätzen, wie du geschlafen hast.",
  },
  {
    id: "outfit-lady",
    requiresLike: "latex",
    text: "Heute darfst du träumen: Beschreib mir mein Outfit für unsere nächste Session, von Kopf bis Fuß. Lack, Leder oder Latex, jedes Teil mit Begründung.\nMindestens 150 Wörter. Ob ich mich danach richte, siehst du erst, wenn die Tür aufgeht.",
  },
  {
    id: "stiefel-pflegeplan",
    requiresLike: "stiefel",
    text: "Lern heute, wie man Lederstiefel richtig pflegt. Schreib mir danach eine Anleitung in 7 Schritten, mit der Hand und in deinen eigenen Worten.\nBei der nächsten Session frage ich dich ab. Vielleicht darfst du es dann zeigen.",
  },
];

/* ---------- Auswahl ---------- */

export type CustomerProfile = { vorlieben: string; tabus: string; utensilien: string };

function has(re: RegExp, text: string) {
  return re.test(text.toLowerCase());
}

export function profileTraits(p: CustomerProfile) {
  const v = p.vorlieben, t = p.tabus, u = p.utensilien;
  const utensils = new Set<Utensil>();
  if (has(/k(ä|ae)fig|keuschheits/, u)) utensils.add("kaefig");
  if (has(/strom|e-?stim|tens\b|elektro/, u)) utensils.add("strom");
  if (has(/schl(ü|ue)sselbox|lockbox|zeitschloss|safe/, u)) utensils.add("box");
  if (has(/fessel|seil|handschell|manschett|cuffs|bondage/, u)) utensils.add("fesseln");
  const likes = new Set<Like>();
  const likeRes: Record<Like, RegExp> = {
    regeln: /regel|straf|befehl|f(ü|ue)hrung|gehorsam|erziehung/,
    ungewissheit: /ungewiss|(ü|ue)berrasch|tease/,
    keusch: /keusch|denial|chastity/,
    latex: /latex|lack|leder|gummi/,
    stiefel: /stiefel|heels|boots/,
    nylon: /nylon|strumpf/,
    anal: /anal|plug/,
    fesselung: /fessel|fixier|bondage/,
    strom: /strom|elektro|e-?stim/,
    schmerz: /schmerz/,
  };
  for (const [k, re] of Object.entries(likeRes) as [Like, RegExp][]) if (has(re, v)) likes.add(k);
  const tabus = new Set<TabuTag>();
  if (has(/schmerz|schl(ä|ae)ge/, t)) tabus.add("schmerz");
  if (has(/f(ü|ue)(ß|ss)e|fuss|fuß/, t)) tabus.add("fuesse");
  if (has(/spuren|striemen|blaue flecken/, t)) tabus.add("spuren");
  if (has(/anal/, t)) tabus.add("anal");
  // „Schmerz in Grenzen“ als Vorliebe zählt mehr als ein allgemeines Wort im Tabu.
  if (likes.has("schmerz")) tabus.delete("schmerz");
  return { utensils, likes, tabus };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Wählt eine passende, für diesen Kunden noch nie benutzte Aufgabe. Findet immer eine. */
export function pickPoolTask(profile: CustomerProfile, used: string[], seed: string): PoolTask {
  const { utensils, likes, tabus } = profileTraits(profile);
  const usedSet = new Set(used);
  const candidates = TASK_POOL.filter((t) =>
    !usedSet.has(t.id) &&
    (!t.after || usedSet.has(t.after)) &&
    used.length >= (t.minUsed ?? 0) &&
    (t.needs ?? []).every((n) => utensils.has(n)) &&
    (!t.requiresLike || likes.has(t.requiresLike)) &&
    !(t.tags ?? []).some((tag) => tabus.has(tag)),
  );
  if (!candidates.length) return buildKitTask(profile, used, seed);
  const score = (t: PoolTask) =>
    (t.likes ?? []).filter((l) => likes.has(l)).length +
    (t.requiresLike ? 1.5 : 0) +
    ((t.needs ?? []).length ? 1 : 0) +
    hash(`${seed}|${t.id}`) * 2.5 +
    (used.length === 0 && t.id === "regelwerk" ? 10 : 0);
  return candidates.sort((a, b) => score(b) - score(a))[0];
}

/**
 * Baut eine neue Aufgabe aus Auftrag + Bedingung + Beweis. Teile, die der Kunde
 * am längsten nicht hatte, kommen zuerst; dieselbe Kombination kommt nie doppelt,
 * solange noch eine neue übrig ist (Tausende pro Kunde).
 */
export function buildKitTask(profile: CustomerProfile, used: string[], seed: string): PoolTask {
  const { utensils, likes, tabus } = profileTraits(profile);
  const usedSet = new Set(used);
  // Wie oft und wann zuletzt ein Teil dran war (Schlüssel: Stelle + id).
  const count = new Map<string, number>();
  const last = new Map<string, number>();
  used.forEach((id, at) => kitParts(id)?.forEach((part, slot) => {
    const key = `${slot}|${part}`;
    count.set(key, (count.get(key) ?? 0) + 1);
    last.set(key, at + 1);
  }));
  const rank = <T extends { id: string }>(parts: T[], slot: number, bonus: (p: T) => number = () => 0) => {
    const value = (p: T) => {
      const key = `${slot}|${p.id}`;
      return (count.get(key) ?? 0) * 1000 + (last.get(key) ?? 0) - bonus(p) - hash(`${seed}|${key}`);
    };
    return [...parts].sort((a, b) => value(a) - value(b));
  };
  const orders = rank(
    KIT_ORDERS.filter((o) =>
      (!o.after || usedSet.has(o.after)) &&
      (o.needs ?? []).every((n) => utensils.has(n)) &&
      (!o.requiresLike || likes.has(o.requiresLike)) &&
      !(o.tags ?? []).some((tag) => tabus.has(tag))),
    0,
    (o) => ((o.likes ?? []).filter((l) => likes.has(l)).length + (o.requiresLike ? 1.5 : 0) + (o.needs?.length ? 1 : 0)) * 0.4,
  );
  const rules = rank(KIT_RULES, 1);
  const proofs = rank(KIT_PROOFS, 2);
  const make = (o: (typeof orders)[number], r: (typeof rules)[number], p: (typeof proofs)[number]): PoolTask =>
    ({ id: `kit:${o.id}:${r.id}:${p.id}`, text: `${o.text}\n${r.text}\n${p.text}` });
  for (const o of orders) for (const r of rules) for (const p of proofs) {
    const task = make(o, r, p);
    if (!usedSet.has(task.id)) return task;
  }
  return make(orders[0], rules[0], proofs[0]);
}
