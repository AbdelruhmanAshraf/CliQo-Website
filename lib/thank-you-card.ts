import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { createImagePdf, jpegPage } from "./factory-pdf";

const mm = (n: number) => Math.round(n * 300 / 25.4);
const width = 85;
const height = 55;

async function createArtwork() {
  const folder = path.join(process.cwd(), "public/print-templates/thank-you");
  const [frontFile, backFile] = await Promise.all([
    readFile(path.join(folder, "front.png")),
    readFile(path.join(folder, "back.png")),
  ]);
  const embed = (image: Buffer) => `data:image/png;base64,${image.toString("base64")}`;
  return { front: embed(frontFile), back: embed(backFile) };
}

const wrap = (image: string, overlay = "") => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${mm(width)}" height="${mm(height)}" viewBox="0 0 ${width} ${height}"><image width="${width}" height="${height}" preserveAspectRatio="none" xlink:href="${image}"/>${overlay}</svg>`;
const render = (svg: string) => sharp(Buffer.from(svg)).withMetadata({ density: 300 }).png().toBuffer();
let artwork: ReturnType<typeof createArtwork> | undefined;

export async function createThankYouCard(id: string, code: string) {
  if (!/^[A-F0-9]{12}$/.test(id) || !/^\d{6}$/.test(code)) throw new Error("Invalid activation card data.");
  const {front, back} = await (artwork ??= createArtwork());
  const frontSvg = wrap(front);
  const backSvg = wrap(back);
  return { frontSvg, backSvg, front: await render(frontSvg), back: await render(backSvg) };
}

export async function createThankYouSheets(cards: { front: Buffer; back: Buffer }[]) {
  if (!cards.length) throw new Error("No activation cards to print.");
  const sheetWidth = 297, sheetHeight = 420, x = 59.5, y = 52, gutter = 8;
  const pngSheets: Buffer[] = [];
  for (let offset = 0; offset < cards.length; offset += 10) {
    const batch = cards.slice(offset, offset + 10);
    for (const side of ["front", "back"] as const) {
      const positions = batch.map((card, index) => {
        const column = index % 2;
        const left = x + (side === "back" ? 1 - column : column) * (width + gutter);
        const top = y + Math.floor(index / 2) * (height + gutter);
        return { input: card[side], left, top };
      });
      const marks = positions.map(({left, top}) => {
        const right = left + width, bottom = top + height;
        return `M ${left - 3} ${top} h 2 M ${left} ${top - 3} v 2 M ${right + 1} ${top} h 2 M ${right} ${top - 3} v 2 M ${left - 3} ${bottom} h 2 M ${left} ${bottom + 1} v 2 M ${right + 1} ${bottom} h 2 M ${right} ${bottom + 1} v 2`;
      }).join(" ");
      const base = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${mm(sheetWidth)}" height="${mm(sheetHeight)}" viewBox="0 0 297 420"><rect width="297" height="420" fill="white"/><path d="${marks}" stroke="black" fill="none" stroke-width=".2"/></svg>`);
      pngSheets.push(await sharp(base).composite(positions.map(({ input, left, top }) => ({
        input, left: mm(left), top: mm(top),
      }))).withMetadata({ density: 300 }).png().toBuffer());
    }
  }
  const pdf = createImagePdf(await Promise.all(pngSheets.map(png => jpegPage(png, sheetWidth, sheetHeight))));
  const previewWidth = 595, previewHeight = 842;
  const tiles = await Promise.all(pngSheets.map(png => sharp(png).resize(previewWidth, previewHeight).png().toBuffer()));
  const preview = await sharp({
    create: { width: previewWidth * 2, height: previewHeight * (tiles.length / 2), channels: 3, background: "#eee" },
  }).composite(tiles.map((input, i) => ({ input, left: i % 2 * previewWidth, top: Math.floor(i / 2) * previewHeight }))).png().toBuffer();
  return { pdf, preview };
}
