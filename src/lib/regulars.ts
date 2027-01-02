/** Reine Berechnung für „Stammkunden: wann kommen sie wieder?“ (ohne Datenbank). */

export type RegularVisitInput = {
  name: string;
  email: string | null;
  phone: string | null;
  /** Besuchstag in Berlin, yyyy-MM-dd */
  day: string;
  /** Tag der Eintragung/Anfrage in Berlin, yyyy-MM-dd */
  createdDay: string | null;
  /** Wo und was, z. B. „Studio60, München · 2 Std. · Duo mit …“ */
  detail?: string;
  /** Nummer für WhatsApp/SMS, auch wenn sie nur im Buchungstext steht */
  number?: string;
};

export type MonthPart = "anfang" | "mitte" | "ende";
export type RegularState = "gebucht" | "faellig" | "ueberfaellig" | "spaeter";

export type RegularCustomer = {
  key: string;
  name: string;
  /** Besuchstage, ältester zuerst */
  visits: string[];
  /** Ort, Dauer und Art zu jedem Besuch (gleiche Reihenfolge) */
  details: string[];
  /** Alle Kennungen dieses Kunden, neueste zuerst */
  emails: string[];
  number: string;
  /** Tag, an dem sie ihm zuletzt eine Erinnerung geschrieben hat */
  remindedOn: string | null;
  /** Tage zwischen den Besuchen */
  gaps: number[];
  typicalGap: number;
  parts: Record<MonthPart, number>;
  /** null = keine klare Tendenz */
  mainPart: MonthPart | null;
  /** So viele Tage vorher steht der Termin meist fest */
  leadDays: number | null;
  expectedFrom: string;
  expectedTo: string;
  nextBooked: string | null;
  state: RegularState;
};

export type RegularsReport = {
  customers: RegularCustomer[];
  typicalGap: number | null;
  /** Besuche der Stammkunden und Arbeitstage (Tage mit Terminen) je Monatsdrittel */
  parts: Record<MonthPart, { visits: number; workdays: number }>;
  /** Gleicher Name, aber verschiedene Kontakte: getrennt gezählt. */
  unclear: string[];
  firstDay: string | null;
};

const DAY = 86_400_000;
const toMs = (day: string) => Date.parse(`${day}T12:00:00Z`);
export const addDays = (day: string, days: number) => new Date(toMs(day) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY);

const norm = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");

export function monthPart(day: string): MonthPart {
  const d = Number(day.slice(8, 10));
  return d <= 10 ? "anfang" : d <= 20 ? "mitte" : "ende";
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Gleiche E-Mail, gleiche Telefonnummer oder gleicher voller Name = dieselbe Person. */
function identityKeys(row: RegularVisitInput) {
  const keys: string[] = [];
  const email = norm(row.email ?? "");
  if (email) keys.push(`mail:${email}`);
  const digits = (row.phone ?? "").replace(/\D/g, "");
  if (digits.length >= 9) keys.push(`tel:${digits.slice(-9)}`);
  const name = norm(row.name);
  // Ein einzelner Vorname („Michael“) reicht nicht, das können zwei Kunden sein.
  if (name.includes(" ") || !email) keys.push(`name:${name}`);
  return keys;
}

export function buildRegularsReport(rows: RegularVisitInput[], today: string, pseudonyms: Map<string, string> = new Map(), reminded: Record<string, string> = {}): RegularsReport {
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const firstByKey = new Map<string, number>();
  rows.forEach((row, i) => {
    for (const key of identityKeys(row)) {
      const first = firstByKey.get(key);
      if (first === undefined) firstByKey.set(key, i);
      else parent[find(i)] = find(first);
    }
  });
  const groups = new Map<number, RegularVisitInput[]>();
  rows.forEach((row, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), row]));

  const customers: RegularCustomer[] = [];
  const groupsByName = new Map<string, { label: string; ids: Set<number> }>();
  for (const [id, group] of groups) {
    for (const row of group) {
      const entry = groupsByName.get(norm(row.name)) ?? { label: row.name.trim(), ids: new Set<number>() };
      entry.ids.add(id);
      groupsByName.set(norm(row.name), entry);
    }
    // Zwei Termine am selben Tag sind ein Besuch.
    const days = [...new Set(group.map((row) => row.day))].sort();
    // Der heutige Termin steht noch bevor oder läuft gerade.
    const visits = days.filter((day) => day < today);
    if (visits.length < 2) continue;
    const gaps = visits.slice(1).map((day, i) => daysBetween(visits[i], day));
    const typicalGap = median(gaps);
    const parts: Record<MonthPart, number> = { anfang: 0, mitte: 0, ende: 0 };
    for (const day of visits) parts[monthPart(day)] += 1;
    const [topPart, topCount] = (Object.entries(parts) as [MonthPart, number][]).sort((a, b) => b[1] - a[1])[0];
    const mainPart = topCount >= 2 && topCount / visits.length >= 0.6 ? topPart : null;

    // Spielraum: so stark schwanken die Abstände, bei nur einem Abstand ein Viertel davon.
    const spread = Math.max(5, gaps.length > 1 ? Math.round((Math.max(...gaps) - Math.min(...gaps)) / 2) : Math.round(typicalGap / 4));
    const last = visits[visits.length - 1];
    const expectedFrom = addDays(last, Math.max(1, typicalGap - spread));
    const expectedTo = addDays(last, typicalGap + spread);
    const nextBooked = days.find((day) => day >= today) ?? null;

    const leads = group
      .filter((row) => row.createdDay && row.createdDay <= row.day)
      .map((row) => daysBetween(row.createdDay!, row.day));
    const latest = [...group].sort((a, b) => b.day.localeCompare(a.day));
    const saved = latest.map((row) => pseudonyms.get(norm(row.email ?? ""))).find(Boolean);
    const emails = [...new Set(latest.map((row) => norm(row.email ?? "")).filter(Boolean))];
    customers.push({
      key: `${last}-${id}`,
      name: saved || (latest.find((row) => row.name.trim().includes(" ")) ?? latest[0]).name.trim(),
      visits,
      details: visits.map((day) => [...new Set(group.filter((row) => row.day === day).map((row) => row.detail).filter(Boolean))].join(" und ")),
      emails,
      number: latest.map((row) => row.number).find(Boolean) ?? "",
      remindedOn: emails.map((email) => reminded[email]).filter(Boolean).sort().at(-1) ?? null,
      gaps,
      typicalGap,
      parts,
      mainPart,
      leadDays: leads.length ? median(leads) : null,
      expectedFrom,
      expectedTo,
      nextBooked,
      state: nextBooked ? "gebucht" : today > expectedTo ? "ueberfaellig" : today >= expectedFrom ? "faellig" : "spaeter",
    });
  }

  const order: Record<RegularState, number> = { faellig: 0, spaeter: 1, ueberfaellig: 2, gebucht: 3 };
  customers.sort(
    (a, b) =>
      order[a.state] - order[b.state] ||
      (a.state === "gebucht" ? a.nextBooked!.localeCompare(b.nextBooked!) : 0) ||
      // Überfällige: wer zuletzt dran gewesen wäre, zuerst.
      (a.state === "ueberfaellig" ? b.expectedTo.localeCompare(a.expectedTo) : a.expectedFrom.localeCompare(b.expectedFrom)),
  );

  const parts = { anfang: { visits: 0, workdays: 0 }, mitte: { visits: 0, workdays: 0 }, ende: { visits: 0, workdays: 0 } };
  for (const customer of customers) for (const day of customer.visits) parts[monthPart(day)].visits += 1;
  const workdays = [...new Set(rows.map((row) => row.day))].filter((day) => day < today).sort();
  for (const day of workdays) parts[monthPart(day)].workdays += 1;

  return {
    customers,
    typicalGap: customers.length ? median(customers.map((c) => c.typicalGap)) : null,
    parts,
    unclear: [...groupsByName.values()].filter((entry) => entry.ids.size > 1).map((entry) => entry.label).sort((a, b) => a.localeCompare(b, "de")),
    firstDay: workdays[0] ?? null,
  };
}
