import rubyImage from "@/assets/ruby.jpg";
import jolieImage from "@/assets/jolie.jpg";
import millaImage from "@/assets/milla.jpg";

// Gemeinsame Duo-Fotos je Kollegin. `focusY` = Mitte des Ausschnitts im Foto
// (0 = oben, 1 = unten), damit beim Zuschneiden keine Köpfe fehlen.
const PARTNER_IMAGES = [
  { match: "ruby", src: rubyImage, focusY: 0.375 },
  { match: "jolie", src: jolieImage, focusY: 0.42 },
  { match: "milla", src: millaImage, focusY: 0.33 },
];

export function duoPartnerImage(name: string) {
  const normalized = name.toLowerCase();
  return PARTNER_IMAGES.find((entry) => normalized.includes(entry.match)) ?? null;
}
