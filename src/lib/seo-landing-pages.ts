// Themen-Seiten für Google (SEO). Jede Seite hat eigenen Titel, eigene
// Beschreibung, echten Text und Links zu den passenden Unterseiten.
// Neue Seite: hier einen Eintrag ergänzen, eine Route-Datei in src/routes
// anlegen und den Pfad in src/routes/sitemap[.]xml.ts eintragen.

export const SITE_URL = "https://lady-vanillaice.com";

export type SeoLink = { to: string; label: string; text: string };

export type SeoLandingPage = {
  path: string;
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
} satisfies Record<string, SeoLandingPage>;

export const seoLandingList: SeoLandingPage[] = Object.values(seoLandingPages);

export function seoLandingHead(page: SeoLandingPage) {
  const url = `${SITE_URL}${page.path}`;
  const local = page.path !== "/online-domina";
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
