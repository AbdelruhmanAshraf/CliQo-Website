import "server-only";
import sharp from "sharp";

export type FactoryPdfPage = { jpeg: Buffer; widthMm: number; heightMm: number; widthPx: number; heightPx: number };

function objectBytes(value: string | Buffer) {
  return Buffer.isBuffer(value) ? value : Buffer.from(value, "binary");
}

export function createImagePdf(pages: FactoryPdfPage[]) {
  const objects: Buffer[] = [];
  const set = (number: number, body: string | Buffer) => { objects[number] = objectBytes(body); };
  set(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const pageIds = pages.map((_, index) => 3 + index * 3);
  set(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  pages.forEach((page, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    const widthPt = page.widthMm * 72 / 25.4;
    const heightPt = page.heightMm * 72 / 25.4;
    const jpeg = page.jpeg;
    const content = Buffer.from(`q ${widthPt.toFixed(4)} 0 0 ${heightPt.toFixed(4)} 0 0 cm /Im0 Do Q`);
    set(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt.toFixed(4)} ${heightPt.toFixed(4)}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    set(contentId, Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`), content, Buffer.from("\nendstream")]));
    set(imageId, Buffer.concat([
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`),
      jpeg,
      Buffer.from("\nendstream"),
    ]));
  });
  const header = Buffer.from("%PDF-1.4\n%âãÏÓ\n", "binary");
  const chunks: Uint8Array[] = [header];
  const offsets = new Array<number>(objects.length).fill(0);
  let offset = header.length;
  for (let id = 1; id < objects.length; id++) {
    const body = objects[id];
    if (!body) throw new Error("كائن PDF ناقص.");
    const start = Buffer.from(`${id} 0 obj\n`, "ascii");
    const end = Buffer.from("\nendobj\n", "ascii");
    offsets[id] = offset;
    chunks.push(start, body, end);
    offset += start.length + body.length + end.length;
  }
  const xrefOffset = offset;
  const xref = [`xref\n0 ${objects.length}\n`, "0000000000 65535 f \n"];
  for (let id = 1; id < offsets.length; id++) xref.push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  const trailer = `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(Buffer.from(xref.join("") + trailer, "ascii"));
  return Buffer.concat(chunks);
}

export async function jpegPage(png: Buffer, widthMm: number, heightMm: number): Promise<FactoryPdfPage> {
  const image = sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 96, chromaSubsampling: "4:4:4" });
  const { data, info } = await image.toBuffer({ resolveWithObject: true });
  return { jpeg: data, widthMm, heightMm, widthPx: info.width, heightPx: info.height };
}
