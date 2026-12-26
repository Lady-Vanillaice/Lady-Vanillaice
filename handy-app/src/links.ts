/** Wohin mit einem Link? In der App bleiben, an das Handy übergeben oder ignorieren. */
export type LinkTarget = "app" | "outside" | "blocked";

const OUTSIDE_SCHEMES = ["https:", "http:", "mailto:", "tel:", "sms:", "whatsapp:", "tg:"];

export function isOwnPage(url: string, hosts: string[]): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && hosts.includes(parsed.hostname);
  } catch {
    return false;
  }
}

export function linkTarget(url: string, hosts: string[]): LinkTarget {
  if (url === "about:blank" || isOwnPage(url, hosts)) return "app";
  try {
    return OUTSIDE_SCHEMES.includes(new URL(url).protocol) ? "outside" : "blocked";
  } catch {
    return "blocked";
  }
}
