import rubyImage from "@/assets/ruby.jpg";
import jolieImage from "@/assets/jolie.jpg";
import millaImage from "@/assets/milla.jpg";

// Gemeinsame Duo-Fotos je Kollegin. `focusY` = Mitte des Ausschnitts im Foto
// (0 = oben, 1 = unten), damit beim Zuschneiden keine Köpfe fehlen.
const PARTNER_IMAGES = [
  { match: "ruby", name: "Ruby June", src: rubyImage, focusY: 0.375 },
  { match: "jolie", name: "Jolie Berrie", src: jolieImage, focusY: 0.42 },
  { match: "milla", name: "Milla Rocks", src: millaImage, focusY: 0.33 },
];

/** Alle Kolleginnen mit Foto, z. B. für die Auswahl im Custom-Formular. */
export const DUO_PARTNERS = PARTNER_IMAGES.map(({ name, src, focusY }) => ({ name, src, focusY }));
export const DUO_PARTNER_NAMES = DUO_PARTNERS.map((partner) => partner.name);

export function duoPartnerImage(name: string) {
  const normalized = name.toLowerCase();
  return PARTNER_IMAGES.find((entry) => normalized.includes(entry.match)) ?? null;
}
