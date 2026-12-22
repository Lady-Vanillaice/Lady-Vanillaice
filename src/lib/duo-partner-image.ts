import rubyImage from "@/assets/ruby.jpg";
import jolieImage from "@/assets/jolie.jpg";
import millaImage from "@/assets/milla.jpg";

// Gemeinsame Duo-Fotos je Kollegin. `focusY` = Höhe der Gesichter im Foto
// (0 = oben, 1 = unten), damit beim Zuschneiden keine Köpfe fehlen.
const PARTNER_IMAGES = [
  { match: "ruby", src: rubyImage, focusY: 0.34 },
  { match: "jolie", src: jolieImage, focusY: 0.33 },
  { match: "milla", src: millaImage, focusY: 0.3 },
];

export function duoPartnerImage(name: string) {
  const normalized = name.toLowerCase();
  return PARTNER_IMAGES.find((entry) => normalized.includes(entry.match)) ?? null;
}
