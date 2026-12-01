import { createThankYouCard, createThankYouSheets } from "@/lib/thank-you-card";
import { strToU8, zipSync } from "fflate";
import { requireStaff } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { createSmartItemQrSvg, getSmartItemQrTarget } from "@/lib/smart-item-qr";
import { createPrintArtworkSvg, createSmartItemPrintSvg, createSmartItemPrintPng, createSmartItemBackSvg, getPrintTemplate, loadPrintArtwork, loadPrintTemplate, type LoadedPrintArtwork, type LoadedPrintTemplate } from "@/lib/qr-print-layout";
import { activationCodeForPrint, activationHash, engravingId } from "@/lib/print-piece-identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const batchSize = 200;

function csv(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  await requireStaff(["owner"]);
  const target = getSmartItemQrTarget();
  if (!target) return new Response("اضبط NEXT_PUBLIC_SITE_URL على نطاق الموقع أو عنوان التجربة المحلية.", {
    status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
  const origin = target.origin;
  const params = new URL(request.url).searchParams;
  const skuId = params.get("sku");
  const after = params.get("after");
  const batchId = params.get("batch");
  if ((skuId && !uuid.test(skuId)) || (after && !uuid.test(after)) || (batchId && !uuid.test(batchId))
    || (batchId && (skuId || after))) return new Response("معرف أو فلاتر غير صالحة", { status: 400 });

  const { rows } = await getDb().query<{
    public_id: string; sku_code: string; display_name: string; family_key: string; face: string; variant: string; design: string; state: string;
    token_hash: string | null; print_nonce: string | null;
  }>(`select i.public_id::text, i.state, s.sku_code,s.display_name, f.family_key, t.token_hash,
      t.print_nonce,
      coalesce(s.options ->> 'face', '') as face,
      coalesce(s.options ->> 'variant', '') as variant,
      coalesce(s.options ->> 'design', '') as design
    from public.smart_items i
    join public.product_skus s on s.id = i.sku_id
    join public.product_families f on f.id = s.product_family_id
    left join public.smart_item_activation_tokens t on t.smart_item_id=i.id
    where not s.checkout_test and (($3::uuid is not null and i.production_batch_id=$3::uuid) or
      ($3::uuid is null and (i.state = 'ready' or (i.state = 'unassigned' and i.production_planned_at is not null))
      and i.owner_user_id is null))
      and f.has_nfc_qr
      and ($1::uuid is null or i.sku_id = $1::uuid)
      and ($2::uuid is null or i.public_id > $2::uuid)
    order by i.public_id
    limit 201`, [skuId || null, after || null, batchId || null]);
  if (batchId && (rows.length > 50 || rows.some((row) => row.state === "disabled"))) {
    return new Response("تحتوي الدفعة على قطع موقوفة أو تجاوزت حد التصدير. راجع سجل القطع قبل الطباعة.", { status: 409 });
  }
  const selected = rows.slice(0, batchSize);
  if (!selected.length) return new Response("لا توجد قطع جاهزة في هذه الدفعة.", {
    status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

  const files: Record<string, Uint8Array> = {};
  const cards: Awaited<ReturnType<typeof createThankYouCard>>[] = [];
  const manifest = [["رقم القطعة القصير", "كود الصنف", "العائلة", "الاستخدام", "النسخة", "التصميم", "المعرف الكامل", "رابط QR وNFC", "معرف الدفعة", "حالة القطعة"]];
  const loadedTemplates = new Map<string, LoadedPrintTemplate>();
  const loadedArtworks = new Map<string, LoadedPrintArtwork>();
  for (const row of selected) {
    const shortId = engravingId(row.public_id);
    let activationCode: string | undefined;
    if (row.print_nonce !== null) {
      const candidate = activationCodeForPrint(row.public_id, Number(row.print_nonce));
      if (row.token_hash !== activationHash(candidate)) return new Response("كود التفعيل لا يطابق سجل القطعة. راجع المخزون قبل الطباعة.", { status: 409 });
      if (batchId) activationCode = candidate;
    }
    if (batchId && !activationCode) return new Response("كود التفعيل غير جاهز لهذه القطعة. لم يتم إنشاء الملف.", { status: 409 });
    const safePart = (value: string) => value.normalize("NFKC").replace(/[\\/:*?\"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, "-").slice(0, 80);
    const pieceFolder = shortId;
    const variantFolder = safePart([row.sku_code, row.face, row.variant, row.design].filter(Boolean).join("-"));
    const folder = batchId ? `${safePart(row.family_key)}/${variantFolder}/${pieceFolder}` : pieceFolder;
    const filename = `${target.preview ? "TEST-" : ""}CLIQO-QR-${row.public_id}.svg`;
    const template = getPrintTemplate(row.family_key, row.face, row.variant, row.design);
    if (!batchId) files[`qr/${filename}`] = strToU8(await createSmartItemQrSvg(row.public_id, origin, row.face,
      template?.qr.style));
    let printFilename = "";
    let pngFilename = "";
    if (template) {
      const templateKey = JSON.stringify(template);
      let loaded = loadedTemplates.get(templateKey);
      if (!loaded) { loaded = await loadPrintTemplate(template); loadedTemplates.set(templateKey, loaded); }
      printFilename = `${target.preview ? "TEST-" : ""}CLIQO-PRINT-${row.public_id}.svg`;
      const svg = await createSmartItemPrintSvg(row.public_id, origin, row.face, loaded, undefined, shortId);
      if (!batchId) files[`print/${printFilename}`] = strToU8(svg);
      if (batchId) {
        files[`${folder}/04-qr.svg`] = strToU8(await createSmartItemQrSvg(row.public_id, origin, row.face, template.qr.style));
        if (template.frontFile) {
          const artworkKey = JSON.stringify([template.frontFile, template.widthMm, template.heightMm]);
          let front = loadedArtworks.get(artworkKey);
          if (!front) {
            front = await loadPrintArtwork(template.frontFile, template.widthMm ?? 0, template.heightMm ?? 0);
            loadedArtworks.set(artworkKey, front);
          }
          const frontSvg = createPrintArtworkSvg(front);
          files[`${folder}/01-الوجه.svg`] = strToU8(frontSvg);
          files[`${folder}/01-الوجه.png`] = await createSmartItemPrintPng(frontSvg, front);
          files[`${folder}/02-الظهر-ID.svg`] = strToU8(svg);
          files[`${folder}/02-الظهر-ID.png`] = await createSmartItemPrintPng(svg, loaded);
        } else {
          files[`${folder}/01-الوجه.svg`] = strToU8(svg);
          files[`${folder}/01-الوجه.png`] = await createSmartItemPrintPng(svg, loaded);
          const backSvg = createSmartItemBackSvg(shortId, loaded);
          files[`${folder}/02-الظهر-ID.svg`] = strToU8(backSvg);
          files[`${folder}/02-الظهر-ID.png`] = await createSmartItemPrintPng(backSvg, loaded);
        }

      }
    }
    if (batchId && !template) {
      files[`${folder}/04-qr.svg`] = strToU8(await createSmartItemQrSvg(row.public_id, origin, row.face));
    }
    const publicUrl = `${origin}/s/${row.public_id}`;
    if (batchId && activationCode) {
      const card = await createThankYouCard(shortId, activationCode);
      cards.push(card);
      files[`${folder}/03-كارت-الشكر-الوجه.png`] = card.front;
      files[`${folder}/03-كارت-الشكر-الظهر.png`] = card.back;
    }
    if (batchId) files[`${folder}/05-بيانات-القطعة.txt`] = strToU8(
      `المنتج: ${row.display_name}\nSKU: ${row.sku_code}\nرقم القطعة المطبوع: ${shortId}\nالمعرف الكامل: ${row.public_id}\nرابط QR وNFC: ${publicUrl}\nكود التفعيل الخاص: ${activationCode}\n\nاكتب الكود يدويًا على كارت الشكر الخاص بهذه القطعة عند التغليف. لا تضع الكود في QR أو NFC. هذا الملف سري؛ لا تشاركه خارج من ينفذ الطباعة والتغليف.\n`);
    manifest.push([shortId, row.sku_code, row.family_key, row.face, row.variant, row.design, row.public_id,
      publicUrl, batchId ?? "", row.state]);
  }
  files["manifest.csv"] = strToU8("\uFEFF" + manifest.map((record) => record.map(csv).join(",")).join("\r\n") + "\r\n");
  const nextAfter = rows.length > batchSize ? selected[selected.length - 1].public_id : null;
  if (nextAfter) {
    const next = new URL(`${origin}/admin/items/qr-batch`);
    if (skuId) next.searchParams.set("sku", skuId);
    next.searchParams.set("after", nextAfter);
    files["NEXT-BATCH.txt"] = strToU8(`More ready items exist. Download the next batch while signed in as owner:\n${next}\n`);
  }
  const sideInstructions = batchId
    ? "ملفات 01 و02 للمنتج. ملفات 03 لكارت الشكر المطابق لكل قطعة.\n"
    : "ملفات QR لكل قطعة.\n";
  const codeInstructions = batchId
    ? "الكارت فارغ لكتابة كود التفعيل يدويًا. اطبع A3 بنسبة 100% على الوجهين مع القلب على الحافة الطويلة، ثم استخدم ملف بيانات كل قطعة لمطابقة كودها عند التغليف.\n"
    : "QR وNFC يستخدمان رابط CliQo نفسه. أكواد التفعيل الخاصة غير موجودة في التصدير العام.\n";
  const format = params.get("format");
  if (format === "cards-pdf" || format === "cards-preview") {
    if (!batchId || cards.length !== selected.length) return new Response(null, { status: 404 });
    const sheets = await createThankYouSheets(cards);
    const isPdf = format === "cards-pdf";
    return new Response(Buffer.from(isPdf ? sheets.pdf : sheets.preview), { headers: {
      "Content-Type": isPdf ? "application/pdf" : "image/png",
      "Content-Disposition": `attachment; filename="CLIQO-cards-${batchId}.${isPdf ? "pdf" : "png"}"`,
      "Cache-Control": "private, no-store",
    } });
  }
  files["README.txt"] = strToU8(`${target.preview ? "تجربة محلية فقط؛ لا تطبع هذه الأكواد للبيع.\n" : ""}عدد القطع: ${selected.length}\nمعرف الدفعة: ${batchId ?? "تصدير عام للصنف"}\n${sideInstructions}${codeInstructions}ملف manifest.csv يربط كل قطعة ورابطها. راجع التصميم وافحص عينة فعلية بالهاتف قبل الإنتاج.\n`);
  const zip = zipSync(files, { level: 6 });
  return new Response(Buffer.from(zip), { headers: {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${target.preview ? "TEST-" : ""}CLIQO-${batchId ?? "QR-print-batch"}.zip"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    ...(nextAfter ? { "X-Cliqo-Next-After": nextAfter } : {}),
  } });
}
