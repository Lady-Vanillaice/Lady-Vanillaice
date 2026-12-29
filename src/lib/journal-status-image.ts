import { createClientOnlyFn } from "@tanstack/react-start";
import type { JournalPost } from "@/lib/journal-posts";

const TEXT_FONT = "400 30px Inter, sans-serif";
const TEXT_LINE = 43;
const HEADING_FONT = '500 44px "Cormorant Garamond", serif';
const HEADING_LINE = 50;

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    let last = `${clipped[maxLines - 1]}…`;
    while (last.length > 2 && ctx.measureText(last).width > maxWidth) {
      // Möglichst ein ganzes Wort weglassen, nicht mitten im Wort abschneiden.
      const shorter = last.replace(/\s+\S*…$/, "…");
      last = shorter === last ? `${last.slice(0, -2)}…` : shorter;
    }
    clipped[maxLines - 1] = last;
    return clipped;
  }
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
) {
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length;
}

type Row = { text: string; kind: "h2" | "text"; y: number };

/** Verteilt den Anfang des Beitrags auf den freien Platz. Passt nicht alles hinein, endet der Text mit „…“. */
function layoutTeaser(ctx: CanvasRenderingContext2D, post: JournalPost, maxWidth: number, maxHeight: number) {
  const rows: Row[] = [];
  let y = 0;

  // Gibt false zurück, sobald der Platz voll ist.
  const addText = (text: string) => {
    ctx.font = TEXT_FONT;
    const lines = wrapText(ctx, text, maxWidth, 1000);
    const free = Math.floor((maxHeight - y) / TEXT_LINE);
    if (free < Math.min(2, lines.length)) return false;
    const visible = lines.length > free ? wrapText(ctx, text, maxWidth, free) : lines;
    for (const line of visible) {
      rows.push({ text: line, kind: "text", y });
      y += TEXT_LINE;
    }
    y += 20;
    return lines.length <= free;
  };

  fill: for (const block of post.content) {
    if (block.type === "h2") {
      ctx.font = HEADING_FONT;
      const lines = wrapText(ctx, block.text, maxWidth, 2);
      // Eine Überschrift nur, wenn darunter noch mindestens zwei Zeilen Text passen.
      const headingHeight = 14 + lines.length * HEADING_LINE + 8;
      if (y + headingHeight + 2 * TEXT_LINE > maxHeight) break;
      y += rows.length ? 14 : 0;
      for (const line of lines) {
        rows.push({ text: line, kind: "h2", y });
        y += HEADING_LINE;
      }
      y += 8;
    } else if (block.type === "p") {
      if (!addText(block.text)) break;
    } else if (block.type === "ul" || block.type === "ol") {
      for (const [index, item] of block.items.entries()) {
        if (!addText(`${block.type === "ol" ? `${index + 1}.` : "–"} ${item}`)) break fill;
      }
    } else if (block.type === "dl") {
      for (const item of block.items) {
        if (!addText(`${item.term}: ${item.definition}`)) break fill;
      }
    }
  }

  // Bleibt am Ende eine Überschrift ohne Text stehen, weglassen.
  while (rows.length && rows[rows.length - 1].kind === "h2") rows.pop();
  return rows;
}

function firstPhoto(post: JournalPost) {
  const block = post.content.find((item) => item.type === "image");
  return block?.type === "image" ? block : null;
}

/** Lädt das Foto des Beitrags. Ohne Foto (oder wenn es nicht lädt) entsteht das Bild nur mit Text. */
async function loadPhoto(post: JournalPost) {
  const block = firstPhoto(post);
  if (!block) return null;
  try {
    const image = new Image();
    image.src = block.src;
    await image.decode();
    return { image, caption: block.caption };
  } catch {
    return null;
  }
}

/** Foto schon vorher laden, damit das Teilen-Menü am iPhone direkt nach dem Antippen aufgeht. */
export function preloadStatusPhoto(post: JournalPost) {
  const block = firstPhoto(post);
  if (block) new Image().src = block.src;
}

function drawCrown(ctx: CanvasRenderingContext2D, centerX: number, centerY: number) {
  ctx.save();
  ctx.strokeStyle = "#d8b676";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(centerX - 54, centerY + 22);
  ctx.lineTo(centerX - 62, centerY - 27);
  ctx.lineTo(centerX - 23, centerY + 1);
  ctx.lineTo(centerX, centerY - 42);
  ctx.lineTo(centerX + 23, centerY + 1);
  ctx.lineTo(centerX + 62, centerY - 27);
  ctx.lineTo(centerX + 54, centerY + 22);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centerX - 54, centerY + 34);
  ctx.lineTo(centerX + 54, centerY + 34);
  ctx.moveTo(centerX - 45, centerY + 45);
  ctx.lineTo(centerX + 45, centerY + 45);
  ctx.stroke();
  ctx.restore();
}

function formatDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/** Anklickbarer Link zum Beitrag, z. B. als Bildunterschrift zum WhatsApp-Status. */
export function journalPostLink(post: Pick<JournalPost, "slug">) {
  return `https://lady-vanillaice.com/journal/${post.slug}`;
}

/** Erstellt das Statusbild. Beim Teilen geht der Link zum Beitrag als Text mit. */
export const createJournalStatusImage = createClientOnlyFn(async (post: JournalPost, options?: { downloadOnly?: boolean }) => {
  await document.fonts.load('500 78px "Cormorant Garamond"');
  await document.fonts.load('italic 500 40px "Cormorant Garamond"');
  await document.fonts.load('400 40px Italiana');
  await document.fonts.load('400 30px Inter');
  await document.fonts.ready;
  const photo = await loadPhoto(post);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Das Statusbild konnte nicht erstellt werden.");

  const width = canvas.width;
  const height = canvas.height;
  const gold = "#d8b676";
  const ivory = "#f4ead8";
  const muted = "#b3a89a";
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#171411");
  gradient.addColorStop(0.48, "#0b0b0c");
  gradient.addColorStop(1, "#17130e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(216, 182, 118, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);
  ctx.strokeStyle = "rgba(216, 182, 118, 0.16)";
  ctx.strokeRect(58, 58, width - 116, height - 116);

  const left = 110;
  const right = width - 110;
  const textWidth = right - left;
  const rule = (y: number, alpha: number) => {
    ctx.strokeStyle = `rgba(216, 182, 118, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  };

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = gold;
  ctx.font = '500 25px "Cormorant Garamond", serif';
  ctx.fillText("LADY VANILLA ICE", width / 2, 88);
  drawCrown(ctx, width / 2, 178);
  ctx.fillStyle = muted;
  ctx.font = "500 20px Inter, sans-serif";
  ctx.fillText(`BLOG  ·  ${post.category.toLocaleUpperCase("de-DE")}`, width / 2, 246);
  rule(290, 0.55);

  // Titel
  ctx.fillStyle = ivory;
  ctx.font = '500 70px "Cormorant Garamond", serif';
  const titleLines = wrapText(ctx, post.title, textWidth, 3);
  let y = 322;
  y += drawLines(ctx, titleLines, width / 2, y, 78) * 78 + 30;

  // Kurzfassung: mit Foto daneben, sonst unter dem Titel
  if (photo) {
    // Immer das ganze Foto zeigen, nichts abschneiden.
    const { naturalWidth, naturalHeight } = photo.image;
    const scale = Math.min(500 / naturalWidth, 680 / naturalHeight);
    const photoWidth = Math.round(naturalWidth * scale);
    const photoHeight = Math.round(naturalHeight * scale);
    const frame = 10;
    ctx.fillStyle = "rgba(216, 182, 118, 0.06)";
    ctx.fillRect(left, y, photoWidth + 2 * frame, photoHeight + 2 * frame);
    ctx.drawImage(photo.image, left + frame, y + frame, photoWidth, photoHeight);
    if (photo.caption) {
      const captionTop = y + frame + photoHeight - 120;
      const shade = ctx.createLinearGradient(0, captionTop, 0, captionTop + 120);
      shade.addColorStop(0, "rgba(11, 11, 12, 0)");
      shade.addColorStop(1, "rgba(11, 11, 12, 0.95)");
      ctx.fillStyle = shade;
      ctx.fillRect(left + frame, captionTop, photoWidth, 120);
      ctx.fillStyle = gold;
      ctx.font = '400 42px Italiana, "Cormorant Garamond", serif';
      ctx.fillText(photo.caption, left + frame + photoWidth / 2, captionTop + 58, photoWidth - 30);
    }
    ctx.strokeStyle = "rgba(216, 182, 118, 0.7)";
    ctx.lineWidth = 2;
    ctx.strokeRect(left, y, photoWidth + 2 * frame, photoHeight + 2 * frame);

    const sideX = left + photoWidth + 2 * frame + 40;
    ctx.textAlign = "left";
    ctx.fillStyle = gold;
    ctx.font = 'italic 500 42px "Cormorant Garamond", serif';
    const sideLines = wrapText(ctx, post.excerpt, right - sideX, Math.floor(photoHeight / 54));
    drawLines(ctx, sideLines, sideX, y + (photoHeight + 2 * frame - sideLines.length * 54) / 2, 54);
    y += photoHeight + 2 * frame + 38;
  } else {
    ctx.fillStyle = gold;
    ctx.font = 'italic 500 40px "Cormorant Garamond", serif';
    y += drawLines(ctx, wrapText(ctx, post.excerpt, textWidth, 4), width / 2, y, 50) * 50 + 34;
  }

  // Anfang des Beitrags, so viel wie Platz ist
  ctx.textAlign = "left";
  for (const row of layoutTeaser(ctx, post, textWidth, 1640 - y)) {
    ctx.fillStyle = row.kind === "h2" ? ivory : "#cfc5b6";
    ctx.font = row.kind === "h2" ? HEADING_FONT : TEXT_FONT;
    ctx.fillText(row.text, left, y + row.y);
  }

  rule(1662, 0.35);
  ctx.textAlign = "center";
  ctx.fillStyle = gold;
  ctx.font = "500 24px Inter, sans-serif";
  ctx.fillText("DEN GANZEN BEITRAG LESEN", width / 2, 1692);

  ctx.fillStyle = ivory;
  ctx.font = "400 22px Inter, sans-serif";
  const url = `lady-vanillaice.com/journal/${post.slug}`;
  drawLines(ctx, wrapText(ctx, url, textWidth, 1), width / 2, 1738, 30);

  ctx.fillStyle = muted;
  ctx.font = "400 18px Inter, sans-serif";
  ctx.fillText(`${formatDate(post.date)}  ·  ${post.readingMinutes} MIN LESEZEIT`, width / 2, 1790);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Das Statusbild konnte nicht erstellt werden.")), "image/png");
  });
  const filename = `lady-vanilla-ice-${post.slug}-status.png`;
  const file = new File([blob], filename, { type: "image/png" });
  const shareNavigator = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (!options?.downloadOnly && shareNavigator.share && (!shareNavigator.canShare || shareNavigator.canShare({ files: [file] }))) {
    try {
      await shareNavigator.share({ files: [file], text: journalPostLink(post) });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
});
