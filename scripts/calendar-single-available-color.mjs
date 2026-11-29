import fs from "node:fs";

// Verfügbare Zeiten haben im Kalender nur noch EINE Farbe (die bisherige
// „nur Einzel verfügbar“-Farbe, champagne). Keine Unterscheidung mehr zwischen
// „Duo verfügbar“ und „nur Einzel verfügbar“. Belegte Zeiten bleiben unverändert.
// Läuft NACH fix-duo-single-calendar, fix-calendar-color-map und
// fix-calendar-export-available-cards.

function patch(path, replacements) {
  let source = fs.readFileSync(path, "utf8");
  let changed = false;
  for (const [label, from, to] of replacements) {
    if (source.includes(to)) continue;
    if (!source.includes(from)) {
      console.warn(`[calendar-single-available-color] Stelle nicht gefunden: ${label} (${path})`);
      continue;
    }
    source = source.split(from).join(to);
    changed = true;
  }
  if (changed) fs.writeFileSync(path, source);
}

// Öffentlicher Kalender: Zeitleiste + Legende
patch("src/routes/kalender.tsx", [
  [
    "Zeitleiste frei",
    'title={`${duoDay ? tr("Duo verfügbar","Duo available") : tr("Nur Einzel verfügbar","Single only available")} ${fmtHm(seg.s)} – ${fmtHm(seg.e)}`}',
    'title={`${tr("Verfügbar","Available")} ${fmtHm(seg.s)} – ${fmtHm(seg.e)}`}',
  ],
  [
    // Bewusst {"..."} statt "...", damit fix-duo-single-calendar.mjs beim
    // zweiten Lauf (prebuild + build) die Farbe nicht wieder auf Orange setzt.
    "Zeitleiste Farbe",
    'className={`absolute top-0 bottom-0 z-10 ${duoDay ? "bg-orange-300/75" : "bg-champagne/50"}`}',
    'className={"absolute top-0 bottom-0 z-10 bg-champagne/50"}',
  ],
  [
    "Legende",
    '        <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-champagne" /> {tr("nur Einzel verfügbar", "single only available")}</span>\n        <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-bordeaux" /> {tr("nur Einzel belegt", "single only booked")}</span>\n        <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-orange-400" /> {tr("Duo verfügbar", "duo available")}</span>\n',
    '        <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-champagne" /> {tr("verfügbar", "available")}</span>\n        <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-bordeaux" /> {tr("nur Einzel belegt", "single only booked")}</span>\n',
  ],
]);

// Kalender-Bild (Export): Balken + Legende
patch("src/lib/download-image.client/calendar-image-export.ts", [
  [
    // Nur der Farbwert wird angeglichen (Name bleibt), weil
    // fix-calendar-color-map.mjs prüft, dass COLORS.duoAvailable existiert.
    "Export Balken",
    '  duoAvailable: "rgba(205,123,45,0.72)",',
    '  duoAvailable: "rgba(216,182,118,0.58)",',
  ],
  [
    "Export Legende",
    '  drawLegendItem(ctx, 225, y + 58, COLORS.singleAvailable, "nur Einzel verfügbar");\n  drawLegendItem(ctx, 480, y + 58, COLORS.singleBooked, "nur Einzel belegt");\n  drawLegendItem(ctx, 90, y + 92, COLORS.duoAvailable, "Duo verfügbar");\n  drawLegendItem(ctx, 275, y + 92, COLORS.duoBooked, "Duo belegt");\n  drawLegendItem(ctx, 480, y + 92, COLORS.vacation, "Urlaub");',
    '  drawLegendItem(ctx, 225, y + 58, COLORS.singleAvailable, "verfügbar");\n  drawLegendItem(ctx, 400, y + 58, COLORS.singleBooked, "nur Einzel belegt");\n  drawLegendItem(ctx, 90, y + 92, COLORS.duoBooked, "Duo belegt");\n  drawLegendItem(ctx, 275, y + 92, COLORS.vacation, "Urlaub");',
  ],
]);
