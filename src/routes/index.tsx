import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Calendar, CalendarClock, Crown, Instagram, Mail } from "lucide-react";
import heroImage from "../assets/CARL0938-2.jpeg";
import { AdminLoginWidget } from "@/components/site/AdminLoginWidget";
import { useT, useTr, useLang } from "@/i18n";
import { recordHomepageVisit } from "@/lib/visitor-stats.functions";
import { getSlotAvailability, listUpcomingSlots } from "@/lib/public-booking.functions";
import { listCalendarSpecials, specialHiddenReason } from "@/lib/calendar-special.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Domina München – Lady Vanilla Ice | Individuelle Sessions" },
      {
        name: "description",
        content:
          "Lady Vanilla Ice, Domina in München: individuelle BDSM-Sessions, klare Grenzen und persönliche Terminabstimmung. Jetzt diskret anfragen.",
      },
      {
        property: "og:title",
        content: "Lady Vanilla Ice – Hart. Weich. Unberechenbar.",
      },
      {
        property: "og:description",
        content:
          "Individuelle Domina-Sessions in München und Umgebung. Psychologisches Spiel, sinnliche Macht und klare Führung – ganz auf meine Art.",
      },
      { property: "og:url", content: "https://lady-vanillaice.com/" },
      {
        property: "og:image",
        content: "https://www.lady-vanillaice.com/og-image.jpg",
      },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://lady-vanillaice.com/" }],
  }),
  component: Index,
});

type Card = { title: string; text: string };

type ExpectStep = { title: string; text: string };

function Index() {
  const beholdRef = useRef<HTMLDivElement>(null);
  const t = useT();
  const tr = useTr();
  const { lang } = useLang();
  const recordVisit = useServerFn(recordHomepageVisit);
  const listSlots = useServerFn(listUpcomingSlots);
  const getAvailability = useServerFn(getSlotAvailability);
  const listSpecials = useServerFn(listCalendarSpecials);
  const [nextFreeDays, setNextFreeDays] = useState<any[]>([]);
  const [specialDates, setSpecialDates] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let cancelled = false;

    void Promise.all([
      listSlots(),
      listSpecials().catch(() => []),
    ])
      .then(async ([slots, specials]) => {
        if (!cancelled) {
          // Ausgebuchte SPECIALS oder ohne passende freie Zeit nicht anzeigen.
          const slotByDayKey = new Map<string, any>();
          for (const slot of Array.isArray(slots) ? slots : []) {
            if (!slot?.starts_at) continue;
            const key = new Intl.DateTimeFormat("sv-SE", {
              timeZone: "Europe/Berlin",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(new Date(slot.starts_at));
            if (!slotByDayKey.has(key)) slotByDayKey.set(key, slot);
          }
          setSpecialDates(new Set(
            (Array.isArray(specials) ? specials : [])
              .filter((special: any) => !specialHiddenReason(special, slotByDayKey.get(special.date)))
              .map((special: any) => special.date),
          ));
        }
        if (cancelled || !Array.isArray(slots)) return;

        const seen = new Set<string>();
        const candidates: any[] = [];
        // Nur heute bis einschließlich Sonntag dieser Woche (Berliner Zeit).
        const berlinDayKey = (date: Date) => new Intl.DateTimeFormat("sv-SE", {
          timeZone: "Europe/Berlin",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(date);
        const berlinWeekday = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", weekday: "short" }).format(new Date());
        const weekdayIndex = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(berlinWeekday);
        const daysUntilSunday = weekdayIndex >= 0 ? 6 - weekdayIndex : 6;
        const sundayKey = berlinDayKey(new Date(Date.now() + daysUntilSunday * 24 * 60 * 60_000));

        for (const slot of slots) {
          try {
            if (!slot || slot.is_vacation || slot.is_fully_booked || !slot.starts_at) continue;
            const key = new Intl.DateTimeFormat("sv-SE", {
              timeZone: "Europe/Berlin",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(new Date(slot.starts_at));
            if (key > sundayKey) continue;
            if (seen.has(key)) continue;
            seen.add(key);
            candidates.push({ ...slot, dayKey: key });
          } catch {
            // Ein fehlerhafter Termin darf die Startseite nie blockieren.
          }
        }

        const result = await Promise.all(
          candidates.map(async (slot) => {
            try {
              const availability = await getAvailability({ data: { slot_id: slot.id } });
              const busy = availability?.busy ?? [];
              const windows = Array.isArray(slot.windows) && slot.windows.length
                ? slot.windows.filter((window: any) => !window.is_fully_booked)
                : [slot];
              const now = Date.now();
              const ranges: Array<{ start: number; end: number }> = [];

              for (const window of windows) {
                let free: Array<{ start: number; end: number }> = [{
                  start: Math.max(now, new Date(window.starts_at).getTime()),
                  end: new Date(window.ends_at).getTime(),
                }];

                for (const block of busy) {
                  const buffer = Number(block.buffer_minutes ?? window.buffer_minutes ?? 30) * 60_000;
                  const blockStart = new Date(block.start).getTime() - buffer;
                  const blockEnd = new Date(block.end).getTime() + buffer;
                  free = free.flatMap((range) => {
                    if (blockEnd <= range.start || blockStart >= range.end) return [range];
                    const pieces: Array<{ start: number; end: number }> = [];
                    if (blockStart > range.start) pieces.push({ start: range.start, end: blockStart });
                    if (blockEnd < range.end) pieces.push({ start: blockEnd, end: range.end });
                    return pieces;
                  });
                }

                ranges.push(...free.filter((range) => range.end - range.start >= 60 * 60_000));
              }

              ranges.sort((a, b) => a.start - b.start);
              return { ...slot, freeRanges: ranges.slice(0, 3) };
            } catch {
              return { ...slot, freeRanges: [] };
            }
          }),
        );

        if (!cancelled) setNextFreeDays(result.filter((day) => day.freeRanges?.length));
      })
      .catch(() => {
        if (!cancelled) setNextFreeDays([]);
      });

    return () => {
      cancelled = true;
    };
  }, [getAvailability, listSlots, listSpecials]);

  useEffect(() => {
    try {
      const storageKey = "lvi-homepage-visitor-id";
      let visitorId = window.localStorage.getItem(storageKey);
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        window.localStorage.setItem(storageKey, visitorId);
      }
      const params = new URLSearchParams(window.location.search);
      const utmSource = params.get("utm_source") || params.get("ref") || undefined;
      void recordVisit({ data: { visitor_id: visitorId, referrer: document.referrer ? document.referrer.slice(0, 500) : undefined, utm_source: utmSource ? utmSource.slice(0, 100) : undefined } }).catch(() => undefined);
    } catch {
      // Besucherstatistik darf die Homepage niemals beeinträchtigen.
    }
  }, [recordVisit]);

  useEffect(() => {
    const container = beholdRef.current;
    if (!container) return;

    let loadTimeout: number | undefined;

    const loadInstagramWidget = () => {
      if (!document.querySelector('script[src="https://w.behold.so/widget.js"]')) {
        const script = document.createElement("script");
        script.type = "module";
        script.async = true;
        script.src = "https://w.behold.so/widget.js";
        script.addEventListener("load", () => {
          if (loadTimeout) window.clearTimeout(loadTimeout);
        }, { once: true });
        script.addEventListener("error", () => {
          if (loadTimeout) window.clearTimeout(loadTimeout);
          script.remove();
        }, { once: true });
        document.head.appendChild(script);

        loadTimeout = window.setTimeout(() => {
          script.remove();
        }, 10_000);
      }

      if (!container.querySelector("behold-widget")) {
        const widget = document.createElement("behold-widget") as HTMLElement;
        widget.setAttribute("feed-id", "3Zc4c6wwZsXTG57RIQFB");
        widget.className = "w-full";
        container.appendChild(widget);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadInstagramWidget();
      },
      { rootMargin: "400px 0px" },
    );

    observer.observe(container);

    return () => {
      observer.disconnect();
      if (loadTimeout) window.clearTimeout(loadTimeout);
    };
  }, []);

  const reasons: Card[] = [
    {
      title: tr("Ich spiele mit deinem Kopf", "I play with your mind"),
      text: tr(
        "Spannung beginnt für mich lange vor der ersten Berührung.",
        "For me, tension begins long before the first touch."
      ),
    },
    {
      title: tr("Hart und weich", "Hard and soft"),
      text: tr(
        "Ich kann fordern, verführen und im nächsten Moment alles verändern.",
        "I can demand, seduce and change everything in the next moment."
      ),
    },
    {
      title: tr("Keine Standardsession", "No standard session"),
      text: tr(
        "Ich beobachte, reagiere und gestalte jede Begegnung individuell.",
        "I observe, react and shape every encounter individually."
      ),
    },
    {
      title: tr("Echt und direkt", "Real and direct"),
      text: tr(
        "Mit Persönlichkeit, Humor und manchmal einer bayerischen Note.",
        "With personality, humour and sometimes a Bavarian touch."
      ),
    },
  ];

  const fitPoints = [
    tr("Du mehr als eine Standardsession suchst.", "You want more than a standard session."),
    tr(
      "Du dich auf mein Spiel mit deinem Kopf einlassen kannst.",
      "You can surrender to my mind games."
    ),
    tr(
      "Du meine harte und meine weiche Seite erleben möchtest.",
      "You want to experience both my hard and soft sides."
    ),
    tr(
      "Du Respekt, Diskretion und klare Grenzen ernst nimmst.",
      "You take respect, discretion and clear limits seriously."
    ),
  ];

  const steps: ExpectStep[] = [
    {
      title: tr("Deine Anfrage", "Your request"),
      text: tr(
        "Du wählst einen Termin. Ich prüfe deine Anfrage persönlich und melde mich bei dir.",
        "You choose a date. I personally review your request and get back to you."
      ),
    },
    {
      title: tr("Deine Wünsche", "Your wishes"),
      text: tr(
        "Du erzählst mir von deinen Fantasien, Vorlieben und klaren Grenzen.",
        "You tell me about your fantasies, preferences and clear limits."
      ),
    },
    {
      title: tr("Unser Vorgespräch", "Our conversation"),
      text: tr(
        "Wir klären vertraulich, was dich reizt und was du dir wünschst.",
        "We discreetly clarify what excites you and what you desire."
      ),
    },
    {
      title: tr("Mein Spiel mit dir", "My game with you"),
      text: tr(
        "Dann übernehme ich: mal hart, mal weich und immer auf meine Art.",
        "Then I take over: sometimes hard, sometimes soft and always my way."
      ),
    },
    {
      title: tr("Der Nachklang", "The aftermath"),
      text: tr(
        "Danach bleibt Zeit, ruhig und respektvoll wieder anzukommen.",
        "Afterwards, there is time to return calmly and respectfully."
      ),
    },
  ];

  return (
    <>
      {/* HERO */}
      <section className="relative min-h-[100svh] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={heroImage}
            alt="Lady Vanilla Ice — Domina in München & Umgebung, Portraitaufnahme in eleganter Fetisch-Ästhetik"
            className="w-full h-full object-cover object-[72%_28%] md:object-[72%_24%]"
            width={1280}
            height={1600}
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-anthracite via-anthracite/85 to-anthracite/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-anthracite via-transparent to-anthracite/40" />
        </div>

        <div className="container-luxe relative pt-32 pb-20">
          <div className="max-w-2xl">
            <div className="eyebrow mb-6">{t<string>("home.hero.welcome")}</div>

            <h1 className="font-display leading-[0.92] mb-8">
              <span className="block text-6xl md:text-8xl gold-text">Lady</span>
              <span className="block text-6xl md:text-8xl">
                <span className="gold-text">Vanilla </span>
                <span className="silver-text italic">Ice</span>
              </span>
              <span className="sr-only">{t<string>("home.hero.srSubtitle")}</span>
            </h1>

            <div className="flex items-center gap-4 mb-8">
              <span className="hairline" />
              <Crown size={16} className="text-champagne" />
              <span className="hairline" />
            </div>

            <p className="font-display text-xl md:text-2xl text-vanilla/90 mb-6 tracking-wide">
              <span className="block md:inline">
                {tr("Hart. Weich. Unberechenbar.", "Hard. Soft. Unpredictable.")}
              </span>{" "}
              <span className="block md:inline">
                {tr("Ganz auf meine Art.", "Entirely my way.")}
              </span>
            </p>

            <p className="text-sm md:text-base text-vanilla/65 leading-relaxed max-w-lg mb-4">
              {tr(
                "Ich spiele mit deinem Kopf, deinen Erwartungen und der Spannung zwischen Kontrolle und Nähe.",
                "I play with your mind, your expectations and the tension between control and closeness."
              )}
            </p>

            <p className="eyebrow mb-10">
              {tr(
                "Keine Standardsession. Jede Begegnung entsteht individuell.",
                "No standard session. Every encounter is created individually."
              )}
            </p>

            <div className="flex flex-wrap gap-4">
              <Link to="/kalender" className="btn-gold">
                {tr("Kalender öffnen", "Open calendar")}
                <Calendar size={14} />
              </Link>
              <Link to="/leistungen" className="btn-outline-gold">
                {tr("Meine Welt entdecken", "Discover my world")}
              </Link>
            </div>
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-vanilla/40 text-[0.6rem] tracking-[0.3em] uppercase animate-pulse">
          {t<string>("home.hero.scroll")}
        </div>
      </section>

      {nextFreeDays.length > 0 && (
        <section className="border-b border-champagne/15 bg-card/30">
          <div className="container-luxe py-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-md">
                <div className="eyebrow mb-2">{tr("Kurzfristig verfügbar", "Available soon")}</div>
                <h2 className="font-display text-2xl md:text-3xl gold-text">
                  {tr("Heute / diese Woche frei", "Free today / this week")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-vanilla/55">
                  {tr(
                    "Die freien Tage bis Sonntag auf einen Blick. Tippe auf einen Termin, um die aktuell verfügbaren Zeiten im Kalender zu sehen.",
                    "Available days until Sunday at a glance. Tap a date to view the currently available times in the calendar.",
                  )}
                </p>
              </div>

              <div className="grid flex-1 gap-2 sm:grid-cols-3">
                {nextFreeDays.map((slot: any) => {
                  const date = new Date(slot.starts_at);
                  const weekday = new Intl.DateTimeFormat(
                    lang === "en" ? "en-US" : "de-DE",
                    { timeZone: "Europe/Berlin", weekday: "short" },
                  ).format(date);
                  const day = new Intl.DateTimeFormat(
                    lang === "en" ? "en-US" : "de-DE",
                    { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit" },
                  ).format(date);
                  return (
                    <a
                      key={slot.dayKey}
                      href={`/kalender?date=${encodeURIComponent(slot.dayKey)}&start=${encodeURIComponent(
                        slot.freeRanges?.[0]
                          ? new Intl.DateTimeFormat("de-DE", {
                              timeZone: "Europe/Berlin",
                              hour: "2-digit",
                              minute: "2-digit",
                              hourCycle: "h23",
                            }).format(new Date(slot.freeRanges[0].start))
                          : "",
                      )}`}
                      className="group border border-champagne/25 bg-background/70 p-4 transition hover:border-champagne/70 hover:bg-champagne/5"
                    >
                      <div className="flex items-center gap-2 text-champagne">
                        <CalendarClock size={15} />
                        <span className="text-xs uppercase tracking-[0.16em]">{weekday}</span>
                      </div>
                      {(slot.is_duo || slot.is_content_shoot || specialDates.has(slot.dayKey)) && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {slot.is_duo && (
                            <span className="border border-champagne/35 px-1.5 py-0.5 text-[0.55rem] uppercase tracking-[0.14em] text-champagne">
                              DUO
                            </span>
                          )}
                          {slot.is_content_shoot && (
                            <span className="border border-champagne/35 px-1.5 py-0.5 text-[0.55rem] uppercase tracking-[0.14em] text-champagne">
                              CONTENT
                            </span>
                          )}
                          {specialDates.has(slot.dayKey) && (
                            <span className="border border-champagne/35 px-1.5 py-0.5 text-[0.55rem] uppercase tracking-[0.14em] text-champagne">
                              SPECIAL
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-2 font-display text-2xl text-vanilla">{day}</div>
                      {slot.freeRanges?.length > 0 && (
                        <div className="mt-2 space-y-0.5 text-sm text-champagne">
                          {slot.freeRanges.map((range: { start: number; end: number }, index: number) => {
                            const time = new Intl.DateTimeFormat(
                              lang === "en" ? "en-GB" : "de-DE",
                              {
                                timeZone: "Europe/Berlin",
                                hour: "2-digit",
                                minute: "2-digit",
                                hourCycle: "h23",
                              },
                            );
                            return (
                              <div key={index}>
                                {time.format(new Date(range.start))}–{time.format(new Date(range.end))} {tr("Uhr", "")}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <div className="mt-2 text-xs text-vanilla/50 group-hover:text-champagne">
                        {tr("Freie Zeiten ansehen", "View free times")}
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MÜNCHEN */}
      <section className="py-20 border-b border-champagne/15">
        <div className="container-luxe max-w-3xl text-center">
          <div className="eyebrow mb-4">{tr("München & Umgebung", "Munich & surrounding area")}</div>
          <h2 className="font-display text-3xl md:text-4xl gold-text mb-6">
            {tr(
              "Domina in München – individuelle Sessions mit Lady Vanilla Ice",
              "Dominatrix in Munich – individual sessions with Lady Vanilla Ice"
            )}
          </h2>
          <p className="text-vanilla/70 leading-relaxed mb-5">
            {tr(
              "Du suchst eine Domina in München und möchtest vorab wissen, ob meine Art zu dir passt? Jede Begegnung wird persönlich abgestimmt. Wünsche, Erwartungen und klare Grenzen besprechen wir vertraulich vor dem Termin.",
              "Looking for a professional dominatrix in Munich? Every session is arranged personally. We discuss your expectations, wishes and clear boundaries confidentially before the appointment."
            )}
          </p>
          <p className="text-vanilla/70 leading-relaxed mb-8">
            {tr(
              "Informiere dich über meine Leistungen oder sieh im Kalender nach verfügbaren Terminen in München und Umgebung.",
              "Learn about my sessions or check the calendar for available appointments in Munich and the surrounding area."
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/leistungen" className="btn-outline-gold">
              {tr("Leistungen ansehen", "Explore sessions")}
            </Link>
            <Link to="/kalender" className="btn-gold">
              {tr("Termine ansehen", "View appointments")}
              <Calendar size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* WARUM ICH */}
      <section className="py-24 border-b border-champagne/15">
        <div className="container-luxe max-w-5xl">
          <div className="text-center mb-12">
            <div className="eyebrow mb-4">{tr("Meine Art", "My way")}</div>
            <h2 className="font-display text-4xl md:text-5xl gold-text">
              {tr("Warum Lady Vanilla Ice?", "Why Lady Vanilla Ice?")}
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-champagne/15">
            {reasons.map((reason) => (
              <article key={reason.title} className="bg-background p-7">
                <h3 className="font-display text-xl text-vanilla mb-3">{reason.title}</h3>
                <p className="text-sm text-vanilla/60 leading-relaxed">{reason.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* PASST ZU MIR */}
      <section className="py-20 border-b border-champagne/15">
        <div className="container-luxe max-w-3xl">
          <div className="eyebrow mb-4 text-center">{tr("Passt das zu dir?", "Is this for you?")}</div>
          <h2 className="font-display text-3xl md:text-4xl text-center gold-text mb-10">
            {tr("Bei mir bist du richtig, wenn …", "You are right for me if …")}
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            {fitPoints.map((point) => (
              <div key={point} className="bg-card border border-champagne/10 p-5 flex gap-3">
                <Crown size={15} className="text-champagne mt-1 shrink-0" />
                <p className="text-sm text-vanilla/75 leading-relaxed">{point}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WAS DICH ERWARTET */}
      <section className="py-24">
        <div className="container-luxe text-center max-w-4xl">
          <div className="eyebrow mb-4">{tr("Was dich erwartet", "What awaits you")}</div>
          <h2 className="font-display text-4xl md:text-5xl gold-text mb-4 leading-[1.25]">
            {tr("Dein Weg in meine Welt", "Your path into my world")}
          </h2>
          <p className="font-script italic text-vanilla/60 text-lg mb-10">
            {tr("Klar, diskret und persönlich.", "Clear, discreet and personal.")}
          </p>

          <div className="grid md:grid-cols-5 gap-px bg-champagne/15">
            {steps.map((item, i) => (
              <div key={item.title} className="bg-background p-6 text-left">
                <div className="font-display text-3xl gold-text mb-3 opacity-60">
                  0{i + 1}
                </div>
                <h3 className="font-display text-xl text-vanilla mb-2">{item.title}</h3>
                <p className="text-sm text-vanilla/60 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section className="border-y border-champagne/15">
        <div className="container-luxe py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="eyebrow mb-4">{t<string>("home.cta.kicker")}</div>
            <h2 className="font-display text-4xl md:text-5xl text-vanilla leading-tight">
              {t<string>("home.cta.title1")}
              <span className="gold-text">{t<string>("home.cta.titleAccent")}</span>
              {t<string>("home.cta.title2")}
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row md:justify-end gap-4">
            <Link to="/buchung" className="btn-gold whitespace-nowrap">
              <Crown size={14} />
              {t<string>("home.cta.request")}
            </Link>
            <a href="mailto:Lady-vanillaice@gmx.net" className="btn-gold whitespace-nowrap">
              <Mail size={14} />
              {t<string>("home.cta.email")}
            </a>
          </div>
        </div>
      </section>

      {/* INSTAGRAM */}
      <section className="py-24 border-t border-champagne/15">
        <div className="container-luxe text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Instagram size={20} className="text-champagne" />
            <div className="eyebrow">{t<string>("home.instagram.follow")}</div>
          </div>
          <h2 className="font-display text-3xl md:text-4xl gold-text mb-3">
            @lady_vanillaice
          </h2>
          <p className="text-sm text-vanilla/55 max-w-md mx-auto mb-10">
            {t<string>("home.instagram.caption")}
          </p>

          <div ref={beholdRef} className="mb-10" />

          <a
            href="https://www.instagram.com/lady_vanillaice"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline-gold inline-flex items-center gap-2"
          >
            <Instagram size={14} />
            {t<string>("home.instagram.visit")}
          </a>
        </div>
      </section>

      <AdminLoginWidget />
    </>
  );
}
