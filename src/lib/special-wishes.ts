/**
 * „Spezielle Wünsche“: Kleidung, Schuhe und Dinge, die für einen Gast
 * eingepackt werden sollen. Beim Kunden gespeichert (eine Zeile = ein Teil).
 *
 * Aus Buchungstexten werden nur Dinge zum Anziehen oder Mitbringen erkannt,
 * keine Praktiken. Tabus, Verneintes („kein Latex“) und Sachen, die der Gast
 * selbst mitbringt, werden nicht übernommen.
 */
type WishRule = { label: string; test: RegExp };

const RULES: WishRule[] = [
  { label: "Nike Air Force", test: /air\s?force/i },
  { label: "Doc Martens", test: /doc'?s?\s?martens|\bdocs\b/i },
  { label: "Birkenstock", test: /birkenstock/i },
  { label: "Crocs", test: /\bcrocs\b/i },
  { label: "Sneaker", test: /sneaker|turnschuh|\bnikes?\b(?!\s*air\s?force)|adidas|gym-?\s?schuh/i },
  { label: "Stiefel", test: /stiefel|\bboots\b/i },
  { label: "High Heels", test: /\bheels?\b|high-?heel|\bpumps\b|pleaser|stiletto|spitze\s+absätze/i },
  { label: "Socken", test: /socken|\bsocks\b/i },
  { label: "Nylons / Strümpfe", test: /nylon|strümpf|strumpf|strapse|stockings/i },
  { label: "Normale Klamotten", test: /(normale[rsn]?|alltags?-?)\s?(klamotten|kleidung|outfit|sachen)|street\s?(look|wear)/i },
  { label: "Jeans", test: /jeans/i },
  { label: "Sport-Outfit", test: /(sport|gym|fitness)-?\s?(outfit|kleidung|klamotten|sachen)|leggings/i },
  { label: "Klinik-Outfit", test: /kittel|kasack?\b|krankenschwester|(klinik|op|arzt|ärztin)\s?-?(\/\s?op-?)?\s?(outfit|kleidung)/i },
  { label: "Stethoskop", test: /stethoskop|\babhören\b/i },
  { label: "Blutdruckmessgerät", test: /blutdruck/i },
  { label: "Handschuhe", test: /handschuh|\bgloves\b/i },
  { label: "Getragene Wäsche", test: /getragene\w*,?\s+([\wäöüß]+,?\s+){0,4}?(wäsche|unterwäsche|slips?|höschen|tangas?)/i },
  { label: "Damenwäsche für ihn", test: /damenwäsche|damenunterwäsche|frauen-?(tanga|slip|wäsche|unterwäsche)/i },
  { label: "Dessous", test: /dessous|lingerie/i },
  { label: "Mieder / Korsett", test: /\bmieder|korsett|korsage|\bcorset/i },
  { label: "Latex", test: /latex(?!\s?-?(handschuh|allergi))/i },
  { label: "Lack / Leder", test: /\black\b|\bleder(?!\s?-?(peitsche|riemen|allergi))|lederoutfit|lackoutfit/i },
  { label: "Gasmaske", test: /gasmaske/i },
  { label: "Perücke", test: /perücke/i },
  { label: "Schminksachen", test: /schmink|make-?\s?up/i },
  { label: "Kostüm / Uniform", test: /kostüm|uniform/i },
  { label: "Windel", test: /\bwindel/i },
  { label: "Honig", test: /\bhonig/i },
  { label: "Frischhaltefolie", test: /frischhaltefolie/i },
];
/** Nur wenn kein genauerer Schuh genannt ist. */
const SHOES: WishRule = { label: "Schuhe", test: /(?<!hand)(schuh|\bshoes?\b)/i };
const SHOE_LABELS = new Set(["Nike Air Force", "Doc Martens", "Birkenstock", "Crocs", "Sneaker", "Stiefel", "High Heels"]);

const COLOR_OUTFIT = /(rot|schwarz|weiß|pink|blau)(?:es|en|e)\s+(outfit|kleid)\b/i;
const NEGATED = /\b(kein|keine|keinen|keiner|nicht|ohne|not?|without|don'?t)\b/i;
const BRINGS_HIMSELF = /\b(eigenen?|eigenes|my own)\b|\b(bringe?|nehme)\b.*\bmit\b|\bmitbringen\b|\bmitgebracht/i;

const SKIP_SECTION = /tabu|gesundheit|safeword/i;

/** Text ohne Tabus, Gesundheit, Safeword und technische Daten; Outfit extra. */
function readRequest(text: string | null | undefined) {
  const wishes: string[] = [];
  const outfit: string[] = [];
  let mode: "wish" | "skip" | "outfit" = "wish";
  for (const raw of (text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (/^[—-]\s*Technische Buchungsdaten/i.test(line)) mode = "skip";
    else if (/^[—-]\s*[^—]+\s*—$/.test(line) || line === "—") mode = "wish";
    if (!line || /^\[|^—/.test(line)) continue;

    const heading = line.match(/^([^:.!?]{3,40}):$/)?.[1];
    if (heading) {
      mode = SKIP_SECTION.test(heading) ? "skip" : /outfit|kleidung/i.test(heading) ? "outfit" : "wish";
      continue;
    }
    const inlineOutfit = line.match(/^Outfit(?:wunsch)?:\s*(.+)$/i)?.[1];
    if (inlineOutfit) {
      outfit.push(inlineOutfit);
      continue;
    }
    // „Meine Tabus sind …“ mitten im Text: ab hier bis zur nächsten Überschrift nichts übernehmen.
    if (/^[-•]?\s*(meine\s+|my\s+)?(tabus?|limits|grenzen)\b/i.test(line)) mode = "skip";
    if (mode === "wish") wishes.push(line);
    if (mode === "outfit") outfit.push(line);
  }
  return { wishes, outfit: [...new Set(outfit)].join(", ").slice(0, 160).trim() };
}

const matches = (rule: WishRule, text: string) => rule.test.test(text);

function ruleLabels(lines: string[]) {
  const found = new Set<string>();
  for (const clause of lines.flatMap((line) => line.split(/[,;.!?•]|\s-\s/))) {
    const hits = [...RULES, SHOES].filter((rule) => matches(rule, clause));
    const color = clause.match(COLOR_OUTFIT);
    if ((!hits.length && !color) || BRINGS_HIMSELF.test(clause)) continue;
    for (const rule of hits) {
      const before = clause.slice(0, clause.search(rule.test));
      if (!NEGATED.test(before)) found.add(rule.label);
    }
    if (color && !NEGATED.test(clause.slice(0, color.index))) found.add(color[0][0].toUpperCase() + color[0].slice(1));
  }
  if ([...found].some((label) => SHOE_LABELS.has(label))) found.delete(SHOES.label);
  return [...found];
}

const norm = (value: string) => value.toLocaleLowerCase("de-DE").replace(/\s+/g, " ").trim();

/** Steht das Teil (oder dieselbe Sache in anderen Worten) schon in der Liste? */
function isCovered(label: string, known: string[]) {
  const text = known.join("\n");
  if (norm(text).includes(norm(label))) return true;
  if (label === SHOES.label && RULES.some((rule) => SHOE_LABELS.has(rule.label) && matches(rule, text))) return true;
  const rule = [...RULES, SHOES].find((entry) => entry.label === label);
  return !!rule && matches(rule, text);
}

export function wishList(value: string | null | undefined) {
  const seen = new Set<string>();
  return (value ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter((line) => line && !seen.has(norm(line)) && !!seen.add(norm(line)));
}

/** Sachen aus einem Buchungstext, die noch nicht in `known` stehen und kein Tabu sind. */
export function detectWishes(text: string | null | undefined, known: string[] = [], tabus?: string | null) {
  const { wishes, outfit } = readRequest(text);
  const result: string[] = [];
  const add = (label: string) => {
    if (!isCovered(label, [...known, ...result]) && !(tabus && isCovered(label, [tabus]))) result.push(label);
  };
  if (outfit) {
    const parts = ruleLabels([outfit]);
    if (!parts.length || parts.some((label) => !isCovered(label, known))) add(`Outfit: ${outfit}`);
  }
  for (const label of ruleLabels(wishes)) add(label);
  return result;
}

/** Neue Wünsche aus einer Buchung an die gespeicherte Liste anhängen; Vorhandenes bleibt unverändert. */
export function addDetectedWishes(
  saved: string | null | undefined,
  incoming: string | null | undefined,
  previousText: string | null | undefined,
  tabus: string | null | undefined,
) {
  // Was früher schon in den Vorlieben stand, wurde bereits übernommen. Hat sie es
  // danach aus der Liste gelöscht, soll es nicht wieder auftauchen.
  const known = [...wishList(saved), ...detectWishes(previousText)];
  const fresh = detectWishes(incoming, known, tabus);
  return fresh.length ? [saved?.trim(), ...fresh].filter(Boolean).join("\n") : saved?.trim() || null;
}
