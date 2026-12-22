const OPEN = "[[CRM_SONDERREGELUNGEN]]";
const CLOSE = "[[/CRM_SONDERREGELUNGEN]]";

export function splitCustomerAdminNote(value: string | null | undefined) {
  const source = value ?? "";
  const start = source.indexOf(OPEN);
  const end = start < 0 ? -1 : source.indexOf(CLOSE, start + OPEN.length);
  if (start < 0 || end < 0) return { adminNote: source.trim(), specialRules: "" };

  const before = source.slice(0, start).trim();
  const after = source.slice(end + CLOSE.length).trim();
  const specialRules = source.slice(start + OPEN.length, end).trim();
  return { adminNote: [before, after].filter(Boolean).join("\n\n"), specialRules };
}

export function combineCustomerAdminNote(adminNote: string | null | undefined, specialRules: string | null | undefined) {
  const cleanNote = splitCustomerAdminNote(adminNote).adminNote;
  const rules = specialRules?.trim() ?? "";
  if (!rules) return cleanNote || null;
  return [cleanNote, `${OPEN}\n${rules}\n${CLOSE}`].filter(Boolean).join("\n\n");
}

// Ältere Datenbank ohne eigene Spalten für Gesundheit/Safeword: beides wird
// in der Notiz in festen Blöcken gespeichert und beim Lesen wieder getrennt.
const EXTRA_TAGS = { gesundheit: "CRM_GESUNDHEIT", safeword: "CRM_SAFEWORD", pseudonyme: "CRM_PSEUDONYME", utensilien: "CRM_UTENSILIEN", wuensche: "CRM_WUENSCHE" } as const;

export function splitCustomerProfileExtras(value: string | null | undefined) {
  let note = value ?? "";
  const result: { note: string; gesundheit: string | null; safeword: string | null; pseudonyme: string | null; utensilien: string | null; wuensche: string | null } = { note: "", gesundheit: null, safeword: null, pseudonyme: null, utensilien: null, wuensche: null };
  for (const key of Object.keys(EXTRA_TAGS) as Array<keyof typeof EXTRA_TAGS>) {
    const tag = EXTRA_TAGS[key];
    const re = new RegExp(`\\[\\[${tag}\\]\\]\\n?([\\s\\S]*?)\\n?\\[\\[\\/${tag}\\]\\]`);
    const match = note.match(re);
    if (match) {
      result[key] = match[1].trim() || null;
      note = note.replace(re, "");
    }
  }
  // Einzelne Zeilen „Safeword: …“ / „Gesundheit: …“ (frühere Speicherart).
  const lineRe = { safeword: /^Safeword:[ \t]*(.+)$/im, gesundheit: /^Gesundheit:[ \t]*(.+)$/im };
  for (const key of ["safeword", "gesundheit"] as const) {
    let match = note.match(lineRe[key]);
    while (match) {
      if (!result[key]) result[key] = match[1].trim() || null;
      note = note.replace(lineRe[key], "");
      match = note.match(lineRe[key]);
    }
  }
  result.note = note.replace(/\n{3,}/g, "\n\n").trim();
  return result;
}

export function combineCustomerProfileExtras(
  note: string | null | undefined,
  gesundheit: string | null | undefined,
  safeword: string | null | undefined,
  pseudonyme?: string | null,
  utensilien?: string | null,
  wuensche?: string | null,
) {
  const split = splitCustomerProfileExtras(note);
  const clean = split.note;
  // Pseudonyme bleiben erhalten, auch wenn sie nicht ausdrücklich mitgegeben werden.
  const aliases = pseudonyme === undefined ? split.pseudonyme : pseudonyme;
  // „Utensilien zu Hause“ ebenso: nur ändern, wenn ausdrücklich mitgegeben.
  const tools = utensilien === undefined ? split.utensilien : utensilien;
  // „Spezielle Wünsche“ (Packliste) ebenso.
  const wishes = wuensche === undefined ? split.wuensche : wuensche;
  const parts = [
    clean || null,
    aliases?.trim() ? `[[${EXTRA_TAGS.pseudonyme}]]\n${aliases.trim()}\n[[/${EXTRA_TAGS.pseudonyme}]]` : null,
    safeword?.trim() ? `[[${EXTRA_TAGS.safeword}]]\n${safeword.trim()}\n[[/${EXTRA_TAGS.safeword}]]` : null,
    gesundheit?.trim() ? `[[${EXTRA_TAGS.gesundheit}]]\n${gesundheit.trim()}\n[[/${EXTRA_TAGS.gesundheit}]]` : null,
    tools?.trim() ? `[[${EXTRA_TAGS.utensilien}]]\n${tools.trim()}\n[[/${EXTRA_TAGS.utensilien}]]` : null,
    wishes?.trim() ? `[[${EXTRA_TAGS.wuensche}]]\n${wishes.trim()}\n[[/${EXTRA_TAGS.wuensche}]]` : null,
  ].filter(Boolean);
  return parts.join("\n\n") || null;
}

/** Pseudonyme (Namen, unter denen der Kunde früher gebucht hat) als Liste. */
export function customerAliasList(value: string | null | undefined) {
  return (value ?? "").split(/\n/).map((entry) => entry.trim()).filter(Boolean);
}

/** Ein Pseudonym zur Liste hinzufügen (ohne Doppelte). */
export function addCustomerAlias(value: string | null | undefined, alias: string | null | undefined, realName?: string | null) {
  const list = customerAliasList(value);
  const clean = alias?.trim();
  const lower = (v: string) => v.toLocaleLowerCase("de-DE");
  if (!clean || (realName && lower(realName.trim()) === lower(clean)) || list.some((entry) => lower(entry) === lower(clean))) return list.join("\n") || null;
  return [...list, clean].join("\n");
}
