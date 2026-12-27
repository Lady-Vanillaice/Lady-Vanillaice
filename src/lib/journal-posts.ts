export type JournalPost = {
  slug: string;
  title: string;
  eyebrow: string;
  excerpt: string;
  date: string; // ISO
  readingMinutes: number;
  category: "Ratgeber" | "Session-Report" | "Perspektive";
  // Content as an array of blocks — rendered by JournalPostView.
  content: Array<
    | { type: "p"; text: string }
    | { type: "h2"; text: string }
    | { type: "ul"; items: string[] }
    | { type: "ol"; items: string[] }
    | { type: "quote"; text: string }
    // Zeigt immer die gerade freien Duo-Termine aus dem Kalender.
    | { type: "duo-termine" }
    | { type: "dl"; items: { term: string; definition: string }[] }
  >;
};

export const journalPosts: JournalPost[] = [
  {
    slug: "warum-die-anzahlung-so-wichtig-ist",
    title: "Warum die Anzahlung so wichtig ist",
    eyebrow: "Perspektive",
    category: "Perspektive",
    excerpt: "Ohne Anzahlung kein fester Termin. Warum das keine Schikane ist, sondern die Grundlage für eine Session, in der ich ganz bei dir bin.",
    date: "2026-12-28",
    readingMinutes: 3,
    content: [
      { type: "p", text: "Wenn du bei mir einen Termin möchtest, bitte ich dich um eine Anzahlung. Für manche ist das selbstverständlich, andere zögern an genau dieser Stelle. Deshalb erkläre ich dir hier, warum sie mir so wichtig ist und was du selbst davon hast." },
      { type: "h2", text: "Deine Session beginnt lange vor dem Termin" },
      { type: "p", text: "Du siehst am Ende 60, 90 oder 120 Minuten. Für mich ist es deutlich mehr. Ich schaufle mir die Zeit für dich frei, lese deine Wünsche und Grenzen und mache mir Gedanken, was zu dir passt. Diese Zeit gehört dann dir. Ich vergebe sie an niemand anderen und plane meinen Tag um dich herum." },
      { type: "p", text: "Mit deiner Anzahlung sagst du mir: Ich meine es ernst und ich komme. Erst dann kann ich mich wirklich auf dich einstellen." },
      { type: "h2", text: "Ich will kein ständiges Hin und Her" },
      { type: "p", text: "Kommt er, kommt er nicht? Passt die Uhrzeit noch? Soll ich den Platz weiter freihalten? Solche Nachrichten kosten beide Seiten Nerven und nehmen der Vorfreude den Zauber." },
      { type: "p", text: "Mit der Anzahlung ist das erledigt. Dein Termin steht, du weißt Bescheid und ich auch. Am Vortag bestätigst du mir noch einmal kurz schriftlich, dass du kommst. Mehr braucht es nicht." },
      { type: "h2", text: "Während deiner Session gehöre ich nicht meinem Handy" },
      { type: "p", text: "Stell dir vor, du liegst gefesselt vor mir und ich tippe nebenbei Nachrichten, weil der nächste Termin noch wackelt. Das willst du nicht. Und ich will es auch nicht." },
      { type: "p", text: "Wenn du bei mir bist, sollst du meine volle Aufmerksamkeit haben. Ich will dich lesen, auf dich reagieren und dich führen. Das geht nur, wenn vorher alles geklärt ist, bei dir und bei den Gästen vor und nach dir. Jede Anzahlung, die rechtzeitig da ist, sorgt also auch dafür, dass deine Session entspannt bleibt." },
      { type: "quote", text: "Du möchtest eine Herrin, die ganz bei dir ist. Dafür brauche ich einen Termin, auf den ich mich verlassen kann." },
      { type: "h2", text: "So funktioniert es bei mir" },
      {
        type: "ul",
        items: [
          "Du schickst mir deine Anfrage, und ich bestätige dir, ob der Termin möglich ist.",
          "Danach zahlst du 50 % des vereinbarten Betrags an, per PayPal oder Überweisung. Bei einer Session für 300 € sind das 150 €.",
          "Sobald die Anzahlung da ist, ist dein Termin fest. Vorher ist er es nicht.",
          "Die Anzahlung ist kein Aufpreis. Sie wird von deinem Tribut abgezogen.",
          "Den Rest zahlst du vor Beginn der Session in bar, am besten schon abgezählt in einem Umschlag.",
        ],
      },
      { type: "h2", text: "Und wenn dir etwas dazwischenkommt?" },
      { type: "p", text: "Das Leben hält sich nicht immer an Pläne. Sag mir dann bitte so früh wie möglich Bescheid. Diese Regeln gelten:" },
      {
        type: "ul",
        items: [
          "Bis 48 Stunden vor dem Termin: Deine Anzahlung bleibt erhalten und wird einmalig auf einen neuen Termin angerechnet.",
          "Weniger als 48 Stunden vorher, bei Nichterscheinen oder mehr als 20 Minuten Verspätung: Der gesamte vereinbarte Tribut ist zu zahlen. Deine Anzahlung wird darauf angerechnet.",
          "Rückerstattung: Eine Auszahlung der Anzahlung ist ausgeschlossen.",
        ],
      },
      { type: "p", text: "Das klingt streng, und das ist es auch. So kurzfristig kann ich deinen Platz kaum noch an jemand anderen vergeben. Die vollständigen Bedingungen findest du in meinen AGB." },
      { type: "h2", text: "Du bist noch unsicher?" },
      { type: "p", text: "Dann lern mich erst ein bisschen kennen. Auf meiner Homepage, auf BestFans und auf meinen Socials bekommst du einen ehrlichen Eindruck von mir. Und wenn du vor der Buchung eine Frage hast, stell sie mir. Mir ist lieber, du fragst einmal nach, als dass du mit einem unguten Gefühl buchst." },
      { type: "p", text: "Bitte versuch aber nicht, über die Anzahlung zu verhandeln. Sie gilt für alle, für neue Gäste genauso wie für Gäste, die ich schon kenne." },
      { type: "quote", text: "Die Anzahlung ist dein erstes Zeichen von Respekt. Ab dann kümmere ich mich um den Rest." },
    ],
  },
  {
    slug: "domina-wuensche-ansprechen",
    title: "Wie sage ich einer Domina, was ich mir wünsche?",
    eyebrow: "Ratgeber",
    category: "Ratgeber",
    excerpt: "Du weißt, was dich reizt, aber nicht, wie du es schreiben sollst? So findest du die richtigen Worte, auch wenn es dir peinlich ist.",
    date: "2026-12-28",
    readingMinutes: 4,
    content: [
      { type: "p", text: "Vielleicht trägst du eine Fantasie schon lange mit dir herum und hast sie noch nie ausgesprochen. Dann ist die erste Nachricht an eine Domina oft schwerer als die Session selbst. Die gute Nachricht: Du brauchst keine Fachbegriffe und kein fertiges Drehbuch. Du brauchst nur ein paar ehrliche Sätze." },
      { type: "h2", text: "Dein Wunsch muss dir nicht peinlich sein" },
      { type: "p", text: "Ich frage nicht nach, um dich bloßzustellen. Ich frage, weil ich eine Session gestalten will, die zu dir passt. Was du mir schreibst, behandle ich vertraulich." },
      { type: "p", text: "Wenn dir ein Wort schwerfällt, umschreib es. „Ich weiß nicht genau, wie man das nennt, aber mich reizt der Gedanke, dass …“ ist ein wunderbarer Anfang. Du darfst auch dazuschreiben, dass du nervös bist." },
      { type: "h2", text: "Fang beim Gefühl an, nicht bei der Praktik" },
      { type: "p", text: "Viele schicken eine Liste mit Stichworten: Bondage, Spanking, Nylon. Das hilft mir, aber es verrät noch nicht, was du dabei suchst. Zwei Gäste können sich beide eine Fesselung wünschen und etwas völlig anderes meinen. Der eine möchte zur Ruhe kommen, der andere möchte sich ausgeliefert fühlen." },
      { type: "p", text: "Frag dich deshalb zuerst:" },
      {
        type: "ul",
        items: [
          "Möchte ich loslassen und nichts entscheiden müssen?",
          "Reizt mich Strenge, oder eher eine sinnliche, verspielte Führung?",
          "Geht es mir um Schmerz, um Kontrolle, um Scham oder um ein bestimmtes Material?",
          "Gibt es ein Bild oder eine Szene, die mir immer wieder in den Kopf kommt?",
          "Wie möchte ich mich fühlen, wenn ich wieder nach Hause gehe?",
        ],
      },
      { type: "h2", text: "Drei Listen, die dir helfen" },
      { type: "p", text: "Nimm dir zehn Minuten und schreib auf, was dir einfällt:" },
      {
        type: "ul",
        items: [
          "Ja: Das wünsche ich mir.",
          "Vielleicht: Das macht mich neugierig, aber ich bin unsicher.",
          "Nein: Das darf auf keinen Fall passieren.",
        ],
      },
      { type: "p", text: "Die Vielleicht-Liste ist oft die spannendste. Genau darüber können wir im Vorgespräch reden. Die Nein-Liste ist die wichtigste. Ein klares Nein stört die Stimmung nicht. Es gibt uns beiden Sicherheit." },
      { type: "h2", text: "Was ich von dir wissen möchte" },
      { type: "p", text: "In meinem Buchungsformular frage ich dich nach diesen Punkten:" },
      {
        type: "ul",
        items: [
          "Erfahrung: Ist es deine erste Session, oder hast du schon etwas erlebt?",
          "Vorlieben und Wünsche: Zwei oder drei Dinge, die dir am wichtigsten sind, reichen völlig.",
          "Tabus und klare Grenzen: Alles, was nicht passieren darf.",
          "Gesundheit: Zum Beispiel Verletzungen, Allergien, Kreislaufprobleme oder Medikamente.",
          "Safeword: Wenn du schon eines im Kopf hast. Sonst nehmen wir die Ampel: Grün heißt weiter, Gelb heißt Pause, Rot heißt Stopp.",
        ],
      },
      { type: "p", text: "Dazu kommen dein Wunschtermin und die gewünschte Dauer." },
      { type: "h2", text: "So könnte deine Nachricht klingen" },
      { type: "p", text: "Ein ausgedachtes Beispiel, an dem du dich orientieren kannst:" },
      { type: "quote", text: "Guten Tag Lady Vanilla Ice, ich würde gern am Freitagnachmittag für 90 Minuten zu dir kommen. Es wäre meine erste Session, und ich bin ziemlich aufgeregt. Mich reizt der Gedanke, gefesselt zu sein und die Kontrolle abzugeben. Nylon finde ich sehr schön. Bei Schlägen bin ich neugierig, aber vorsichtig. Spuren dürfen keine bleiben. Mein Knie ist empfindlich, langes Knien geht deshalb nicht." },
      { type: "p", text: "Das sind nur ein paar Sätze, und trotzdem weiß ich schon sehr viel. Ein einfaches „Hallo, was machst du so?“ hilft uns dagegen beiden nicht weiter." },
      { type: "h2", text: "Was du besser weglässt" },
      {
        type: "ul",
        items: [
          "Ein komplettes Drehbuch. Sag mir, was dich reizt, und überlass mir den Weg dorthin. Dass du nicht alles vorher weißt, gehört zum Erlebnis.",
          "Übertreibungen. Schreib nicht „Ich mache alles mit“, wenn es nicht stimmt. Du musst mich nicht beeindrucken.",
          "Fragen nach meinen Tabus. Dazu gehören zum Beispiel Küssen, Geschlechtsverkehr, Oralverkehr und Intimkontakt bei mir. Die ganze Liste findest du unter Leistungen. Sie ist nicht verhandelbar.",
          "Seitenlanges Kopfkino. Telegram und E-Mail sind für deine Buchung da. Zum Chatten findest du mich auf BestFans.",
        ],
      },
      { type: "h2", text: "Im Vorgespräch klären wir den Rest" },
      { type: "p", text: "Vor jeder Session reden wir in Ruhe. Du kannst dort etwas ergänzen, etwas zurücknehmen oder zugeben, dass du es dir anders überlegt hast. Auch während der Session darfst du jederzeit etwas sagen. Ein Wunsch, den du vorher aufgeschrieben hast, ist kein Vertrag." },
      { type: "p", text: "Manche Wünsche brauchen mehr Aufwand oder passen nicht zu mir. Dann sage ich dir ehrlich, was möglich ist und ob ein Aufpreis dazukommt." },
      { type: "quote", text: "Du musst nicht perfekt formulieren. Sei ehrlich, dann finde ich den Rest mit dir heraus." },
    ],
  },
  {
    slug: "vorbereitung-auf-deine-session",
    title: "Vorbereitung auf deine Session: Dusche, Analdusche, Umschlag",
    eyebrow: "Ratgeber",
    category: "Ratgeber",
    excerpt: "Was du in den Tagen davor, zu Hause und bei der Ankunft beachten solltest, damit du entspannt bei mir ankommst. Mit Checkliste zum Abhaken.",
    date: "2026-12-28",
    readingMinutes: 4,
    content: [
      { type: "p", text: "Eine gute Session beginnt vor der Tür. Wenn du gut vorbereitet bist, musst du dir vor Ort keine Gedanken mehr machen und kannst dich ganz auf mich einlassen. Hier findest du alles der Reihe nach." },
      { type: "h2", text: "In den Tagen davor" },
      {
        type: "ul",
        items: [
          "Anzahlung: Erst wenn deine Anzahlung da ist, steht dein Termin fest. Danach bekommst du die genaue Adresse.",
          "Gesundheit: Sag mir ehrlich, wenn du Verletzungen, Allergien, Kreislaufprobleme oder andere Beschwerden hast oder Medikamente nimmst. Auch wenn sich seit deiner Anfrage etwas geändert hat.",
          "Absagen: Wenn etwas dazwischenkommt, melde dich spätestens 48 Stunden vorher. Dann wird deine Anzahlung einmalig auf einen neuen Termin angerechnet. Bei einer späteren Absage ist der gesamte vereinbarte Tribut zu zahlen, deine Anzahlung wird darauf angerechnet.",
          "Am Vortag: Bestätige mir kurz schriftlich, dass du kommst.",
        ],
      },
      { type: "h2", text: "Am Tag selbst" },
      { type: "p", text: "Iss etwas Leichtes und trink genug Wasser. Mit leerem Magen macht der Kreislauf schneller schlapp, mit vollem Bauch liegt es sich unbequem." },
      { type: "p", text: "Lass Alkohol und Drogen weg. Du sollst klar sagen können, was du möchtest und was nicht, und deinen Körper richtig spüren." },
      { type: "p", text: "Plan danach nichts Stressiges ein. Eine Session kann nachwirken, und es tut gut, wenn der Abend ruhig bleibt." },
      { type: "h2", text: "Dusche und Körperpflege" },
      { type: "p", text: "Komm bitte frisch geduscht und gepflegt. Nach dem Vorgespräch hast du bei mir noch einmal Zeit, dich im Bad frisch zu machen. Sei sparsam mit starkem Parfum, vor allem wenn du Leder, Latex oder Nylon riechen möchtest." },
      { type: "h2", text: "Analdusche: nur bei Anal-Spielen" },
      { type: "p", text: "Wenn du dir Anal-Spiele wünschst, mach bitte vorab zu Hause eine Analdusche. Für alle anderen Sessions brauchst du sie nicht. So gehst du behutsam vor:" },
      {
        type: "ol",
        items: [
          "Geh zuerst ganz normal auf die Toilette.",
          "Nimm am besten eine kleine Ballondusche mit glatter Spitze. Vom Duschschlauch rate ich ab, weil sich Druck und Temperatur schlecht kontrollieren lassen.",
          "Füll sie mit lauwarmem Wasser und prüf die Temperatur vorher mit der Hand. Im Darm spürst du Hitze kaum und kannst dich verbrühen. Noch schonender ist Kochsalzlösung aus der Apotheke.",
          "Gib Gleitgel auf die Spitze und führ sie langsam und nur ein kleines Stück ein.",
          "Drück den Ballon sanft aus, halt das Wasser kurz und lass es auf der Toilette wieder ab.",
          "Wiederhol das, bis das Wasser weitgehend klar ist. Ein paar kleine Spülungen reichen.",
        ],
      },
      { type: "p", text: "Nimm nur wenig Wasser. Es geht um das letzte Stück des Enddarms, nicht um eine Darmspülung. Bei zu viel Wasser dauert es länger, und du bekommst leicht Bauchkrämpfe." },
      { type: "p", text: "Der richtige Zeitpunkt: Sei mindestens eine Stunde fertig, bevor du losfährst. Es kann noch etwas Wasser nachkommen, und das passiert besser zu Hause als unterwegs." },
      { type: "p", text: "Nicht zu oft: Häufiges Spülen reizt die Darmschleimhaut und macht sie anfälliger für Infektionen. Empfohlen wird höchstens einmal am Tag und nicht öfter als an zwei bis drei Tagen pro Woche. Seife, Öl und andere Zusätze gehören nicht hinein. Auch Abführmittel sind dafür nicht gedacht." },
      { type: "p", text: "Lass es ganz bleiben, wenn du Hämorrhoiden, einen Einriss, Blutungen oder Schmerzen am After hast. Schreib mir dann vorher, und wir planen deine Session ohne Anal-Spiele. Nach einer Operation am Darm oder an der Prostata frag bitte zuerst deinen Arzt." },
      { type: "p", text: "Und wenn trotz allem ein kleines Missgeschick passiert? Das ist menschlich und kein Grund, dich zu schämen." },
      { type: "h2", text: "Der Umschlag" },
      { type: "p", text: "Leg den restlichen Betrag in bar und passend in einen Umschlag, bevor du losfährst. Kartenzahlung ist vor Ort nicht möglich. Du zahlst nach dem Vorgespräch und vor Beginn der Session. Dann ist das Thema erledigt, und wir müssen mittendrin nicht mehr an Geld denken." },
      { type: "h2", text: "Pünktlich ankommen" },
      { type: "p", text: "Plan genug Zeit für Verkehr und Parkplatz ein. Falls du dich verspätest, sag mir sofort Bescheid. Bei mehr als 20 Minuten Verspätung ist der gesamte vereinbarte Tribut zu zahlen." },
      { type: "h2", text: "Und im Kopf?" },
      { type: "p", text: "Aufregung gehört dazu, auch wenn du schon Erfahrung hast. Du musst nichts leisten und nichts können. Überleg dir nur noch einmal in Ruhe, was du dir wünschst, wo deine Grenzen sind und welches Safeword du verwenden möchtest." },
      { type: "p", text: "Wenn du magst, dass die Spannung schon Tage vorher steigt, kannst du bei mir auch eine Vorbereitung dazubuchen. Dann bekommst du bis zu deinem Termin Nachrichten von mir per WhatsApp." },
      { type: "h2", text: "Deine Checkliste" },
      {
        type: "ul",
        items: [
          "Termin am Vortag schriftlich bestätigt",
          "Gesundheitliche Hinweise mitgeteilt",
          "Leicht gegessen, genug getrunken, kein Alkohol",
          "Geduscht und gepflegt",
          "Analdusche gemacht, falls Anal-Spiele geplant sind",
          "Restbetrag passend im Umschlag",
          "Adresse griffbereit und genug Zeit für den Weg",
          "Mitgebracht, was ich dir vorher gesagt habe",
        ],
      },
      { type: "quote", text: "Deine Aufgabe ist es, vorbereitet und pünktlich vor mir zu stehen. Den Rest übernehme ich." },
    ],
  },
  {
    slug: "strapon-prostata-anfaenger",
    title: "Strapon und Prostata: Was Anfänger wissen sollten",
    eyebrow: "Ratgeber",
    category: "Ratgeber",
    excerpt: "Neugierig, aber unsicher? Was den Reiz ausmacht, was die Prostata damit zu tun hat und worauf es beim ersten Mal ankommt.",
    date: "2026-12-28",
    readingMinutes: 4,
    content: [
      { type: "p", text: "Kaum ein Thema löst bei Männern so viel Neugier und gleichzeitig so viel Scham aus. Wenn du schon länger darüber nachdenkst und dich nie getraut hast zu fragen, ist dieser Beitrag für dich." },
      { type: "h2", text: "Worum geht es überhaupt?" },
      { type: "p", text: "Ein Strapon ist ein Dildo, der mit einem Gurt am Körper getragen wird. Wenn eine Frau damit einen Mann anal nimmt, nennt man das Pegging. In einer Session ist es vor allem ein Spiel mit Macht. Die gewohnten Rollen drehen sich um: Ich führe, und du gibst dich hin." },
      { type: "p", text: "Für die einen liegt der Reiz im Kopf, im Ausgeliefertsein und im Vertrauen. Für andere steht das körperliche Gefühl im Vordergrund. Oft ist es beides." },
      { type: "h2", text: "„Heißt das, dass ich schwul bin?“" },
      { type: "p", text: "Nein. Eine Praktik sagt nichts darüber aus, zu wem du dich hingezogen fühlst. Nerven und Prostata hat jeder Mann, egal wen er liebt. Und falls du beim Ausprobieren etwas Neues über dich entdeckst, ist auch das völlig in Ordnung." },
      { type: "h2", text: "Was die Prostata damit zu tun hat" },
      { type: "p", text: "Die Prostata ist eine kleine Drüse, ungefähr so groß wie eine Walnuss. Sie liegt unterhalb der Blase und direkt vor dem Enddarm, also in Richtung Bauch. Deshalb lässt sie sich von innen durch die Darmwand berühren." },
      { type: "p", text: "Viele beschreiben das Gefühl als tiefer und flächiger als die gewohnte Erregung. Manche spüren zuerst nur Druck oder meinen, sie müssten auf die Toilette. Andere empfinden es sofort als sehr intensiv, und manchen gibt es einfach nichts. Alles davon ist normal." },
      { type: "p", text: "Zwei Dinge überraschen Anfänger oft:" },
      {
        type: "ul",
        items: [
          "Die Erektion kann dabei nachlassen. Das heißt nicht, dass es dir nicht gefällt.",
          "Ein Orgasmus ist nicht das Ziel. Wer darauf wartet, verkrampft leichter.",
        ],
      },
      { type: "p", text: "Im Internet liest man manchmal, eine Prostatamassage sei gesund. Dafür gibt es keine guten Belege. Bei mir ist sie Teil des Spiels und keine Behandlung." },
      { type: "h2", text: "Tut das weh?" },
      { type: "p", text: "Es sollte nicht wehtun. Ein ungewohntes Dehnungsgefühl am Anfang ist normal, stechender Schmerz ist es nicht. Der After hat einen Schließmuskel, der sich nicht zwingen lässt. Er braucht Zeit und Entspannung. Darauf kommt es an:" },
      {
        type: "ul",
        items: [
          "Langsam anfangen. Zuerst ein Finger oder ein kleines Toy, dann erst mehr. Vielleicht bleibt es beim ersten Mal auch dabei.",
          "Viel Gleitgel. Der Darm wird nicht von selbst feucht. Gleitgel auf Wasserbasis passt zu Kondomen und zu Toys aus Silikon.",
          "Ruhig atmen. Beim Ausatmen lässt der Muskel leichter los.",
          "Keine betäubenden Cremes. Schmerz ist ein Warnsignal. Wenn du ihn ausschaltest, merkst du nicht, wenn etwas verletzt wird.",
          "Reden. „Langsamer“, „Gelb“ oder „Rot“ gilt sofort, auch mittendrin.",
        ],
      },
      { type: "p", text: "Größe ist kein Wettbewerb. Beim ersten Mal ist kleiner fast immer besser." },
      { type: "h2", text: "Hygiene und Schutz" },
      { type: "p", text: "Auch über Toys können Krankheiten übertragen werden, wenn mehrere Menschen sie benutzen. Deshalb gehört über ein Toy ein frisches Kondom, für jede Person ein neues. Danach wird es gründlich gereinigt." },
      { type: "p", text: "Von dir wünsche ich mir, dass du vorab zu Hause eine Analdusche machst. Wie das schonend geht, liest du in meinem Beitrag zur Vorbereitung auf deine Session." },
      { type: "h2", text: "Wann du besser verzichtest" },
      { type: "p", text: "Sag mir vorher Bescheid, wenn einer dieser Punkte auf dich zutrifft. Dann lassen wir Anal-Spiele weg und finden etwas anderes:" },
      {
        type: "ul",
        items: [
          "Hämorrhoiden, Einrisse oder Blutungen am After",
          "Schmerzen im Unterleib, Fieber oder Brennen beim Wasserlassen",
          "eine akute Entzündung der Prostata, denn dann darf sie auf keinen Fall massiert werden",
          "eine Operation oder Erkrankung an Darm oder Prostata, bis dein Arzt es erlaubt",
          "Medikamente, die das Blut verdünnen, ebenfalls erst nach Rücksprache mit deinem Arzt",
        ],
      },
      { type: "h2", text: "Und danach?" },
      { type: "p", text: "Gönn dir Ruhe und trink etwas. Ein leichtes Wundgefühl kann vorkommen und sollte bald nachlassen. Bei starken Schmerzen, Fieber oder einer Blutung, die nicht aufhört, geh bitte sofort zum Arzt. Dir muss dort nichts peinlich sein." },
      { type: "p", text: "Auch der Kopf darf nachkommen. Manche sind danach euphorisch, andere still oder nachdenklich. Dafür nehmen wir uns nach der Session Zeit." },
      { type: "h2", text: "So sprichst du es bei mir an" },
      { type: "p", text: "Schreib es in deine Anfrage, ganz ohne Umwege. Zum Beispiel: „Strapon reizt mich, ich habe damit aber noch keine Erfahrung und möchte es langsam angehen.“ Damit kann ich etwas anfangen. Dein Wunsch ist kein Versprechen. Wenn du an dem Tag merkst, dass es nicht passt, lassen wir es." },
      { type: "p", text: "Eines bleibt dabei immer gleich: Ich führe, und meine Tabus gelten. Geschlechtsverkehr und Intimkontakt bei mir gehören nicht dazu." },
      { type: "quote", text: "Du musst nichts beweisen. Neugier reicht, und das Tempo passt sich dir an." },
    ],
  },
  {
    "slug": "was-mich-als-domina-ausmacht",
    "title": "Was mich von anderen Dominas unterscheidet",
    "eyebrow": "Perspektive",
    "category": "Perspektive",
    "excerpt": "Meine spielerische Art, die Liebe zum Detail, kreative Ideen und ein bayerischer Einschlag – warum eine Session mit mir für mich mehr ist als ein Termin.",
    "date": "2026-11-11",
    "readingMinutes": 5,
    "content": [
      {
        "type": "p",
        "text": "Wenn ich beschreiben soll, was mich von anderen Dominas unterscheidet, ist meine ehrlichste Antwort: meine Art. Ich möchte niemanden vergleichen oder behaupten, dass eine Art zu führen besser ist als eine andere. Jede Domina bringt ihre eigene Persönlichkeit mit. Ich kann dir nur erzählen, was du bei mir erleben kannst."
      },
      {
        "type": "h2",
        "text": "Spielerisch, kreativ und mit Liebe zum Detail"
      },
      {
        "type": "p",
        "text": "Ich liebe es, mich immer wieder kreativ auszutoben. Eine Idee darf wachsen, eine Szene darf sich entwickeln und manchmal sind es gerade die kleinen Details, die aus einem Moment etwas Besonderes machen. Ich denke gern darüber nach, welche Stimmung, welche Worte oder welche kleine Wendung zu dir und zu dem passt, was wir gemeinsam vereinbart haben."
      },
      {
        "type": "p",
        "text": "Meine spielerische Seite gehört genauso zu mir wie mein Blick fürs Detail. Ich mag es, mit Erwartungen zu spielen, dich neugierig zu machen und dich vielleicht auf eine Idee zu bringen, mit der du vorher gar nicht gerechnet hast – immer innerhalb unseres vorher besprochenen Rahmens."
      },
      {
        "type": "h2",
        "text": "Ein bisschen Bayern – und wenn ich will, ganz klare Führung"
      },
      {
        "type": "p",
        "text": "Auch meine bayerische Art darf manchmal mit hineinspielen. Sie macht mich direkt, bodenständig und auf meine Weise herzlich. Doch lass dich davon nicht täuschen: Wenn ich es will, kann ich sehr klar, hart und bestimmend werden. Ich liebe diesen Wechsel – von einem spielerischen oder beinahe vertrauten Moment hinein in eine Führung, bei der du spürst, dass jetzt ich den Ton angebe."
      },
      {
        "type": "p",
        "text": "Welche Seite stärker zum Vorschein kommt, hängt nicht von einer fertigen Schablone ab. Es kommt auf dich, deine Wünsche und die Dynamik an, die wir gemeinsam entstehen lassen. Für mich ist genau das ein großer Teil der Spannung."
      },
      {
        "type": "h2",
        "text": "Mehr als eine Session"
      },
      {
        "type": "p",
        "text": "Mit mir buchst du nicht nur eine Session – du buchst ein Erlebnis. Für mich kann darin eine besondere Art von Wellness liegen: eine bewusste Auszeit vom Alltag, volle Aufmerksamkeit und der Raum, dich auf etwas Neues einzulassen. Nicht, weil alles sanft sein muss, sondern weil du für diesen Moment ganz bei dir und in unserem gemeinsamen Spiel sein darfst."
      },
      {
        "type": "p",
        "text": "Vielleicht entdeckst du dabei eine neue Seite an dir. Vielleicht probierst du eine Fantasie aus, die bisher nur in deinem Kopf existiert hat. Oder du genießt einfach, dich kreativ auszuleben und dich von mir führen zu lassen. Neufindung muss dabei nichts Großes oder Endgültiges bedeuten. Manchmal reicht es, sich selbst für eine Weile anders zu erleben."
      },
      {
        "type": "h2",
        "text": "Was mir dabei wichtig ist"
      },
      {
        "type": "p",
        "text": "Kreativität bedeutet für mich nicht, Grenzen zu übergehen. Wünsche, Tabus und der passende Rahmen gehören für mich immer dazu. Gerade wenn eine Session überraschend, intensiv oder sehr verspielt wird, ist eine klare Basis wichtig. Sie gibt uns die Freiheit, uns innerhalb dessen auszutoben, worauf wir uns verständigt haben."
      },
      {
        "type": "quote",
        "text": "Meine Art ist eine Mischung aus Kreativität, Detailverliebtheit, bayerischer Direktheit und klarer Führung. Mit mir sollst du nicht einfach eine Session abhaken – du sollst ein Erlebnis mitnehmen."
      }
    ]
  },

  {
    "slug": "studio-60-muenchen-warum-ich-es-liebe",
    "title": "Studio 60 in München – warum ich dieses BDSM-Studio so liebe",
    "eyebrow": "Perspektive",
    "category": "Perspektive",
    "excerpt": "Mehr als 500 m², viele eigene Themenwelten und ein eingespielter Ablauf: Ich erzähle, was das Studio 60 für mich so besonders macht – und warum Diskretion dort zum Erlebnis dazugehört.",
    "date": "2026-11-11",
    "readingMinutes": 6,
    "content": [
      {
        "type": "p",
        "text": "Manche Orte fühlen sich einfach richtig an. Das Studio 60 in München ist für mich mehr als nur der Ort, an dem ich meine Termine wahrnehme. Es ist ein Haus mit vielen verschiedenen Facetten, einer besonderen Atmosphäre und erstaunlich vielen Möglichkeiten. Genau diese Mischung liebe ich."
      },
      {
        "type": "h2",
        "text": "Ein Haus – viele eigene Welten"
      },
      {
        "type": "p",
        "text": "Auf über 500 Quadratmetern gibt es mehr als fünfzehn Themenräume und zwei Klinikräume. Jeder Bereich hat seinen eigenen Charakter. So kann die Atmosphäre ganz unterschiedlich sein: kühl und klinisch, dunkel und streng, sinnlich, verspielt oder auf eine bestimmte Fantasie zugeschnitten. Das macht es leichter, den Raum zu finden, der zu einer Session und zu den Menschen darin passt."
      },
      {
        "type": "ul",
        "items": [
          "Klinik 1 / Melkstation: ein medizinisch inspirierter Bereich mit Melkstation und einer klaren, funktionalen Atmosphäre.",
          "Klinik 2 / OP-Klinik: ein eigener OP-Raum für individuell abgesprochene, kontrolliert inszenierte Szenen.",
          "Der frühere dritte Klinikraum ist heute ein normaler Spielraum mit Bett, Dusche und Andreaskreuz.",
          "Latex / Serious Kit: ein Bereich für Latex, technische Ausstattung und intensive, präzise geführte Sessions.",
          "Sissy Bitch: ein Raum für Transformation, feminine Inszenierung und Rollenspiele.",
          "Glashaus: Licht und Transparenz sorgen für eine offene, fast bühnenhafte Wirkung.",
          "Black Blue: dunkle Farben und blaue Akzente geben dem Raum eine konzentrierte, dominante Stimmung.",
          "Purple Room: eine intimere, weichere Atmosphäre mit violetten Akzenten.",
          "My Holy Desire: ein Raum mit besonderer, fast ritueller Wirkung – passend für Fantasien rund um Hingabe und Verehrung.",
          "Red Love: warme rote Akzente schaffen eine sinnliche, intensive Stimmung.",
          "Nasszelle: ein praktischer, gut zu reinigender Bereich für Abläufe, bei denen Wasser und Hygiene wichtig sind.",
          "Dazu kommen Umkleide und WC, Foyer, Eingang, Ladies Room sowie eine Ladies Lounge mit Pantry."
        ]
      },
      {
        "type": "p",
        "text": "Diese Vielfalt ist für mich nicht einfach eine lange Liste von Räumen. Jeder Bereich erzählt eine andere Geschichte und verändert, wie sich eine Session anfühlt. Ich mag, dass man nicht alles in denselben Raum packen muss – die Umgebung kann Teil der Fantasie werden."
      },
      {
        "type": "h2",
        "text": "Diskretion braucht einen guten Ablauf"
      },
      {
        "type": "p",
        "text": "Im Studio gibt es einzelne Zimmer, und an manchen Tagen sind auch mehrere Dominas im Haus. Von außen könnte man denken, dass es dadurch hektisch wird oder man anderen Gästen begegnet. Genau deshalb ist mir unser Ablauf so wichtig. Termine finden nach Absprache statt, und wir haben inzwischen ein wirklich gut eingespieltes System, das die Privatsphäre der Gäste schützt."
      },
      {
        "type": "p",
        "text": "Unser gut eingespieltes System sorgt dafür, dass Gäste einander nicht begegnen und du in Ruhe ankommen, dich zurückziehen und duschen kannst – ohne von anderen Gästen gesehen oder gestört zu werden. Auch beim Empfang und zwischen den einzelnen Abläufen behandeln wir jeden Gast diskret und respektvoll. Für mich gehört das genauso zu einem guten Besuch wie die Ausstattung und die passende Atmosphäre."
      },
      {
        "type": "h2",
        "text": "Warum ich das Studio so liebe"
      },
      {
        "type": "p",
        "text": "Ich liebe die Möglichkeiten, die mir die verschiedenen Räume geben. Ich liebe, dass aus einer Idee nicht automatisch eine Standardszene werden muss, sondern dass wir gemeinsam den passenden Rahmen finden können. Und ich schätze, dass hinter der Größe des Hauses ein durchdachter Ablauf steht – damit sich ein Gast nicht wie einer von vielen fühlt, sondern mit seinen Wünschen und seiner Privatsphäre ernst genommen wird."
      },
      {
        "type": "quote",
        "text": "Für mich ist das Studio 60 ein Ort voller unterschiedlicher Welten – und ein Ort, an dem Diskretion nicht nur versprochen, sondern im Alltag mitgedacht wird."
      }
    ]
  },

  {
    slug: "erstes-mal-domina-ablauf",
    title: "Das erste Mal bei einer Domina – so läuft eine Session wirklich ab",
    eyebrow: "Ratgeber",
    category: "Ratgeber",
    excerpt:
      "Vom ersten Kontakt bis zum Ausklang: Wie eine professionelle BDSM-Session aufgebaut ist, was dich erwartet und wie du dich am besten vorbereitest.",
    date: "2026-07-04",
    readingMinutes: 6,
    content: [
      {
        type: "p",
        text: "Wer zum ersten Mal eine Domina besucht, hat oft mehr Fragen als Fantasien. Das ist gut so. Eine Session ist kein spontaner Rausch, sondern ein sorgfältig vorbereiteter Rahmen — genau dieser Rahmen macht sie sicher, intensiv und unvergesslich.",
      },
      { type: "h2", text: "1. Erstkontakt und Vorgespräch" },
      {
        type: "p",
        text: "Bevor überhaupt ein Termin steht, tauschen wir uns schriftlich aus: über deine Fantasien, deine Grenzen, körperliche Voraussetzungen und deine Erfahrung. Ich frage bewusst nach — nicht aus Neugier, sondern um eine Session zu gestalten, die zu dir passt.",
      },
      { type: "h2", text: "2. Ankunft und Rahmen" },
      {
        type: "p",
        text: "Am Termintag empfange ich dich diskret in meinem Studio. Bevor wir beginnen, klären wir noch einmal Safewords, No-Gos und den groben Ablauf. Du bekommst Zeit, dich zu setzen, umzuziehen und anzukommen — der Übergang vom Alltag in die Session ist Teil des Erlebnisses.",
      },
      { type: "h2", text: "3. Die Session selbst" },
      {
        type: "p",
        text: "Jede Session hat einen Bogen: ein langsamer Einstieg, ein intensiver Höhepunkt, ein bewusster Ausklang. Ich lese permanent deine Reaktionen, dosiere und führe. Du musst nichts leisten — du darfst dich fallen lassen.",
      },
      { type: "h2", text: "4. Aftercare" },
      {
        type: "p",
        text: "Nach jeder Session gibt es Zeit zum Ankommen: Wasser, Ruhe, ein kurzes Gespräch. Gerade nach intensiven Sessions ist Aftercare kein Nice-to-have, sondern essenziell — körperlich wie mental.",
      },
      { type: "h2", text: "Was du mitbringen solltest" },
      {
        type: "ul",
        items: [
          "Ehrlichkeit über Erfahrung, Gesundheit und Erwartungen",
          "Pünktlichkeit und frische Körperhygiene",
          "Das vereinbarte Honorar diskret in einem Umschlag",
          "Offenheit — aber keine überzogenen Drehbücher",
        ],
      },
      {
        type: "quote",
        text: "Die beste Session entsteht nicht aus einem perfekten Plan, sondern aus echter Präsenz — auf beiden Seiten.",
      },
    ],
  },
  {
    slug: "unterschied-domina-vs-escort",
    title: "Domina vs. Escort – warum das nicht dasselbe ist",
    eyebrow: "Perspektive",
    category: "Perspektive",
    excerpt:
      "Beide Berufe werden oft in einen Topf geworfen — inhaltlich haben sie wenig gemeinsam. Ein ehrlicher Blick auf Auftrag, Rahmen und Anspruch.",
    date: "2026-06-18",
    readingMinutes: 5,
    content: [
      {
        type: "p",
        text: "„Machst du auch mehr?“ — eine der häufigsten und gleichzeitig verräterischsten Fragen. Sie zeigt, wie stark Domina-Arbeit noch mit klassischer Escort-Tätigkeit vermischt wird. Dabei sind es zwei sehr unterschiedliche Berufe mit unterschiedlichem Auftrag.",
      },
      { type: "h2", text: "Der Kern des Unterschieds" },
      {
        type: "p",
        text: "Eine Domina bietet BDSM-Sessions an: Machtgefälle, Rollenspiel, Fetisch, kontrollierte Grenzerfahrungen. Ein Escort begleitet in der Regel gesellschaftlich und/oder sexuell. Das eine ist Inszenierung von Kontrolle, das andere ein anderes Dienstleistungsmodell.",
      },
      { type: "h2", text: "Kein Sexualkontakt" },
      {
        type: "p",
        text: "Bei mir gibt es klassisch keinen Geschlechtsverkehr und keine Oralverkehr-Leistungen. Das ist kein Verlust, sondern eine bewusste Definition: Die Session lebt von psychologischer Spannung, Ritual und Fetisch — nicht von schnellem Sex.",
      },
      { type: "h2", text: "Warum die Unterscheidung wichtig ist" },
      {
        type: "ul",
        items: [
          "Sie schützt beide Seiten vor falschen Erwartungen",
          "Sie erlaubt professionelle Spezialisierung — z. B. auf Bondage, Fetisch, Erziehung",
          "Sie macht die Anfrage effizienter: Wer BDSM will, bucht Domina; wer Begleitung will, bucht Escort",
        ],
      },
      {
        type: "quote",
        text: "Ich bin Domina, weil mich die Choreografie von Macht mehr fasziniert als jedes körperliche „mehr“.",
      },
    ],
  },
  {
    slug: "bdsm-lexikon-wichtige-begriffe",
    title: "BDSM-Lexikon: Die wichtigsten Begriffe und ihre Bedeutung",
    eyebrow: "Ratgeber",
    category: "Ratgeber",
    excerpt:
      "Ein übersichtliches Lexikon der wichtigsten BDSM-Begriffe: von Safeword und Aftercare über Bondage, Impact Play und Rollen bis zu Praktiken wie Shibari, CBT oder Findom.",
    date: "2026-07-17",
    readingMinutes: 8,
    content: [
      {
        type: "p",
        text: "BDSM hat eine eigene Sprache. Wer neu ist oder eine Anfrage schreibt, stößt schnell auf Begriffe, die nicht selbsterklärend sind. Dieses Lexikon erklärt die wichtigsten Wörter kurz, klar und aus der Perspektive einer professionellen Session.",
      },
      { type: "h2", text: "Grundbegriffe" },
      {
        type: "dl",
        items: [
          {
            term: "BDSM",
            definition:
              "Oberbegriff für Bondage & Discipline, Dominance & Submission, Sadism & Masochism. Beschreibt konsensuale Praktiken mit Machtgefälle, Schmerz, Fesselung oder Fetisch.",
          },
          {
            term: "Safeword",
            definition:
              "Ein vereinbartes Wort oder Signal, das die Session sofort unterbricht oder verlangsamt. Klassisch: Rot = Stop, Gelb = Pause/Check-in, Grün = Weiter.",
          },
          {
            term: "Hard Limit",
            definition: "Eine absolute Grenze, die nie überschritten wird. Respekt davor ist Pflicht und Vertrauensbasis.",
          },
          {
            term: "Soft Limit",
            definition: "Eine vorsichtige Grenze, die unter bestimmten Bedingungen, nach Absprache und in kleinen Schritten ausgetestet werden kann.",
          },
          {
            term: "Aftercare",
            definition:
              "Die Betreuung nach einer Session: Ruhe, Wasser, Wärme, Gespräch. Stabilisiert körperlich und mental und ist besonders nach intensiven Spielen essenziell.",
          },
          {
            term: "SSC",
            definition: "Safe, Sane, Consensual — ein Leitsatz für sichere, vernünftige und einvernehmliche BDSM-Praxis.",
          },
          {
            term: "RACK",
            definition:
              "Risk-Aware Consensual Kink: betont, dass manche Praktiken inhärente Risiken haben, die im Vorfeld bewusst besprochen und akzeptiert werden.",
          },
          {
            term: "Consent / Einverständnis",
            definition:
              "Freiwillige, informierte und jederzeit widerrufliche Zustimmung zu allem, was in der Session passiert. Ohne Consent kein BDSM.",
          },
        ],
      },
      { type: "h2", text: "Rollen und Beziehungsformen" },
      {
        type: "dl",
        items: [
          {
            term: "Domina / Mistress",
            definition: "Die führende, herrschende Person in einer Session. Sie bestimmt Rahmen, Ablauf und Intensität innerhalb der vereinbarten Grenzen.",
          },
          {
            term: "Sub",
            definition: "Submissive: die unterwerfende Person, die Kontrolle abgibt und sich dem Spiel und der Führung übergibt.",
          },
          {
            term: "Sklave / Slave",
            definition: "Eine intensive Form der Submission, oft mit Elementen von Ownership, Dienstbarkeit oder langfristiger Hingabe.",
          },
          {
            term: "Switch",
            definition: "Jemand, der je nach Stimmung, Partner oder Setting die dominante oder submissive Rolle einnimmt.",
          },
          {
            term: "Top / Bottom",
            definition: "Top führt die Handlung aus, Bottom empfängt sie. Nicht identisch mit Dom/sub — es beschreibt eher die aktive und passive Rolle in einer Szene.",
          },
          {
            term: "TPE",
            definition:
              "Total Power Exchange: eine sehr intensive Form der Machtübergabe, oft außerhalb einzelner Sessions. In professionellen Settings meist nur als Rollenspiel-Element.",
          },
        ],
      },
      { type: "h2", text: "Praktiken" },
      {
        type: "dl",
        items: [
          {
            term: "Bondage",
            definition: "Das Fesseln des Körpers mit Seil, Leder, Handschellen, Tape oder anderen Materialien. Ziel ist Immobilisierung, Ästhetik oder psychologische Übergebenheit.",
          },
          {
            term: "Shibari / Kinbaku",
            definition: "Japanische Seilbondage mit ästhetischem und oft meditativem Anspruch. Manche Muster sind rein dekorativ, andere dienen der Immobilisierung.",
          },
          {
            term: "Impact Play",
            definition: "Alle Praktiken mit gezielten Schlägen: Spanking, Flogging, Caning, Paddeln. Die Intensität reicht von sanft bis sehr stark.",
          },
          {
            term: "Flogging",
            definition: "Schläge mit einem Flogger — einem Griff mit mehreren Leder- oder Gummi-Riemen. Kann sanft massierend oder intensiv stechend sein.",
          },
          {
            term: "Spanking",
            definition: "Schlagen mit der Hand auf Gesäß oder Oberschenkel. Oft ein sanfter Einstieg in das Impact Play.",
          },
          {
            term: "Caning",
            definition: "Schläge mit einem Stock oder Rohrstock. Sehr präzise und intensiv, daher nur für erfahrene Spielpartner geeignet.",
          },
          {
            term: "CBT",
            definition:
              "Cock and Ball Torture: gezielte, kontrollierte Schmerz- oder Druckreize am männlichen Genitalbereich. Erfordert Erfahrung und Vertrauen.",
          },
          {
            term: "Wax Play",
            definition: "Das Tropfen von Kerzenwachs auf die Haut. Spezielle BDSM-Kerzen brennen niedriger und sind sicherer als Haushaltskerzen.",
          },
          {
            term: "Sensation Play",
            definition: "Spiel mit verschiedenen Reizen: Federn, Eis, Pinsel, Knete, Wachs, Strom oder Texturen. Oft ohne Schmerz, dafür sehr intensiv.",
          },
          {
            term: "Breath Play",
            definition: "Kontrolle über Atmung oder Sauerstoffzufuhr. Hochriskant und daher in professionellen Sessions meist nur simuliert oder als psychologisches Element.",
          },
          {
            term: "Electroplay",
            definition: "Reize durch elektrischen Strom, z. B. mit Violet Wand oder TENS-Geräten. Kann kribbelnd, durchdringend oder schmerzhaft sein.",
          },
          {
            term: "Medical Play",
            definition: "Rollenspiele oder Praktiken im ärztlichen Kontext: Untersuchung, Katheter, Spekulum, Nadeln. Erfordert Hygiene und Fachwissen.",
          },
          {
            term: "Roleplay",
            definition: "Inszenierte Rollen wie Lehrer/in und Schüler/in, Chef/in und Mitarbeiter/in, Wärter/in und Häftling. Dient der psychologischen Spannung.",
          },
          {
            term: "Pet Play",
            definition: "Das Einnehmen einer Tierrolle wie Hund, Katze oder Pony. Oft mit entsprechenden Accessoires, Training und Kommunikation auf Tierlautbasis.",
          },
          {
            term: "Humiliation",
            definition: "Erniedrigung durch Worte, Aufgaben oder Situationen. Muss vorher genau besprochen werden, da sie sehr individuelle Trigger hat.",
          },
          {
            term: "Degradation",
            definition: "Intensivere Form der Erniedrigung, bei der jemand bewusst als Objekt, Tier oder minderwertig behandelt wird. Nur mit klaren Limits.",
          },
          {
            term: "Worship",
            definition: "Anbetung bestimmter Körperteile, Kleidungsstücke oder der ganzen Person — z. B. Fuß-, Schuh- oder Stiefelanbetung.",
          },
          {
            term: "Tease and Denial",
            definition: "Aufreizen und Verweigern: Erregung wird erzeugt, aber nicht zum Höhepunkt geführt. Spiel mit Kontrolle und Frustration.",
          },
          {
            term: "Orgasm Control",
            definition: "Kontrolle über den Orgasmus: erlauben, verweigern, erzwingen oder ruinieren. Erfordert genaues Lesen des Körpers.",
          },
          {
            term: "Chastity",
            definition: "Keuschheit durch ein Schlossgerät am Genitalbereich. Die Domina hält den Schlüssel — physisch oder symbolisch.",
          },
          {
            term: "Pegging",
            definition: "Anale Penetration des Bottom durch die Top mit einem Strap-on. Kann für alle Geschlechter sehr intensiv sein.",
          },
          {
            term: "Strap-on",
            definition: "Ein Umschnalldildo, das am Körper getragen wird. Wird für Pegging, Deepthroat-Training oder symbolische Dominanz genutzt.",
          },
          {
            term: "Feminization / Sissy Training",
            definition: "Das (vorübergehende) Verwandeln eines Mannes in eine feminine Rolle durch Kleidung, Make-up, Verhalten und Aufgaben.",
          },
          {
            term: "Findom",
            definition:
              "Financial Domination: Machtausübung durch Geld, Tribute oder Geschenke. In meinen Sessions nur nach klarer Absprache und innerhalb vereinbarter Grenzen.",
          },
        ],
      },
      { type: "h2", text: "Zustände während und nach der Session" },
      {
        type: "dl",
        items: [
          {
            term: "Subspace",
            definition: "Ein tranceartiger, oft euphorischer Zustand durch Endorphine und Adrenalin. Der Sub fühlt sich schwebend, entspannt oder emotional offen.",
          },
          {
            term: "Domspace / Topspace",
            definition: "Der fokussierte, manchmal fast meditative Zustand der führenden Person, in dem Intuition, Kontrolle und Präsenz verschmelzen.",
          },
          {
            term: "Sub Drop / Top Drop",
            definition: "Emotionales oder körperliches Tief nach einer Session, wenn Hormone absinken. Gute Aftercare und ein Check-in am nächsten Tag helfen dagegen.",
          },
        ],
      },
      {
        type: "p",
        text: "Dieses Lexikon ist ein Ausgangspunkt, keine vollständige Liste. In einer echten Session werden alle Begriffe, die für dich relevant sind, vorher besprochen — individuell, ehrlich und auf Augenhöhe.",
      },
    ],
  },
  {
    slug: "klinik-fetisch-mehr-als-nadeln",
    title: "Klinik-Fetisch: Mehr als Nadeln und Katheter",
    eyebrow: "Perspektive",
    category: "Perspektive",
    excerpt:
      "Mein erstes Hineinschnuppern in Klinik-Play hat mir gezeigt, wie vielfältig dieses Feld ist — und dass es nicht immer um Nadeln oder Schmerzen gehen muss.",
    date: "2026-11-10",
    readingMinutes: 7,
    content: [
      {
        type: "p",
        text: "Vor Kurzem durfte ich zum ersten Mal in das Thema Klinik hineinschnuppern. Ich hatte vorher natürlich bestimmte Bilder im Kopf: Nadeln, Katheter, Schmerzen. Doch schon bei diesem ersten Einblick wurde mir klar, wie viel mehr dahintersteckt. Klinik-Play kann sehr körperlich sein — es kann aber genauso von Atmosphäre, Rollen und der Spannung einer Untersuchung leben.",
      },
      { type: "h2", text: "Klinik ist nicht automatisch Nadel und Schmerz" },
      {
        type: "p",
        text: "Für manche ist gerade der Schmerzreiz mit Nadeln Teil des Fetischs. Andere reizt vor allem das Rollenspiel: Man kommt in eine Praxis, wird empfangen, befragt und untersucht. Vielleicht hörst du das Klicken von Instrumenten, spürst kühle Handschuhe oder ein Stethoskop auf der Haut. Vielleicht geht es um einen Check-up, die Frage, ob dein Herz in Ordnung ist, oder um das Gefühl, dich einer Untersuchung anzuvertrauen. Das kann intensiv sein, auch ohne dass eine Nadel ins Spiel kommt.",
      },
      {
        type: "p",
        text: "Mich hat überrascht, wie viel Spannung in den kleinen Momenten liegen kann: in der ruhigen, bestimmten Stimme, in einer Anweisung, im Warten auf den nächsten Schritt. Die Rolle schafft einen Rahmen, in dem jemand die Führung übernimmt und der andere sich untersuchen lässt. Für manche ist genau diese Mischung aus Vertrauen, Kontrolle und Verletzlichkeit der eigentliche Reiz.",
      },
      {
        type: "quote",
        text: "Klinik-Play beginnt nicht erst mit einem Instrument. Manchmal reicht schon die Frage: „Ist dein Herz in Ordnung?“",
      },
      { type: "h2", text: "Welche Facetten kann Klinik-Play haben?" },
      {
        type: "p",
        text: "Der Begriff umfasst unterschiedliche Fantasien und Spielweisen. Was davon passt, ist sehr persönlich — und nicht jede Domina bietet jede Variante an. Hier ein paar Beispiele, damit du eine Vorstellung von der Bandbreite bekommst:",
      },
      {
        type: "ul",
        items: [
          "Arzt-Patient-Rollenspiel: Ankommen, Fragen beantworten, eine Untersuchung und ein inszenierter Befund.",
          "Check-up-Szenen: Stethoskop, Puls, Blutdruck oder Temperatur als Teil der Atmosphäre und des Rollenspiels.",
          "Untersuchung und Abtasten: ein vereinbarter, respektvoller Check bestimmter Körperbereiche — innerhalb klarer Grenzen.",
          "Klinik-Atmosphäre: Kittel, Handschuhe, ruhige Abläufe, medizinische Sprache und das Gefühl, in einer Praxis zu sein.",
          "Sensorisches Spiel: etwa der Kontrast von kühlen Instrumenten, Berührung und Erwartung.",
          "Machtgefälle und Ausgeliefertsein: klare Anweisungen, eine festgelegte Rolle oder eine vereinbarte Begrenzung der Bewegungsfreiheit.",
          "Schmerz- und Nadelfetisch: von der Fantasie und dem Anblick bis zu speziell vereinbarten Praktiken. Das ist nicht automatisch Teil jeder Klinik-Session.",
          "Katheter- oder andere invasive Szenarien: eine besonders spezialisierte und risikoreiche Facette, die keine spontane Spielidee und nichts für Selbstversuche ist.",
        ],
      },
      { type: "h2", text: "Fantasie, Rollenspiel und echte Medizin" },
      {
        type: "p",
        text: "Ein wichtiger Unterschied: Eine gespielte Untersuchung ist keine medizinische Diagnose oder Behandlung. Viele Szenen lassen sich als Rollenspiel oder mit dafür gedachten Requisiten gestalten. Alles, was tatsächlich in den Körper eingreift — zum Beispiel echte Nadeln oder Katheter — bringt besondere Risiken mit sich und gehört ausschließlich in fachkundige Hände. Darüber gibt es keine spontane Überraschung: Grenzen, Einverständnis und der genaue Rahmen müssen vorher klar besprochen sein.",
      },
      {
        type: "p",
        text: "Auch innerhalb einer Fantasie bleibt ein Nein jederzeit ein Nein. Vorher sollten Wünsche, No-Gos, gesundheitliche Einschränkungen und ein klares Stoppsignal besprochen werden. Eine gute Szene lebt nicht davon, Grenzen zu erraten, sondern davon, dass beide Seiten wissen, worauf sie sich einlassen.",
      },
      { type: "h2", text: "Mein persönlicher Anfang" },
      {
        type: "p",
        text: "Ich stehe bei diesem Thema noch ganz am Anfang — und genau das macht es gerade so spannend. Mein erster Einblick hat meine Neugier geweckt und mir gezeigt, dass ich Klinik nicht vorschnell auf Nadeln und Schmerzen reduzieren möchte. Ich möchte mehr darüber lernen und würde sehr gern eine fundierte Ausbildung in diesem Bereich machen.",
      },
      {
        type: "p",
        text: "Mein Tipp an dich: Schreib Klinik nicht sofort ab, nur weil du dabei zuerst an Nadeln, Katheter oder Schmerz denkst. Vielleicht spricht dich das Rollenspiel an, vielleicht die Atmosphäre einer Untersuchung oder einfach die Rolle, dich für einen Moment in erfahrene Hände zu begeben. Manchmal lohnt es sich, vorsichtig hineinzuschnuppern — mit klarer Absprache und in einem Rahmen, der sich für alle gut anfühlt.",
      },
      {
        type: "quote",
        text: "Man muss nicht schon genau wissen, was einen reizt. Neugier und ein ehrliches Gespräch sind ein guter Anfang.",
      },
    ],
  },
];

export function getPostBySlug(slug: string, scheduled: JournalPost[] = []): JournalPost | undefined {
  return [...journalPosts, ...scheduled].find((p) => p.slug === slug);
}

export function getSortedPosts(scheduled: JournalPost[] = []): JournalPost[] {
  return [...journalPosts, ...scheduled].sort((a, b) => b.date.localeCompare(a.date));
}
