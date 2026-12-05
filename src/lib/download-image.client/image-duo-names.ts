// Namen der Kollegin, die nur für das nächste Kalenderbild gelten
// (Tag yyyy-MM-dd → Name). Wird vor dem Download gesetzt und danach geleert.
let names: Record<string, string> = {};

export function setImageDuoNames(next: Record<string, string>) {
  names = { ...next };
}

export function imageDuoNameFor(dayKey: string): string {
  return names[dayKey]?.trim() ?? "";
}
