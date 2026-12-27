// Themen-Seiten für Google (SEO). Jede Seite hat eigenen Titel, eigene
// Beschreibung, echten Text und Links zu den passenden Unterseiten.
// Neue Seite: hier einen Eintrag ergänzen, eine Route-Datei in src/routes
// anlegen und den Pfad in src/routes/sitemap[.]xml.ts eintragen.

export const SITE_URL = "https://lady-vanillaice.com";

export type SeoLink = { to: string; label: string; text: string };

export type SeoGroup = "studio" | "online" | "anreise";

export const SEO_GROUP_LABELS: Record<SeoGroup, { title: string; text: string }> = {
  studio: { title: "Sessions in München", text: "Persönliche Termine in meinem Studio in München und Umgebung." },
  online: { title: "Online – von überall", text: "Angebote, für die du nicht nach München kommen musst." },
  anreise: { title: "Anreise nach München", text: "Für Gäste, die zu einer Session nach München kommen." },
};

export type SeoLandingPage = {
  path: string;
  group: SeoGroup;
  /** im Footer zeigen */
  footer?: boolean;
  /** Text im Browser-Tab und bei Google (max. ca. 60 Zeichen) */
  title: string;
  /** Text unter dem Link bei Google (max. ca. 155 Zeichen, nichts Explizites) */
  description: string;
  /** Kurzname für Brotkrumen und Footer */
  shortName: string;
  eyebrow: string;
  h1: string;
  intro: string;
  sections: { h2: string; paragraphs: string[]; bullets?: string[] }[];
  faq: { q: string; a: string }[];
  related: SeoLink[];
};

const LINK = {
  leistungen: { to: "/leistungen", label: "Leistungen", text: "Alle Spielwelten, Praktiken und Tabus im Überblick." },
  preise: { to: "/preise", label: "Preise", text: "Konditionen für 60, 90 und 120 Minuten." },
  kalender: { to: "/kalender", label: "Kalender", text: "Freie Termine in München und Umgebung ansehen." },
  buchung: { to: "/buchung", label: "Termin anfragen", text: "Diskret und unverbindlich anfragen." },
  faq: { to: "/faq", label: "FAQ", text: "Antworten zu Ablauf, Anzahlung und Diskretion." },
  ueberMich: { to: "/ueber-mich", label: "Über mich", text: "Wer ich bin und wie ich arbeite." },
  erfahrungen: { to: "/erfahrungsberichte", label: "Erfahrungsberichte", text: "Was Gäste über ihre Session erzählen." },
  duo: { to: "/duo-sessions", label: "Duo Sessions", text: "Doppelte Kontrolle mit einer zweiten Domina." },
  vorbereitung: { to: "/vorbereitung", label: "Vorbereitung", text: "Nachrichten und Aufgaben bis zu deinem Termin." },
  langzeit: { to: "/langzeiterziehung", label: "Langzeiterziehung", text: "Regeln, Aufgaben und Meldungen über Wochen." },
  cam: { to: "/cam", label: "Cam-Sessions", text: "Erziehung per Cam, ortsunabhängig." },
  custom: { to: "/custom", label: "Custom Content", text: "Bilder und Videos nur für dich." },
  online: { to: "/online", label: "Online", text: "BestFans, Clips4Sale, Shop und Telegram." },
  ratgeber: { to: "/journal/erstes-mal-domina-ablauf", label: "Ratgeber: Das erste Mal", text: "So läuft eine erste Domina-Session ab." },
  lexikon: { to: "/journal/bdsm-lexikon-wichtige-begriffe", label: "BDSM-Lexikon", text: "Die wichtigsten Begriffe einfach erklärt." },
  dominaMuenchen: { to: "/domina-muenchen", label: "Domina in München", text: "Persönliche Sessions in München und Umgebung." },
  bdsmMuenchen: { to: "/bdsm-muenchen", label: "BDSM in München", text: "Kontrolle, Disziplin und Kopfkino mit klaren Regeln." },
  anfaenger: { to: "/domina-fuer-anfaenger", label: "Domina für Anfänger", text: "Deine erste Session, ruhig und sicher geführt." },
  fetisch: { to: "/fetisch-domina-muenchen", label: "Fetisch in München", text: "Nylon, Latex, Leder, Füße und Rollenspiele." },
  erziehung: { to: "/femdom-erziehung", label: "Femdom-Erziehung", text: "Disziplin, Keuschhaltung und Slave Training." },
  onlineDomina: { to: "/online-domina", label: "Online-Domina", text: "Cam, Langzeiterziehung und Custom Content." },
  camDomina: { to: "/cam-domina", label: "Cam-Domina", text: "Live per Video geführt, egal wo du wohnst." },
  onlineErziehung: { to: "/online-erziehung", label: "Online-Erziehung", text: "Meldungen, Aufgaben und Regeln im Alltag." },
  customClips: { to: "/custom-clips", label: "Custom Clips", text: "Deine Fantasie als Clip, nur für dich." },
  clips: { to: "/domina-clips", label: "Domina-Clips", text: "Videos auf BestFans, Clips4Sale und im Shop." },
  waesche: { to: "/getragene-nylons", label: "Getragene Nylons", text: "Getragen, eingeschweißt, diskret verschickt." },
  getrageneWaesche: { to: "/getragene-waesche", label: "Getragene Wäsche anfragen", text: "Zum Anfrageformular." },
  studio: { to: "/domina-studio-muenchen", label: "Studio München", text: "Studiotage, Ablauf und freie Termine." },
  nuernberg: { to: "/domina-nuernberg", label: "Gäste aus Nürnberg", text: "In rund einer Stunde mit dem ICE in München." },
  oesterreich: { to: "/domina-oesterreich", label: "Gäste aus Österreich", text: "Anreise aus Salzburg, Innsbruck, Linz oder Wien." },
  kurzfristig: { to: "/kurzfristige-domina-termine", label: "Kurzfristige Termine", text: "Heute oder diese Woche noch frei?" },
  keuschhaltung: { to: "/keuschhaltung-domina", label: "Keuschhaltung", text: "Kontrolle über Tage und Wochen." },
  keyholding: { to: "/keyholding", label: "Chastity Keyholding", text: "Du trägst den Käfig, ich habe den Schlüssel." },
  flughafen: { to: "/domina-freising-erding", label: "Vom Flughafen", text: "Aus Freising, Erding oder auf Durchreise." },
  augsburg: { to: "/domina-augsburg", label: "Gäste aus Augsburg", text: "In 30 bis 45 Minuten in München." },
  salzburg: { to: "/domina-salzburg", label: "Gäste aus Salzburg", text: "Rund 1,5 Stunden bis München." },
  innsbruck: { to: "/domina-innsbruck", label: "Gäste aus Innsbruck", text: "Knapp zwei Stunden durchs Inntal." },
  wien: { to: "/domina-wien", label: "Gäste aus Wien", text: "Mit dem Railjet in rund vier Stunden." },
  themen: { to: "/themen", label: "Alle Themen", text: "Alle Seiten im Überblick." },
} satisfies Record<string, SeoLink>;

const FAQ_DISKRETION = {
  q: "Wie diskret ist eine Anfrage?",
  a: "Alles, was du mir schreibst, behandle ich vertraulich. Deine Daten nutze ich nur für die Terminabsprache und gebe sie niemals weiter.",
};
const FAQ_ANZAHLUNG = {
  q: "Wie wird ein Termin verbindlich?",
  a: "Nach meiner Bestätigung zahlst du 50 % Anzahlung per PayPal oder Überweisung. Mit dem Eingang ist dein Termin fest. Den Rest zahlst du vor Beginn der Session in bar.",
};

type CityInput = {
  path: string;
  name: string;
  /** z. B. "dem Allgäu" (Standard: name) */
  aus?: string;
  /** z. B. "ins Allgäu" (Standard: "nach " + name) */
  nach?: string;
  /** z. B. "im Allgäu" (Standard: "in " + name) */
  in?: string;
  eyebrow: string;
  description: string;
  intro: string;
  anreise: string[];
  tipp: { h2: string; text: string };
  faq: { q: string; a: string };
  related?: SeoLink[];
};

function cityPage(c: CityInput): SeoLandingPage {
  const aus = c.aus ?? c.name;
  const nach = c.nach ?? `nach ${c.name}`;
  const inOrt = c.in ?? `in ${c.name}`;
  return {
    path: c.path,
    group: "anreise",
    title: `Domina für Gäste aus ${aus} – Sessions in München`,
    description: c.description,
    shortName: `Gäste aus ${aus}`,
    eyebrow: c.eyebrow,
    h1: `Domina für Gäste aus ${aus}`,
    intro: c.intro,
    sections: [
      { h2: `Anreise aus ${aus} nach München`, paragraphs: c.anreise },
      { h2: c.tipp.h2, paragraphs: [c.tipp.text] },
      {
        h2: "Wenn du nicht anreisen willst",
        paragraphs: [
          `Auch ${inOrt} kannst du mich erleben, ganz ohne Fahrt: mit Cam-Sessions, Online-Erziehung, Custom Clips oder meinen Videos auf BestFans und Clips4Sale.`,
        ],
      },
    ],
    faq: [
      {
        q: `Kommst du auch ${nach}?`,
        a: `Nein, Sessions biete ich aktuell nur in München und Umgebung an. Online-Angebote kannst du aber auch ${inOrt} nutzen.`,
      },
      c.faq,
      FAQ_DISKRETION,
    ],
    related: c.related ?? [LINK.kalender, LINK.studio, LINK.preise, LINK.onlineErziehung, LINK.camDomina, LINK.buchung],
  };
}

const cityPages = {
  augsburg: cityPage({
    path: "/domina-augsburg",
    name: "Augsburg",
    eyebrow: "Anreise aus Augsburg",
    description:
      "Aus Augsburg zur Domina nach München: In rund 30 bis 45 Minuten bist du bei Lady Vanilla Ice. Diskrete Sessions mit Vorgespräch, Termine im Online-Kalender.",
    intro:
      "Augsburg und München liegen so nah beieinander, dass eine Session bei mir fast ein Abstecher nach Feierabend ist. Trotzdem weit genug weg, dass dich niemand kennt.",
    anreise: [
      "Mit dem Zug bist du je nach Verbindung in 30 bis 45 Minuten am Münchner Hauptbahnhof, mit dem Auto über die A8 in etwa 45 Minuten.",
      "Dadurch passen auch kürzere Sessions von 60 Minuten gut in einen normalen Abend.",
    ],
    tipp: {
      h2: "Spontan aus Augsburg",
      text: "Weil die Anfahrt so kurz ist, lohnt sich ein Blick auf meine kurzfristig freien Termine. Wenn heute oder diese Woche etwas frei wird, siehst du es auf der Startseite und im Kalender.",
    },
    faq: {
      q: "Lohnt sich eine kurze Session, wenn ich aus Augsburg komme?",
      a: "Ja. Die Anfahrt ist kurz, deshalb wählen viele Gäste aus Augsburg auch 60 Minuten.",
    },
    related: [LINK.kurzfristig, LINK.kalender, LINK.studio, LINK.anfaenger, LINK.preise, LINK.buchung],
  }),

  ingolstadt: cityPage({
    path: "/domina-ingolstadt",
    name: "Ingolstadt",
    eyebrow: "Anreise aus Ingolstadt",
    description:
      "Aus Ingolstadt zur Domina nach München: mit dem ICE in rund 40 Minuten bei Lady Vanilla Ice. Diskrete Sessions, freie Termine im Online-Kalender.",
    intro:
      "Von Ingolstadt aus ist München mit dem Zug schneller erreicht als manche Ecke innerhalb der Stadt. Ideal, wenn du Abstand zu deinem Alltag suchst.",
    anreise: [
      "Der ICE braucht von Ingolstadt nach München etwa 40 Minuten. Mit dem Auto über die A9 bist du in rund einer Stunde da, je nach Verkehr.",
      "Plane bei der Anfahrt mit dem Auto etwas Puffer ein, die A9 ist zu Stoßzeiten oft voll.",
    ],
    tipp: {
      h2: "Nach der Arbeit zu mir",
      text: "Viele Gäste aus Ingolstadt verbinden eine Session mit dem Feierabend. Schau im Kalender nach Abendterminen und frag rechtzeitig an.",
    },
    faq: {
      q: "Wie komme ich am besten aus Ingolstadt?",
      a: "Am entspanntesten mit dem ICE in rund 40 Minuten. Mit dem Auto über die A9 dauert es etwa eine Stunde.",
    },
  }),

  regensburg: cityPage({
    path: "/domina-regensburg",
    name: "Regensburg",
    eyebrow: "Anreise aus Regensburg",
    description:
      "Aus Regensburg und der Oberpfalz zur Domina nach München: in rund 1,5 Stunden bei Lady Vanilla Ice. Sessions mit Vorgespräch, ganz diskret.",
    intro:
      "Aus Regensburg und der Oberpfalz kommen immer wieder Gäste zu mir. Die Fahrt nach München ist lang genug, um den Kopf frei zu bekommen, und kurz genug für einen Tagesausflug.",
    anreise: [
      "Mit dem Zug bist du in etwa eineinhalb Stunden in München, mit dem Auto ungefähr genauso lang.",
      "Weil du ein Stück fährst, lohnt sich für viele eine Session von 90 Minuten. Dann bleibt genug Zeit für Vorgespräch, Session und Nachklang.",
    ],
    tipp: {
      h2: "Einstimmen auf der Fahrt",
      text: "Mit der Vorbereitung bekommst du bis zum Termin Nachrichten und kleine Aufgaben von mir. So beginnt deine Session schon, bevor du in den Zug steigst.",
    },
    faq: {
      q: "Welche Dauer passt bei der Anreise aus Regensburg?",
      a: "Viele Gäste wählen 90 oder 120 Minuten, damit sich die Fahrt richtig lohnt.",
    },
    related: [LINK.vorbereitung, LINK.kalender, LINK.studio, LINK.preise, LINK.onlineErziehung, LINK.buchung],
  }),

  landshut: cityPage({
    path: "/domina-landshut",
    name: "Landshut",
    eyebrow: "Anreise aus Landshut",
    description:
      "Aus Landshut und Niederbayern zur Domina nach München: in rund einer Stunde bei Lady Vanilla Ice. Sessions nach Vereinbarung, ganz diskret.",
    intro:
      "Niederbayern ist nicht weit. Aus Landshut bist du in etwa einer Stunde bei mir in München, mit dem Zug oder über die A92.",
    anreise: [
      "Der Zug von Landshut nach München braucht je nach Verbindung 45 bis 60 Minuten. Mit dem Auto bist du über die A92 in rund einer Stunde da.",
      "Die Strecke führt am Flughafen vorbei. Wer ohnehin dort zu tun hat, kann einen Termin gut damit verbinden.",
    ],
    tipp: {
      h2: "Dein Abstand zum Alltag",
      text: "In einer Kleinstadt kennt man sich. Eine Session in München gibt dir den Abstand, den du brauchst. Was du mir anvertraust, bleibt bei mir.",
    },
    faq: {
      q: "Wie lange brauche ich von Landshut?",
      a: "Etwa eine Stunde, mit dem Zug oder dem Auto über die A92.",
    },
  }),

  rosenheim: cityPage({
    path: "/domina-rosenheim",
    name: "Rosenheim",
    eyebrow: "Anreise aus Rosenheim",
    description:
      "Aus Rosenheim und dem Chiemgau zur Domina nach München: in rund einer Stunde bei Lady Vanilla Ice. Persönliche Sessions, freie Termine online.",
    intro:
      "Rosenheim, Chiemsee, Inntal: Aus dem Südosten Bayerns ist München schnell erreicht. Ich freue mich über jeden Gast, der den Weg zu mir findet.",
    anreise: [
      "Mit dem Zug bist du von Rosenheim in 35 bis 60 Minuten in München. Mit dem Auto über die A8 rechnest du mit etwa einer Stunde, am Wochenende oft mehr.",
      "Auch aus dem Chiemgau und aus Kufstein ist die Anreise gut machbar.",
    ],
    tipp: {
      h2: "Wochentags entspannter",
      text: "Die A8 ist an Wochenenden und in den Ferien oft voll. Wenn du mit dem Auto kommst, sind Termine unter der Woche meist entspannter. Freie Zeiten siehst du im Kalender.",
    },
    faq: {
      q: "Lieber Zug oder Auto aus Rosenheim?",
      a: "Der Zug ist meist schneller und stressfreier. Mit dem Auto plane am Wochenende Stau auf der A8 ein.",
    },
  }),

  flughafen: cityPage({
    path: "/domina-freising-erding",
    name: "Freising & Erding",
    nach: "nach Freising oder Erding",
    in: "in Freising oder Erding",
    eyebrow: "Anreise vom Flughafen",
    description:
      "Aus Freising, Erding oder direkt vom Flughafen München zur Domina: Lady Vanilla Ice ist mit der S-Bahn gut erreichbar. Ideal auch für Geschäftsreisende.",
    intro:
      "Du wohnst in Freising oder Erding, oder du landest nur kurz in München? Dann ist eine Session bei mir näher, als du denkst.",
    anreise: [
      "Vom Flughafen fährt die S-Bahn in rund 40 Minuten in die Münchner Innenstadt. Aus Freising und Erding geht es mit S-Bahn oder Regionalzug ähnlich schnell.",
      "Gerade für Geschäftsreisende mit Aufenthalt in München ist das eine diskrete Gelegenheit, abseits von Hotel und Meetings.",
    ],
    tipp: {
      h2: "Für Geschäftsreisende",
      text: "Wenn du nur ein paar Tage in München bist, frag möglichst früh an und nenne mir deine freien Zeitfenster. Dann finden wir eher einen passenden Termin.",
    },
    faq: {
      q: "Ich bin nur auf Durchreise. Geht das kurzfristig?",
      a: "Manchmal. Schau auf der Startseite und im Kalender nach kurzfristig freien Terminen und schreib mir mit deinen Zeitfenstern.",
    },
    related: [LINK.kurzfristig, LINK.kalender, LINK.studio, LINK.preise, LINK.dominaMuenchen, LINK.buchung],
  }),

  garmisch: cityPage({
    path: "/domina-garmisch-oberland",
    name: "Garmisch & Oberland",
    aus: "Garmisch und dem Oberland",
    nach: "ins Oberland",
    in: "im Oberland",
    eyebrow: "Anreise aus dem Oberland",
    description:
      "Aus Garmisch-Partenkirchen, Starnberg oder dem Oberland zur Domina nach München: in rund einer Stunde bei Lady Vanilla Ice. Diskret und persönlich.",
    intro:
      "Aus den Bergen in die Stadt: Gäste aus Garmisch-Partenkirchen, Starnberg, Weilheim oder Bad Tölz sind in etwa einer Stunde bei mir.",
    anreise: [
      "Von Garmisch-Partenkirchen fährt der Zug in rund 80 Minuten nach München, mit dem Auto über die A95 bist du ähnlich schnell. Aus Starnberg sind es nur etwa 30 Minuten mit der S-Bahn.",
      "Auch Urlauber, die ein paar Tage im Oberland verbringen, kommen gern für eine Session nach München.",
    ],
    tipp: {
      h2: "Im Urlaub in Bayern?",
      text: "Wenn du deinen Urlaub im Oberland verbringst, kannst du einen Tag in München einplanen. Frag am besten schon vor deiner Reise an, damit wir einen Termin finden.",
    },
    faq: {
      q: "Ich mache Urlaub in Garmisch. Kann ich vorher buchen?",
      a: "Ja, gern. Frag einige Tage vorher an und nenne mir, an welchen Tagen du nach München kommen kannst.",
    },
  }),

  allgaeu: cityPage({
    path: "/domina-allgaeu",
    name: "Allgäu",
    aus: "dem Allgäu",
    nach: "ins Allgäu",
    in: "im Allgäu",
    eyebrow: "Anreise aus dem Allgäu",
    description:
      "Aus Kempten, Kaufbeuren, Memmingen oder dem Allgäu zur Domina nach München: in rund 1,5 bis 2 Stunden bei Lady Vanilla Ice. Sessions nach Vereinbarung.",
    intro:
      "Kempten, Kaufbeuren, Memmingen, Füssen: Aus dem Allgäu ist München eine kleine Reise, und genau das macht die Session zu etwas Besonderem.",
    anreise: [
      "Mit dem Auto bist du über die A96 in etwa eineinhalb Stunden in München, mit dem Zug von Kempten in rund zwei Stunden. Aus Memmingen ist es meist etwas schneller.",
      "Bei dieser Strecke lohnt sich eine längere Session, damit Fahrt und Erlebnis in gutem Verhältnis stehen.",
    ],
    tipp: {
      h2: "Einmal richtig statt oft kurz",
      text: "Viele Gäste aus dem Allgäu kommen seltener, dafür länger. Zwischen den Terminen halten wir mit Online-Erziehung Kontakt.",
    },
    faq: {
      q: "Wie lange fahre ich aus dem Allgäu?",
      a: "Mit dem Auto etwa eineinhalb Stunden, mit dem Zug von Kempten rund zwei Stunden.",
    },
  }),

  ulm: cityPage({
    path: "/domina-ulm",
    name: "Ulm",
    eyebrow: "Anreise aus Ulm",
    description:
      "Aus Ulm und Neu-Ulm zur Domina nach München: mit dem ICE in gut einer Stunde bei Lady Vanilla Ice. Diskrete Sessions, freie Termine online.",
    intro:
      "Ulm liegt direkt an der Schnellstrecke nach München. Für Gäste aus Ulm, Neu-Ulm und Umgebung ist eine Session bei mir unkompliziert zu planen.",
    anreise: [
      "Der ICE bringt dich in gut einer Stunde nach München. Mit dem Auto über die A8 brauchst du rund eineinhalb Stunden.",
      "So passt eine Session sogar gut an einen freien Nachmittag.",
    ],
    tipp: {
      h2: "Zwischen Baden-Württemberg und Bayern",
      text: "Wer aus Ulm kommt, ist oft auch beruflich zwischen Stuttgart und München unterwegs. Sag mir einfach, wann du in München bist, dann schauen wir, was passt.",
    },
    faq: {
      q: "Wie schnell bin ich aus Ulm in München?",
      a: "Mit dem ICE in gut einer Stunde, mit dem Auto in etwa eineinhalb Stunden.",
    },
  }),

  stuttgart: cityPage({
    path: "/domina-stuttgart",
    name: "Stuttgart",
    eyebrow: "Anreise aus Stuttgart",
    description:
      "Aus Stuttgart zur Domina nach München: mit dem ICE in gut zwei Stunden bei Lady Vanilla Ice. Lohnt sich für längere Sessions, Duo oder ein Wochenende.",
    intro:
      "Von Stuttgart nach München ist es keine kurze Strecke, aber eine, die sich lohnt. Gerade für Gäste, die bewusst eine Domina außerhalb ihrer Stadt suchen.",
    anreise: [
      "Mit dem ICE bist du in gut zwei Stunden in München, mit dem Auto über die A8 rechnest du mit zweieinhalb Stunden oder mehr.",
      "Bei dieser Anreise wählen viele Gäste 120 Minuten oder verbinden den Termin mit einem Wochenende in München.",
    ],
    tipp: {
      h2: "Besonderes Erlebnis: Duo",
      text: "Wenn du schon die Reise machst, kann eine Duo-Session mit einer zweiten Domina besonders reizvoll sein. Dafür brauche ich etwas mehr Vorlaufzeit.",
    },
    faq: {
      q: "Lohnt sich die Fahrt aus Stuttgart?",
      a: "Viele Gäste sagen ja, gerade wegen des Abstands zum Alltag. Plane dann am besten eine längere Session ein.",
    },
    related: [LINK.kalender, LINK.studio, LINK.duo, LINK.preise, LINK.onlineErziehung, LINK.buchung],
  }),

  wuerzburg: cityPage({
    path: "/domina-wuerzburg",
    name: "Würzburg",
    eyebrow: "Anreise aus Würzburg",
    description:
      "Aus Würzburg und Unterfranken zur Domina nach München: mit dem ICE in rund zwei Stunden bei Lady Vanilla Ice. Sessions mit Vorgespräch, diskret.",
    intro:
      "Aus Unterfranken ist der Weg nach München etwas weiter. Dafür bekommst du bei mir eine Session, die ganz auf dich zugeschnitten ist, fernab von deinem gewohnten Umfeld.",
    anreise: [
      "Der ICE fährt von Würzburg in rund zwei Stunden nach München, teils mit Umstieg in Nürnberg. Mit dem Auto über A7 und A9 brauchst du etwa drei Stunden.",
      "Eine Session von 90 oder 120 Minuten macht die Reise rund.",
    ],
    tipp: {
      h2: "Zwischen den Besuchen",
      text: "Wer nicht oft nach München fährt, bleibt mit der Langzeiterziehung trotzdem unter meiner Kontrolle: tägliche Meldungen, Aufgaben und Regeln.",
    },
    faq: {
      q: "Wie komme ich aus Würzburg am besten?",
      a: "Mit dem ICE in rund zwei Stunden. Das ist meist schneller und entspannter als das Auto.",
    },
    related: [LINK.kalender, LINK.studio, LINK.langzeit, LINK.preise, LINK.nuernberg, LINK.buchung],
  }),

  passau: cityPage({
    path: "/domina-passau",
    name: "Passau",
    eyebrow: "Anreise aus Passau",
    description:
      "Aus Passau und dem Bayerischen Wald zur Domina nach München: in rund zwei Stunden bei Lady Vanilla Ice. Diskrete Sessions und Online-Angebote.",
    intro:
      "Aus Passau, Deggendorf oder dem Bayerischen Wald ist München ein Tagesausflug. Viele Gäste nutzen genau diesen Abstand für ihre Session.",
    anreise: [
      "Mit dem Zug bist du von Passau in rund zwei bis zweieinhalb Stunden in München. Mit dem Auto über A3 und A92 dauert es ähnlich lange.",
      "Auch aus Oberösterreich, etwa aus Schärding, ist die Anreise über Passau gut machbar.",
    ],
    tipp: {
      h2: "Lieber erst online?",
      text: "Wenn dir die Fahrt für den Anfang zu weit ist, lern mich zuerst per Cam kennen. Danach weißt du genau, ob du nach München kommen willst.",
    },
    faq: {
      q: "Kann ich dich erst online kennenlernen?",
      a: "Ja, mit einer Cam-Session oder über meine Clips auf BestFans und Clips4Sale.",
    },
  }),

  salzburg: cityPage({
    path: "/domina-salzburg",
    name: "Salzburg",
    eyebrow: "Anreise aus Salzburg",
    description:
      "Aus Salzburg zur Domina nach München: mit Zug oder Auto in rund 1,5 Stunden bei Lady Vanilla Ice. Sessions in München, Cam und Online-Erziehung in Österreich.",
    intro:
      "Salzburg ist näher an München als an Wien. Für viele Gäste aus Salzburg ist eine Session bei mir deshalb ein entspannter Tagesausflug über die Grenze.",
    anreise: [
      "Mit dem Zug bist du in etwa eineinhalb bis zwei Stunden in München, mit dem Auto über die A8 in rund eineinhalb Stunden. Denk bei der Fahrt mit dem Auto an die Grenzkontrollen, die manchmal etwas Zeit kosten.",
      "Die Anzahlung kannst du ganz normal per PayPal oder Überweisung von deinem österreichischen Konto machen.",
    ],
    tipp: {
      h2: "Über die Grenze, weg vom Alltag",
      text: "Gerade weil München in einem anderen Land liegt, fühlen sich viele Gäste aus Salzburg besonders frei. Niemand kennt dich, und was passiert, bleibt bei mir.",
    },
    faq: {
      q: "Kann ich aus Österreich bezahlen?",
      a: "Ja, die Anzahlung per PayPal oder Überweisung, den Rest vor der Session in bar.",
    },
    related: [LINK.oesterreich, LINK.kalender, LINK.studio, LINK.camDomina, LINK.onlineErziehung, LINK.buchung],
  }),

  innsbruck: cityPage({
    path: "/domina-innsbruck",
    name: "Innsbruck",
    eyebrow: "Anreise aus Tirol",
    description:
      "Aus Innsbruck und Tirol zur Domina nach München: in knapp zwei Stunden bei Lady Vanilla Ice. Sessions in München, Cam und Online-Erziehung auch in Tirol.",
    intro:
      "Aus Innsbruck, Kufstein oder dem Tiroler Unterland reisen Gäste regelmäßig nach München. Die Strecke durchs Inntal ist schnell und bequem.",
    anreise: [
      "Mit dem Zug bist du von Innsbruck in knapp zwei Stunden in München, aus Kufstein in rund einer Stunde. Mit dem Auto geht es über die Inntalautobahn und die A8.",
      "Die Anzahlung funktioniert per PayPal oder Überweisung, auch von einem österreichischen Konto.",
    ],
    tipp: {
      h2: "Termin früh planen",
      text: "Wer aus Tirol anreist, plant meist ein paar Tage voraus. Im Online-Kalender siehst du meine Studiotage und kannst Zug oder Auto passend dazu planen.",
    },
    faq: {
      q: "Wie lange fahre ich aus Innsbruck?",
      a: "Mit dem Zug knapp zwei Stunden, aus Kufstein etwa eine Stunde.",
    },
    related: [LINK.oesterreich, LINK.kalender, LINK.studio, LINK.camDomina, LINK.onlineErziehung, LINK.buchung],
  }),

  wien: cityPage({
    path: "/domina-wien",
    name: "Wien",
    eyebrow: "Anreise aus Wien",
    description:
      "Aus Wien zur Domina nach München: mit dem Railjet in rund vier Stunden bei Lady Vanilla Ice. Ideal für ein Wochenende in München oder online per Cam.",
    intro:
      "Wien hat selbst eine große Szene. Wer trotzdem zu mir nach München kommt, sucht etwas Bestimmtes: meine Art, meine Handschrift und einen Ort weit weg vom eigenen Alltag.",
    anreise: [
      "Der Railjet fährt von Wien in rund vier Stunden direkt nach München. Viele Gäste verbinden die Session deshalb mit einem Wochenende oder einer Übernachtung.",
      "Die Anzahlung funktioniert per PayPal oder Überweisung, auch von einem österreichischen Konto.",
    ],
    tipp: {
      h2: "Ein Wochenende in München",
      text: "Wenn du die lange Fahrt machst, lohnt sich eine Session von 120 Minuten oder sogar eine Duo-Session. Frag früh an, dann planen wir gemeinsam.",
    },
    faq: {
      q: "Lohnt sich die Fahrt von Wien?",
      a: "Für viele Gäste ja, gerade als besonderes Erlebnis an einem Wochenende. Für den Alltag dazwischen gibt es Cam und Online-Erziehung.",
    },
    related: [LINK.oesterreich, LINK.kalender, LINK.duo, LINK.camDomina, LINK.onlineErziehung, LINK.buchung],
  }),

  schweiz: cityPage({
    path: "/domina-schweiz",
    name: "Schweiz",
    aus: "der Schweiz",
    nach: "in die Schweiz",
    in: "in der Schweiz",
    eyebrow: "Anreise aus der Schweiz",
    description:
      "Aus Zürich, St. Gallen oder der Ostschweiz zur Domina nach München: in rund 3,5 Stunden bei Lady Vanilla Ice. Sessions in München, online von überall.",
    intro:
      "Aus Zürich, St. Gallen oder vom Bodensee kommen Gäste zu mir, die bewusst Abstand suchen. München ist dafür nah genug und weit genug weg.",
    anreise: [
      "Der Eurocity fährt von Zürich in rund dreieinhalb Stunden nach München, aus St. Gallen und vom Bodensee ist es kürzer. Mit dem Auto über Lindau und die A96 bist du ähnlich schnell.",
      "Bei dieser Anreise planen die meisten Gäste eine längere Session oder eine Übernachtung ein.",
    ],
    tipp: {
      h2: "Bezahlung in Euro",
      text: "Die Anzahlung läuft per PayPal oder Überweisung in Euro, den Rest zahlst du vor der Session in bar. Plane dafür am besten Euro in bar ein.",
    },
    faq: {
      q: "Kann ich aus der Schweiz anzahlen?",
      a: "Ja, per PayPal oder Überweisung in Euro. Den Rest zahlst du vor der Session in bar in Euro.",
    },
  }),
};

export const seoLandingPages = {
  dominaMuenchen: {
    path: "/domina-muenchen",
    group: "studio", footer: true,
    title: "Domina in München – Lady Vanilla Ice | Sessions & Termine",
    description:
      "Domina in München und Umgebung: persönliche Sessions mit Vorgespräch, klaren Grenzen und echter Diskretion. Freie Termine ansehen und anfragen.",
    shortName: "Domina in München",
    eyebrow: "München & Umgebung",
    h1: "Domina in München – Lady Vanilla Ice",
    intro:
      "Du suchst eine Domina in München, die nicht nach Schema arbeitet? Ich bin Lady Vanilla Ice: hart, weich und unberechenbar, aber immer mit klarer Führung und Respekt für deine Grenzen.",
    sections: [
      {
        h2: "Persönliche Sessions statt Standardprogramm",
        paragraphs: [
          "Bei mir gibt es kein festes Drehbuch. Jede Session beginnt mit einem ehrlichen Vorgespräch über deine Wünsche, deine Neugier und deine Grenzen. Danach führe ich dich, lese deine Reaktionen und entscheide, wohin die Reise geht.",
          "Ob du zum ersten Mal zu einer Domina gehst oder schon genau weißt, was du suchst: Ich nehme mir Zeit für dich. Eine Session dauert mindestens 60 Minuten, auf Wunsch auch 90 oder 120 Minuten.",
        ],
      },
      {
        h2: "Was dich bei mir erwartet",
        paragraphs: ["Meine Spielwelten reichen von sinnlich und nah bis streng und konsequent:"],
        bullets: [
          "Psychologische Dominanz, Kopfkino und Rollenspiele",
          "Disziplin, Regeln und klare Konsequenzen",
          "Fetisch: Nylon, Latex, Lack, Leder, Fuß- und Schuherotik",
          "Behutsamer Einstieg für Anfänger",
          "Duo Sessions mit einer zweiten Domina",
        ],
      },
      {
        h2: "Termine in München und Umgebung",
        paragraphs: [
          "Meine Studiotage plane ich im Voraus. Im Online-Kalender siehst du jederzeit, wann ich frei bin, auch kurzfristige Lücken. Termine gibt es ausschließlich nach vorheriger Vereinbarung.",
          "Anfragen kannst du über das Buchungsformular, Telegram oder E-Mail stellen. Schreib mir kurz, welche Dauer du dir wünschst und was dich reizt.",
        ],
      },
    ],
    faq: [
      {
        q: "Wo finden die Sessions statt?",
        a: "Aktuell biete ich Sessions in München und Umgebung an. Den genauen Ort erfährst du nach der Bestätigung deines Termins.",
      },
      {
        q: "Wie lange dauert eine Session?",
        a: "Mindestens 60 Minuten. Du kannst auch 90 oder 120 Minuten buchen. Die Preise findest du auf der Preisseite.",
      },
      FAQ_ANZAHLUNG,
      FAQ_DISKRETION,
    ],
    related: [LINK.kalender, LINK.leistungen, LINK.preise, LINK.anfaenger, LINK.bdsmMuenchen, LINK.erfahrungen],
  },

  bdsmMuenchen: {
    path: "/bdsm-muenchen",
    group: "studio",
    title: "BDSM in München – Sessions bei Lady Vanilla Ice",
    description:
      "BDSM-Sessions in München mit Lady Vanilla Ice: Kontrolle, Disziplin und Kopfkino mit Vorgespräch und klaren Grenzen. Diskret, sicher und individuell.",
    shortName: "BDSM in München",
    eyebrow: "BDSM-Sessions",
    h1: "BDSM in München – sicher, ehrlich und mit klaren Regeln",
    intro:
      "BDSM steht für Spiele mit Macht, Kontrolle und Hingabe. Bei mir passiert das immer einvernehmlich, mit Vorgespräch und klar abgesprochenen Grenzen.",
    sections: [
      {
        h2: "Vertrauen kommt zuerst",
        paragraphs: [
          "Bevor wir beginnen, sprechen wir in Ruhe über deine Fantasien, deine Erfahrungen und das, was für dich tabu ist. Diese Grenzen gelten. Ich führe, du darfst loslassen.",
          "Ich arbeite nicht nach Skript, sondern achte auf deine Reaktionen und passe Tempo und Intensität an. So wird aus einer Session ein Erlebnis, das wirklich zu dir passt.",
        ],
      },
      {
        h2: "Meine BDSM-Spielwelten",
        paragraphs: ["Eine Auswahl, worum es bei mir gehen kann:"],
        bullets: [
          "Bondage und Fesselung, leicht bis streng",
          "Sinnesentzug und Spiel mit Erwartung",
          "Spanking, Rohrstock und Disziplin",
          "Keuschhaltung, Tease & Denial und Orgasmuskontrolle",
          "Rollenspiele, Aufgaben und Slave Training",
        ],
      },
      {
        h2: "Klare Tabus",
        paragraphs: [
          "Bei mir gibt es feste Grenzen, die nicht verhandelbar sind. Die vollständige Liste findest du auf meiner Leistungsseite. So weißt du schon vor der Anfrage, was dich erwartet und was nicht.",
        ],
      },
    ],
    faq: [
      {
        q: "Muss ich Erfahrung mit BDSM haben?",
        a: "Nein. Anfänger sind herzlich willkommen. Wichtig ist nur, dass du offen sagst, was du möchtest und was nicht.",
      },
      {
        q: "Was passiert, wenn mir etwas zu viel wird?",
        a: "Im Vorgespräch legen wir fest, wie du jederzeit stoppen kannst. Deine Grenzen werden respektiert.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.leistungen, LINK.lexikon, LINK.dominaMuenchen, LINK.erziehung, LINK.kalender, LINK.faq],
  },

  anfaenger: {
    path: "/domina-fuer-anfaenger",
    group: "studio", footer: true,
    title: "Domina für Anfänger in München – deine erste Session",
    description:
      "Zum ersten Mal zu einer Domina? Lady Vanilla Ice führt dich in München ruhig und Schritt für Schritt durch deine erste Session. Ohne Vorwissen, ganz diskret.",
    shortName: "Domina für Anfänger",
    eyebrow: "Dein erstes Mal",
    h1: "Domina für Anfänger – deine erste Session in München",
    intro:
      "Viele Gäste kommen zum ersten Mal zu mir. Du brauchst kein Vorwissen und musst nichts können. Ich gehe behutsam vor und orientiere mich an deinem Tempo.",
    sections: [
      {
        h2: "So läuft deine erste Session ab",
        paragraphs: ["Damit du weißt, worauf du dich einlässt, hier der Ablauf in kurzen Schritten:"],
        bullets: [
          "Du schickst mir eine Anfrage mit Wunschtermin und Dauer.",
          "Nach meiner Bestätigung machst du die Anzahlung, dann steht der Termin.",
          "Vor Ort sprechen wir in Ruhe über Wünsche, Unsicherheiten und Grenzen.",
          "Ich führe dich durch die Session, ruhig und aufmerksam.",
          "Danach bleibt Zeit zum Ankommen und Nachspüren.",
        ],
      },
      {
        h2: "Ein sanfter Einstieg",
        paragraphs: [
          "Für den Anfang eignen sich zum Beispiel leichte Fesselung, Sinnesentzug, sanftes Spanking, Fuß- und Schuhverehrung oder erste kleine Aufgaben. Du entscheidest, wie weit du gehen möchtest, ich entscheide, wie wir dahin kommen.",
          "Wenn du dich schon vor dem Termin einstimmen möchtest, kannst du eine Vorbereitung dazubuchen. Dann bekommst du bis zur Session Nachrichten und kleine Aufgaben von mir.",
        ],
      },
      {
        h2: "Unsicher? Das ist normal",
        paragraphs: [
          "Aufregung gehört dazu. Schreib mir ehrlich, was dich beschäftigt. Je offener du bist, desto besser kann ich die Session für dich gestalten. Alles bleibt unter uns.",
        ],
      },
    ],
    faq: [
      {
        q: "Bin ich als Anfänger wirklich willkommen?",
        a: "Ja. Du brauchst keine Erfahrung. Wichtig ist, dass du offen kommunizierst und dich nicht verstellst.",
      },
      {
        q: "Welche Dauer ist für das erste Mal sinnvoll?",
        a: "Mindestens 60 Minuten. Viele wählen fürs erste Mal 90 Minuten, damit genug Zeit für Vorgespräch und Nachklang bleibt.",
      },
      {
        q: "Wie weit im Voraus sollte ich buchen?",
        a: "Am besten einige Tage vorher. Kurzfristige Termine sind manchmal möglich, siehe Kalender.",
      },
    ],
    related: [LINK.ratgeber, LINK.vorbereitung, LINK.leistungen, LINK.preise, LINK.kalender, LINK.faq],
  },

  fetisch: {
    path: "/fetisch-domina-muenchen",
    group: "studio",
    title: "Fetisch-Domina in München – Nylon, Latex & Leder",
    description:
      "Fetisch-Sessions in München mit Lady Vanilla Ice: Nylon, Latex, Lack, Leder, Fuß- und Schuherotik sowie Rollenspiele. Individuell und diskret.",
    shortName: "Fetisch in München",
    eyebrow: "Fetisch",
    h1: "Fetisch-Domina in München",
    intro:
      "Dein Fetisch ist bei mir kein Randthema, sondern Mittelpunkt der Session. Erzähl mir, was dich reizt, und ich setze es auf meine Art in Szene.",
    sections: [
      {
        h2: "Materialien und Outfits",
        paragraphs: [
          "Nylon, Latex, Lack und Leder gehören zu meiner Welt. Ob elegant oder streng: Das Outfit passe ich an die Session an. Wünsche kannst du gern schon in deiner Anfrage nennen.",
        ],
        bullets: ["Nylon und Strümpfe", "Latex und Lack", "Leder", "Besondere Outfits auf Wunsch"],
      },
      {
        h2: "Fuß-, Strumpf- und Schuherotik",
        paragraphs: [
          "Für viele Gäste der schönste Einstieg: Verehrung von Füßen, Strümpfen und Schuhen. Sinnlich, nah und gleichzeitig ganz klar unter meiner Kontrolle.",
        ],
      },
      {
        h2: "Rollenspiele und Verwandlung",
        paragraphs: [
          "Von der strengen Lehrerin bis zum ganz persönlichen Szenario: In Rollenspielen setze ich dein Kopfkino um. Auch Feminisierung gehört zu meinen Spielwelten.",
          "Wer den Fetisch auch zu Hause erleben möchte, findet bei mir außerdem Custom Content, also Bilder und Videos nur für dich.",
        ],
      },
    ],
    faq: [
      {
        q: "Kann ich mir ein Outfit wünschen?",
        a: "Ja. Nenne deinen Wunsch in der Anfrage. Ich sage dir, was möglich ist.",
      },
      {
        q: "Gibt es Fetisch-Inhalte auch online?",
        a: "Ja, auf BestFans, Clips4Sale und als individuell erstellten Custom Content.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.leistungen, LINK.custom, LINK.online, LINK.dominaMuenchen, LINK.duo, LINK.buchung],
  },

  erziehung: {
    path: "/femdom-erziehung",
    group: "online",
    title: "Femdom-Erziehung & Slave Training – Lady Vanilla Ice",
    description:
      "Femdom-Erziehung bei Lady Vanilla Ice: Regeln, Aufgaben, Disziplin und Keuschhaltung. In der Session in München oder als Langzeiterziehung online.",
    shortName: "Femdom-Erziehung",
    eyebrow: "Erziehung",
    h1: "Femdom-Erziehung – Regeln, Aufgaben und Disziplin",
    intro:
      "Erziehung heißt bei mir: Ich setze die Regeln, du hältst sie ein. Ob in einer einzelnen Session oder über Wochen hinweg, ich behalte dich im Blick.",
    sections: [
      {
        h2: "Erziehung in der Session",
        paragraphs: [
          "In einer Session in München verbinde ich Befehle, Aufgaben und Konsequenzen. Slave Training, Keuschhaltung, Tease & Denial und psychologische Dominanz gehören dazu, immer innerhalb der Grenzen, die wir vorher festlegen.",
        ],
      },
      {
        h2: "Langzeiterziehung über Wochen",
        paragraphs: [
          "Wenn du mehr willst als einen Termin, gibt es die Langzeiterziehung. Du meldest dich regelmäßig bei mir, bekommst Aufgaben und weist sie nach. Ungehorsam hat Folgen.",
        ],
        bullets: [
          "Basis: tägliche Meldung und eine Aufgabe pro Woche",
          "Intensiv: Meldungen morgens und abends, mehrere Aufgaben mit Nachweis",
          "Premium: zusätzlich eine Cam-Session im Monat",
        ],
      },
      {
        h2: "Vorbereitung auf deinen Termin",
        paragraphs: [
          "Schon vor einer Session kann die Erziehung beginnen: Mit der Vorbereitung bekommst du bis zum Termin Nachrichten und Anweisungen von mir.",
        ],
      },
    ],
    faq: [
      {
        q: "Muss ich für die Langzeiterziehung in München wohnen?",
        a: "Nein. Die Langzeiterziehung läuft über Nachrichten und Cam, also ortsunabhängig.",
      },
      {
        q: "Kann ich Erziehung und Session verbinden?",
        a: "Ja. Viele kombinieren eine Session in München mit Vorbereitung oder Langzeiterziehung.",
      },
    ],
    related: [LINK.langzeit, LINK.vorbereitung, LINK.cam, LINK.bdsmMuenchen, LINK.leistungen, LINK.preise],
  },

  onlineDomina: {
    path: "/online-domina",
    group: "online", footer: true,
    title: "Online-Domina – Cam, Erziehung & Custom Content",
    description:
      "Lady Vanilla Ice online erleben: Cam-Sessions, Langzeiterziehung per Nachricht und individuell erstellte Bilder und Videos. Ortsunabhängig und diskret.",
    shortName: "Online-Domina",
    eyebrow: "Online",
    h1: "Online-Domina – Lady Vanilla Ice von überall erleben",
    intro:
      "Nicht in München? Kein Problem. Viele meiner Angebote funktionieren ortsunabhängig, direkt auf deinem Bildschirm oder Handy.",
    sections: [
      {
        h2: "Cam-Sessions",
        paragraphs: [
          "Bei einer Cam-Session erziehe ich dich live per Video. Freie Cam-Termine sind begrenzt. Trag dich in die Interessentenliste ein, dann erfährst du als Erster, wenn wieder etwas frei ist.",
        ],
      },
      {
        h2: "Langzeiterziehung",
        paragraphs: [
          "Regeln, tägliche Meldungen und Aufgaben mit Nachweis über Wochen. Drei Stufen von Basis bis Premium, je nachdem, wie eng du geführt werden möchtest.",
        ],
      },
      {
        h2: "Custom Content und Plattformen",
        paragraphs: [
          "Du hast eine ganz bestimmte Fantasie? Ich erstelle Bilder und Videos nur für dich. Außerdem findest du mich auf BestFans, Clips4Sale, in meinem Onlineshop und auf Telegram.",
        ],
      },
    ],
    faq: [
      {
        q: "Wie kann ich mit dir chatten?",
        a: "Chats führe ich ausschließlich über BestFans. Für Terminanfragen nutzt du das Buchungsformular, Telegram oder E-Mail.",
      },
      {
        q: "Wann sind Cam-Sessions frei?",
        a: "Trag dich auf der Cam-Seite in die Interessentenliste ein. Du bekommst Bescheid, sobald neue Termine frei sind.",
      },
    ],
    related: [LINK.cam, LINK.langzeit, LINK.custom, LINK.online, LINK.erziehung, LINK.dominaMuenchen],
  },
  camDomina: {
    path: "/cam-domina",
    group: "online",
    footer: true,
    title: "Cam-Domina – Cam-Session mit Lady Vanilla Ice",
    description:
      "Cam-Session mit Lady Vanilla Ice: live per Video geführt, egal wo du wohnst. Trag dich in die Liste ein und erfahre zuerst, wenn Cam-Termine frei sind.",
    shortName: "Cam-Domina",
    eyebrow: "Online per Cam",
    h1: "Cam-Domina – live geführt, egal wo du bist",
    intro:
      "Du wohnst nicht in der Nähe von München oder willst erst einmal online erleben, wie ich führe? Bei einer Cam-Session bin ich live bei dir, über deinen Bildschirm.",
    sections: [
      {
        h2: "So läuft eine Cam-Session ab",
        paragraphs: ["Eine Cam-Session ist kurz, direkt und ganz auf dich ausgerichtet:"],
        bullets: [
          "Du trägst dich auf der Cam-Seite in die Interessentenliste ein.",
          "Sobald Termine frei sind, melde ich mich bei dir.",
          "Wir klären kurz Wünsche, Grenzen und dein Safeword.",
          "Bezahlt wird vor der Session.",
          "Dann gebe ich dir live Anweisungen und behalte dich im Blick.",
        ],
      },
      {
        h2: "Für wen ist das passend?",
        paragraphs: [
          "Für alle, die weiter weg wohnen, zum Beispiel in Österreich oder Norddeutschland. Für alle, die vor einer echten Session erst einmal reinschnuppern möchten. Und für alle, die zwischen zwei Terminen nicht ohne meine Kontrolle sein wollen.",
          "In der Langzeiterziehung Premium ist jeden Monat eine Cam-Session schon enthalten.",
        ],
      },
    ],
    faq: [
      {
        q: "Wann sind Cam-Termine frei?",
        a: "Cam-Termine sind begrenzt. Trag dich in die Interessentenliste ein, dann bekommst du als Erster Bescheid.",
      },
      {
        q: "Muss ich dafür nach München kommen?",
        a: "Nein. Die Cam-Session funktioniert von überall, du brauchst nur eine Kamera und eine stabile Verbindung.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.cam, LINK.langzeit, LINK.onlineErziehung, LINK.onlineDomina, LINK.custom, LINK.oesterreich],
  },

  onlineErziehung: {
    path: "/online-erziehung",
    group: "online",
    footer: true,
    title: "Online-Erziehung – Aufgaben & Kontrolle | Lady Vanilla Ice",
    description:
      "Online-Erziehung bei Lady Vanilla Ice: tägliche Meldungen, Aufgaben mit Fotonachweis und klare Regeln über Wochen. Ortsunabhängig, im Voraus bezahlt.",
    shortName: "Online-Erziehung",
    eyebrow: "Erziehung aus der Ferne",
    h1: "Online-Erziehung – meine Regeln in deinem Alltag",
    intro:
      "Erziehung endet bei mir nicht an der Studiotür. Mit der Online-Erziehung bin ich jeden Tag ein Teil deines Lebens, egal ob du in München, Nürnberg oder Wien wohnst.",
    sections: [
      {
        h2: "Wie die Online-Erziehung funktioniert",
        paragraphs: [
          "Bevor wir starten, besprechen wir deine Tabus, deine Grenzen und dein Safeword. Danach meldest du dich regelmäßig schriftlich bei mir, bekommst Aufgaben und weist sie mit Fotos nach. Wann ich antworte, bestimme ich.",
        ],
      },
      {
        h2: "Drei Stufen",
        paragraphs: ["Du wählst, wie eng ich dich führe:"],
        bullets: [
          "Basis: einmal täglich melden, jede Woche eine neue Aufgabe",
          "Intensiv: morgens und abends melden, 3 Aufgaben pro Woche mit Fotonachweis",
          "Premium: wie Intensiv, aber 5 Aufgaben pro Woche und eine Cam-Session im Monat",
        ],
      },
      {
        h2: "Online und Studio verbinden",
        paragraphs: [
          "Viele meiner Gäste kombinieren die Online-Erziehung mit Sessions in München. So bleibt die Spannung auch zwischen den Terminen. Bezahlt wird immer im Voraus. Ohne Zahlung keine Erziehung.",
        ],
      },
    ],
    faq: [
      {
        q: "Muss ich in der Nähe von München wohnen?",
        a: "Nein. Die Online-Erziehung läuft komplett über Nachrichten und auf Wunsch per Cam.",
      },
      {
        q: "Was passiert, wenn ich eine Aufgabe nicht erfülle?",
        a: "Ungehorsam wird bestraft. Wie, entscheide ich, immer innerhalb der Grenzen, die wir vorher festgelegt haben.",
      },
    ],
    related: [LINK.langzeit, LINK.camDomina, LINK.erziehung, LINK.vorbereitung, LINK.onlineDomina, LINK.nuernberg],
  },

  customClips: {
    path: "/custom-clips",
    group: "online",
    title: "Custom Clips & Bilder nach deinen Wünschen | Lady Vanilla Ice",
    description:
      "Persönliche Clips und Bilder von Lady Vanilla Ice, nur für dich erstellt. Auf Wunsch auch mit einer Kollegin. Diskret anfragen, egal wo du wohnst.",
    shortName: "Custom Clips",
    eyebrow: "Nur für dich",
    h1: "Custom Clips – deine Fantasie, von mir umgesetzt",
    intro:
      "Du hast eine ganz bestimmte Szene im Kopf, die du sonst nirgends findest? Dann erstelle ich Bilder oder Videos genau nach deinen Wünschen, exklusiv für dich.",
    sections: [
      {
        h2: "So bekommst du deinen Clip",
        paragraphs: ["Der Weg zu deinem persönlichen Content ist einfach:"],
        bullets: [
          "Du beschreibst deine Wunschvorstellung im Anfrageformular.",
          "Ich sage dir ehrlich, was möglich ist, und nenne dir den Preis.",
          "Nach der Vorauszahlung setze ich deine Idee um.",
          "Du bekommst deinen fertigen Content digital.",
        ],
      },
      {
        h2: "Ideen für deinen Custom Content",
        paragraphs: [
          "Zum Beispiel ein bestimmtes Outfit aus Nylon, Latex oder Leder, eine Ansprache mit deinem Namen, ein Rollenspiel oder eine Aufgabe nur für dich. Auf Wunsch drehe ich auch zusammen mit einer Kollegin.",
        ],
      },
    ],
    faq: [
      {
        q: "Wird mein Clip veröffentlicht?",
        a: "Custom Content ist für dich erstellt. Deine Anfrage und deine Daten behandle ich vertraulich.",
      },
      {
        q: "Wie wird bezahlt?",
        a: "Custom Content wird immer im Voraus bezahlt. Preis und Zahlungsinfos bekommst du direkt nach deiner Anfrage in deinem persönlichen Chat.",
      },
    ],
    related: [LINK.custom, LINK.clips, LINK.fetisch, LINK.onlineDomina, LINK.waesche, LINK.online],
  },

  clips: {
    path: "/domina-clips",
    group: "online",
    title: "Domina-Clips & Videos – Lady Vanilla Ice online",
    description:
      "Videos und Fotos von Lady Vanilla Ice auf BestFans, Clips4Sale und im Onlineshop. Meine dominante und devote Seite, Fetisch-Clips und mehr.",
    shortName: "Domina-Clips",
    eyebrow: "Clips & Videos",
    h1: "Domina-Clips und Videos von Lady Vanilla Ice",
    intro:
      "Du willst mich erleben, bevor du eine Session buchst, oder einfach zwischendurch? Auf meinen Plattformen findest du Einblicke in meine Welt.",
    sections: [
      {
        h2: "Wo du meine Clips findest",
        paragraphs: ["Jede Plattform zeigt eine andere Seite von mir:"],
        bullets: [
          "BestFans: meine private Welt, dominant und devot, und der einzige Ort, an dem ich chatte",
          "Clips4Sale: Videos zu Sessions, Fetisch und mehr",
          "Onlineshop: meine Kollektion von A bis Z",
          "Telegram und Instagram: Updates und Einblicke",
        ],
      },
      {
        h2: "Mehr als Clips",
        paragraphs: [
          "Wenn dir ein Clip nicht reicht: Ich erstelle auch Custom Content nur für dich, biete Cam-Sessions an und verschicke getragene Wäsche. Und wenn du mich live erleben willst, findest du freie Termine in meinem Kalender.",
        ],
      },
    ],
    faq: [
      {
        q: "Wo kann ich mit dir chatten?",
        a: "Chats führe ich ausschließlich über BestFans. Für Termine nutzt du das Buchungsformular, Telegram oder E-Mail.",
      },
    ],
    related: [LINK.online, LINK.customClips, LINK.camDomina, LINK.waesche, LINK.onlineDomina, LINK.dominaMuenchen],
  },

  waesche: {
    path: "/getragene-nylons",
    group: "online",
    title: "Getragene Nylons & Wäsche einer Domina | Lady Vanilla Ice",
    description:
      "Getragene Nylons, Socken, Höschen oder Latex von Lady Vanilla Ice: nach deinem Wunsch getragen, luftdicht verpackt und diskret verschickt.",
    shortName: "Getragene Nylons",
    eyebrow: "Getragene Wäsche",
    h1: "Getragene Nylons und Wäsche von Lady Vanilla Ice",
    intro:
      "Ein Stück von mir, das direkt zu dir nach Hause kommt. Du wünschst dir Material und Farbe, ich trage es und schicke es dir diskret zu.",
    sections: [
      {
        h2: "So funktioniert es",
        paragraphs: [],
        bullets: [
          "Du schreibst mir, was du dir wünschst: Socken, Nylons, Höschen, Latex und mehr.",
          "Ich schicke dir einen Preisvorschlag und sage ehrlich, was machbar ist.",
          "Bezahlt wird im Voraus.",
          "Ich trage dein Stück und schweiße es luftdicht ein, damit der Duft erhalten bleibt.",
          "Der Versand erfolgt diskret in neutraler Verpackung.",
        ],
      },
      {
        h2: "Was ich trage und wie lange",
        paragraphs: [
          "Deine Wünsche nehme ich ernst, zum Beispiel zwei Tage getragen oder nach dem Training. Was ich am Ende trage und wie lange, entscheide ich.",
        ],
      },
    ],
    faq: [
      {
        q: "Wie wird verschickt?",
        a: "Luftdicht eingeschweißt und in neutraler Verpackung, damit niemand erkennt, was drin ist.",
      },
      {
        q: "Wie frage ich an?",
        a: "Über das Formular auf der Seite Getragene Wäsche. Gib deine E-Mail oder WhatsApp-Nummer an, dann melde ich mich mit einem Preisvorschlag.",
      },
    ],
    related: [LINK.getrageneWaesche, LINK.fetisch, LINK.customClips, LINK.clips, LINK.onlineDomina, LINK.online],
  },

  studio: {
    path: "/domina-studio-muenchen",
    group: "studio",
    title: "Domina-Studio München – Session-Termine | Lady Vanilla Ice",
    description:
      "Domina-Session im Studio in München: feste Studiotage, freie Termine im Online-Kalender, 60 bis 120 Minuten. Die Adresse erfährst du nach Bestätigung.",
    shortName: "Studio München",
    eyebrow: "Studio in München",
    h1: "Domina-Studio in München – deine Session bei mir",
    intro:
      "Meine Sessions finden an festen Studiotagen in München und Umgebung statt. Ruhig, diskret und mit allem, was wir für deine Session brauchen.",
    sections: [
      {
        h2: "Studiotage und freie Termine",
        paragraphs: [
          "Wann ich im Studio bin, siehst du jederzeit im Online-Kalender. Dort findest du auch kurzfristig frei gewordene Zeiten. Termine gibt es nur nach Vereinbarung.",
          "Die genaue Adresse bekommst du erst nach der Bestätigung deines Termins. So bleibt alles diskret, für dich und für mich.",
        ],
      },
      {
        h2: "Ablauf vor Ort",
        paragraphs: [],
        bullets: [
          "Ankommen und ein ehrliches Vorgespräch über Wünsche und Grenzen",
          "Resttribut in bar, danach kannst du dich frisch machen",
          "Deine Session, 60, 90 oder 120 Minuten",
          "Ruhiger Nachklang zum Ankommen",
        ],
      },
      {
        h2: "Auch für Gäste von weiter weg",
        paragraphs: [
          "Viele meiner Gäste reisen an, zum Beispiel aus Nürnberg oder Österreich. Plan deinen Termin dann am besten etwas früher, damit Anreise und Session gut zusammenpassen.",
        ],
      },
    ],
    faq: [
      {
        q: "Wo genau ist das Studio?",
        a: "In München. Die Adresse schicke ich dir nach der Bestätigung deines Termins.",
      },
      FAQ_ANZAHLUNG,
      FAQ_DISKRETION,
    ],
    related: [LINK.kalender, LINK.preise, LINK.dominaMuenchen, LINK.nuernberg, LINK.oesterreich, LINK.buchung],
  },

  bizarrlady: {
    path: "/bizarrlady-muenchen",
    group: "studio",
    title: "Bizarrlady & Herrin in München – Lady Vanilla Ice",
    description:
      "Bizarrlady, Herrin oder Domina in München: Lady Vanilla Ice bietet persönliche Sessions mit Kopfkino, Disziplin und Fetisch. Diskret und individuell.",
    shortName: "Bizarrlady München",
    eyebrow: "Herrin, Domina, Bizarrlady",
    h1: "Bizarrlady und Herrin in München",
    intro:
      "Ob du nach einer Bizarrlady, einer Herrin oder einer Domina suchst: Gemeint ist eine Frau, die führt. Ich bin Lady Vanilla Ice und biete genau das in München.",
    sections: [
      {
        h2: "Was mich ausmacht",
        paragraphs: [
          "Ich bin hart, weich und unberechenbar. Elegant, mit einem Hauch Bayern. Keine Session folgt einem festen Drehbuch, ich lese dich und entscheide, wohin wir gehen.",
        ],
      },
      {
        h2: "Meine Spielwelten",
        paragraphs: [],
        bullets: [
          "Psychologische Dominanz und Kopfkino",
          "Disziplin, Regeln und Konsequenzen",
          "Fetisch: Nylon, Latex, Lack, Leder, Füße",
          "Rollenspiele und Verwandlung",
          "Behutsamer Einstieg für Anfänger",
        ],
      },
    ],
    faq: [
      {
        q: "Was ist der Unterschied zwischen Bizarrlady und Domina?",
        a: "Im Alltag werden die Begriffe meist gleich verwendet. Beide stehen für eine Frau, die in einer Session führt und bestimmt.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.ueberMich, LINK.leistungen, LINK.dominaMuenchen, LINK.studio, LINK.erfahrungen, LINK.kalender],
  },

  duoDomina: {
    path: "/duo-domina-muenchen",
    group: "studio",
    title: "Duo-Domina in München – zwei Herrinnen, eine Session",
    description:
      "Duo-Session in München: Lady Vanilla Ice zusammen mit einer zweiten Domina. Doppelte Aufmerksamkeit, doppelte Kontrolle. Etwas längere Vorlaufzeit.",
    shortName: "Duo-Domina München",
    eyebrow: "Duo Sessions",
    h1: "Duo-Domina in München – doppelte Kontrolle",
    intro:
      "Zwei Dominas, ein Gast. In einer Duo-Session bist du von beiden Seiten umgeben und kannst dich nirgends verstecken.",
    sections: [
      {
        h2: "Wie eine Duo-Session funktioniert",
        paragraphs: [
          "Ich lade eine Kollegin ein, mit der ich gern zusammenarbeite. Gemeinsam planen wir deine Session und spielen uns die Bälle zu. Das macht eine Duo-Session besonders intensiv.",
          "Weil zwei Kalender zusammenpassen müssen, brauchen Duo-Sessions etwas mehr Vorlaufzeit. Nenne in deiner Anfrage am besten einen groben Zeitraum.",
        ],
      },
      {
        h2: "Für wen ist ein Duo passend?",
        paragraphs: [
          "Für Gäste, die schon etwas Erfahrung haben und mehr wollen. Aber auch als besonderes Erlebnis für ein ganz bestimmtes Kopfkino, zum Beispiel ein Rollenspiel mit zwei Rollen.",
        ],
      },
    ],
    faq: [
      {
        q: "Wie frage ich eine Duo-Session an?",
        a: "Über das Formular auf der Seite Duo Sessions. Gib einen groben Zeitraum und deine Wünsche an.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.duo, LINK.dominaMuenchen, LINK.preise, LINK.kalender, LINK.bdsmMuenchen, LINK.customClips],
  },

  feminisierung: {
    path: "/feminisierung-domina",
    group: "studio",
    title: "Feminisierung & Rollenspiele bei der Domina in München",
    description:
      "Feminisierung und Rollenspiele mit Lady Vanilla Ice in München: Outfits, neue Rollen und Aufgaben, behutsam oder streng. Diskret und ohne Urteil.",
    shortName: "Feminisierung",
    eyebrow: "Deine Verwandlung",
    h1: "Feminisierung und Rollenspiele",
    intro:
      "Rollen, Aufgaben und neue Seiten an dir. Bei der Verwandlung bestimme ich die Richtung, du darfst dich fallen lassen.",
    sections: [
      {
        h2: "Was dich erwartet",
        paragraphs: [
          "Ob du dich zum ersten Mal traust oder schon lange davon träumst: Wir besprechen vorher genau, wie weit du gehen willst. Dann führe ich dich Schritt für Schritt, mit Outfits, Haltung und Aufgaben.",
        ],
        bullets: ["Outfits aus Nylon, Lack oder Latex", "Neue Rolle, neuer Name, neue Regeln", "Aufgaben und Training", "Rollenspiele ganz nach deinem Kopfkino"],
      },
      {
        h2: "Auch online möglich",
        paragraphs: [
          "Aufgaben rund um deine Verwandlung lassen sich gut in die Online-Erziehung einbauen. So geht die Verwandlung auch zu Hause weiter.",
        ],
      },
    ],
    faq: [
      {
        q: "Muss ich eigene Kleidung mitbringen?",
        a: "Sprich es in deiner Anfrage an. Ich sage dir, was du mitbringen sollst und was ich vorbereite.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.leistungen, LINK.fetisch, LINK.onlineErziehung, LINK.anfaenger, LINK.dominaMuenchen, LINK.buchung],
  },

  nuernberg: {
    path: "/domina-nuernberg",
    group: "anreise",
    footer: true,
    title: "Domina für Gäste aus Nürnberg – Sessions in München",
    description:
      "Aus Nürnberg zur Domina nach München: Lady Vanilla Ice empfängt dich in München, mit dem ICE in rund einer Stunde erreichbar. Online-Angebote auch von zu Hause.",
    shortName: "Gäste aus Nürnberg",
    eyebrow: "Anreise aus Nürnberg",
    h1: "Domina für Gäste aus Nürnberg",
    intro:
      "Viele meiner Gäste kommen aus Nürnberg und Franken. Meine Sessions finden in München statt, und das ist schneller erreicht, als du denkst.",
    sections: [
      {
        h2: "Von Nürnberg nach München",
        paragraphs: [
          "Mit dem ICE bist du in rund einer Stunde in München, mit dem Auto über die A9 in etwa zwei Stunden. Für viele ist genau dieser Abstand ideal: weit genug weg vom Alltag, nah genug für einen Abstecher.",
          "Plane deinen Termin am besten ein paar Tage im Voraus. Im Kalender siehst du meine Studiotage, dann kannst du Zug oder Fahrt passend buchen.",
        ],
      },
      {
        h2: "Zwischen den Terminen: online",
        paragraphs: [
          "Wenn du nicht jede Woche nach München fahren willst, bleiben wir trotzdem in Kontakt: mit Online-Erziehung, Cam-Sessions oder Custom Content. So spürst du meine Kontrolle auch in Nürnberg.",
        ],
      },
    ],
    faq: [
      {
        q: "Kommst du auch nach Nürnberg?",
        a: "Aktuell biete ich Sessions nur in München und Umgebung an. Online-Angebote wie Cam-Sessions und Online-Erziehung kannst du von Nürnberg aus nutzen.",
      },
      {
        q: "Wie früh sollte ich buchen, wenn ich anreise?",
        a: "Am besten einige Tage vorher, damit du Anreise und Termin gut planen kannst.",
      },
      FAQ_ANZAHLUNG,
    ],
    related: [LINK.kalender, LINK.studio, LINK.onlineErziehung, LINK.camDomina, LINK.preise, LINK.buchung],
  },

  oesterreich: {
    path: "/domina-oesterreich",
    group: "anreise",
    footer: true,
    title: "Domina für Gäste aus Österreich – Sessions in München",
    description:
      "Aus Salzburg, Innsbruck, Linz oder Wien zur Domina nach München: Lady Vanilla Ice empfängt dich in München. Cam und Online-Erziehung auch in Österreich.",
    shortName: "Gäste aus Österreich",
    eyebrow: "Anreise aus Österreich",
    h1: "Domina für Gäste aus Österreich",
    intro:
      "Ob Salzburg, Innsbruck, Linz oder Wien: Viele meiner Gäste reisen aus Österreich zu mir nach München. Und wer nicht reisen will, erlebt mich online.",
    sections: [
      {
        h2: "Von Österreich nach München",
        paragraphs: [
          "Von Salzburg bist du mit dem Zug in rund eineinhalb Stunden in München, von Innsbruck in knapp zwei Stunden. Aus Linz oder Wien lohnt sich die Anreise besonders für längere Sessions von 90 oder 120 Minuten.",
          "Im Online-Kalender siehst du meine Studiotage. So kannst du Zug oder Auto rechtzeitig planen. Die Anzahlung funktioniert per PayPal oder Überweisung, auch von einem österreichischen Konto.",
        ],
      },
      {
        h2: "Online-Angebote in ganz Österreich",
        paragraphs: ["Für alles, was ohne Anreise geht:"],
        bullets: [
          "Cam-Sessions, live per Video",
          "Online-Erziehung mit Meldungen und Aufgaben",
          "Custom Clips nur für dich",
          "Meine Clips auf BestFans und Clips4Sale",
        ],
      },
    ],
    faq: [
      {
        q: "Kommst du auch nach Österreich?",
        a: "Aktuell biete ich Sessions nur in München und Umgebung an. Online-Angebote kannst du von überall in Österreich nutzen.",
      },
      {
        q: "Kann ich aus Österreich anzahlen?",
        a: "Ja, per PayPal oder Banküberweisung. Den Rest zahlst du vor der Session in bar.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.salzburg, LINK.innsbruck, LINK.wien, LINK.kalender, LINK.camDomina, LINK.onlineErziehung],
  },
  kurzfristig: {
    path: "/kurzfristige-domina-termine",
    group: "studio",
    footer: true,
    title: "Kurzfristige Domina-Termine in München – heute & diese Woche",
    description:
      "Kurzfristig eine Domina in München gesucht? Bei Lady Vanilla Ice siehst du freie Termine für heute und diese Woche direkt online. Schnell und diskret anfragen.",
    shortName: "Kurzfristige Termine",
    eyebrow: "Heute / diese Woche frei",
    h1: "Kurzfristige Domina-Termine in München",
    intro:
      "Manchmal kommt die Lust nicht mit Vorlauf. Wenn bei mir kurzfristig etwas frei wird, siehst du es sofort auf meiner Startseite und im Kalender.",
    sections: [
      {
        h2: "So findest du freie Zeiten",
        paragraphs: [
          "Auf der Startseite zeige ich unter „Kurzfristig verfügbar“ die freien Zeiten für heute und diese Woche. Im Kalender siehst du alle Studiotage im Überblick.",
          "Hast du etwas Passendes gefunden, frag direkt über das Buchungsformular, Telegram oder WhatsApp an. Je schneller du schreibst, desto besser.",
        ],
      },
      {
        h2: "Was auch kurzfristig gilt",
        paragraphs: ["Auch bei spontanen Terminen bleibt es bei meinen Regeln:"],
        bullets: [
          "Mindestens 60 Minuten",
          "Fest wird der Termin erst mit Eingang der Anzahlung",
          "Vorgespräch über Wünsche und Grenzen vor Ort",
          "Keine Garantie: Kurzfristige Termine sind möglich, aber nicht immer frei",
        ],
      },
    ],
    faq: [
      {
        q: "Geht ein Termin noch heute?",
        a: "Manchmal. Schau auf der Startseite unter Kurzfristig verfügbar oder im Kalender und schreib mir schnell.",
      },
      FAQ_ANZAHLUNG,
    ],
    related: [LINK.kalender, LINK.buchung, LINK.preise, LINK.studio, LINK.flughafen, LINK.augsburg],
  },

  keuschhaltung: {
    path: "/keuschhaltung-domina",
    group: "online",
    title: "Keuschhaltung & Orgasmuskontrolle – Lady Vanilla Ice",
    description:
      "Keuschhaltung und Orgasmuskontrolle bei Lady Vanilla Ice: in der Session in München oder über Wochen in der Online-Erziehung. Klare Regeln, klare Grenzen.",
    shortName: "Keuschhaltung",
    eyebrow: "Kontrolle über Zeit",
    h1: "Keuschhaltung und Orgasmuskontrolle",
    intro:
      "Kontrolle wirkt am stärksten, wenn sie anhält. Keuschhaltung, Tease & Denial und Orgasmuskontrolle gehören zu den Spielarten, in denen ich besonders gern bestimme.",
    sections: [
      {
        h2: "In der Session",
        paragraphs: [
          "In einer Session in München spiele ich mit Erwartung und Verzicht. Wie weit das geht, legen wir im Vorgespräch fest. Danach bestimme ich.",
        ],
      },
      {
        h2: "Über Tage und Wochen",
        paragraphs: [
          "Richtig spannend wird es, wenn die Kontrolle nicht an der Studiotür endet. In der Online-Erziehung meldest du dich regelmäßig bei mir und bekommst Regeln und Aufgaben, die ich mit Nachweis prüfe.",
        ],
        bullets: ["Regeln, die ich festlege", "Regelmäßige Meldungen", "Aufgaben mit Nachweis", "Konsequenzen bei Ungehorsam"],
      },
    ],
    faq: [
      {
        q: "Geht das auch, wenn ich nicht in München wohne?",
        a: "Ja. Über die Online-Erziehung und Cam-Sessions funktioniert das ortsunabhängig.",
      },
      FAQ_DISKRETION,
    ],
    related: [LINK.keyholding, LINK.onlineErziehung, LINK.langzeit, LINK.erziehung, LINK.camDomina, LINK.leistungen],
  },

  ...cityPages,
} satisfies Record<string, SeoLandingPage>;

export const seoLandingList: SeoLandingPage[] = Object.values(seoLandingPages);

export function seoLandingHead(page: SeoLandingPage) {
  const url = `${SITE_URL}${page.path}`;
  const local = page.group !== "online";
  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.description },
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.description },
      { property: "og:url", content: url },
      { property: "og:image", content: `${SITE_URL}/og-image.jpg` },
      { property: "og:locale", content: "de_DE" },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${url}#webpage`,
              url,
              name: page.title,
              description: page.description,
              inLanguage: "de-DE",
              isPartOf: { "@type": "WebSite", name: "Lady Vanilla Ice", url: SITE_URL },
              about: {
                "@type": "Service",
                name: page.shortName,
                provider: { "@type": "Organization", name: "Lady Vanilla Ice", url: SITE_URL },
                ...(local ? { areaServed: { "@type": "City", name: "München" } } : {}),
              },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Startseite", item: SITE_URL },
                { "@type": "ListItem", position: 2, name: page.shortName, item: url },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: page.faq.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              })),
            },
          ],
        }),
      },
    ],
  };
}
