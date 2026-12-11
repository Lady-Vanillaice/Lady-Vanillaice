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
        a: "Custom Content wird immer im Voraus bezahlt. Die Zahlungsinfos bekommst du nach meinem Angebot.",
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
    related: [LINK.kalender, LINK.studio, LINK.camDomina, LINK.onlineErziehung, LINK.customClips, LINK.buchung],
  },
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
