import Link from "next/link";
import { snapshotLabel } from "@/i18n/catalog";
import { getCopy } from "@/i18n/server";
import { requireStaff } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { catalogDesigns } from "@/lib/catalog-designs";
import { productPhotos } from "@/lib/product-photos";
import { getPrintTemplate } from "@/lib/qr-print-layout";
import { AdminShell } from "../../admin-shell";
import { BulkProductionOrder } from "../bulk-production-order";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const tr = await getCopy();
  return { title: tr("طلبية تصنيع جديدة | CliQo Ops") };
}

export default async function NewProductionOrderPage() {
  const tr = await getCopy();
  const { staff } = await requireStaff(["owner"]);
  const db = getDb();
  const [{ rows }, { rows: batches }] = await Promise.all([db.query<{
    id: string; sku_code: string; display_name: string; options: Record<string, string>;
    state: string; family_key: string; family_name: string;
  }>(`
    select s.id::text,s.sku_code,s.display_name,s.options,s.state::text,
      f.family_key,f.name_ar as family_name
    from public.product_skus s join public.product_families f on f.id=s.product_family_id
    where not s.checkout_test and f.has_nfc_qr and s.state <> 'paused'
    order by f.sort_order,s.sku_code limit 200`), db.query<{
      id: string; created_at: Date; quantity: number; printable: boolean;
    }>(`
      select i.production_batch_id::text as id, min(i.created_at) as created_at, count(*)::int as quantity,
        bool_and(i.state <> 'disabled' and t.print_nonce is not null and t.token_hash is not null) and count(*) <= 50 as printable
      from public.smart_items i
      join public.product_skus s on s.id=i.sku_id
      left join public.smart_item_activation_tokens t on t.smart_item_id=i.id
      where i.production_batch_id is not null and not s.checkout_test
      group by i.production_batch_id
      order by min(i.created_at) desc limit 20`),
  ]);
  const ar = tr.locale === "ar";
  const date = new Intl.DateTimeFormat(tr.numberLocale, { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });
  const skus = rows.map((sku) => {
    const designFamily = sku.family_key === "pvc-card" ? "card" : sku.family_key;
    const design = catalogDesigns[designFamily]?.find((item) =>
      item.face === sku.options?.face && item.variant === sku.options?.variant);
    const image = design?.images.find((item) => item.kind === "mockup")?.src
      ?? productPhotos[designFamily] ?? productPhotos.stand;
    const template = getPrintTemplate(sku.family_key, sku.options?.face ?? "", sku.options?.variant ?? "", sku.options?.design ?? "T0");
    return {
      id: sku.id,
      sku_code: sku.sku_code,
      name: snapshotLabel(tr, sku.display_name),
      hasTemplate: Boolean(template && !template.retired),
      category: tr(sku.family_name),
      options: sku.options,
      image,
    };
  });

  return <AdminShell staffName={staff.display_name} staffRole={staff.role}>
    <section className="ops-content">
      <div className="ops-heading"><div>
        <p className="ops-eyebrow">{tr("المخزون والتجهيز")}</p>
        <h1>{tr("طلبية تصنيع جديدة")}</h1>
        <p>{tr("اختار الكميات، احفظها للمخزون، ونزّل ملفات المصنع.")}</p>
      </div><Link className="export-button" href="/cliqo-control/inventory">{tr("رجوع للمخزون")}</Link></div>
      <div className="inventory-primary-workflow"><BulkProductionOrder skus={skus} /></div>
      {batches.length > 0 && <section className="inventory-workflow-panel production-history-panel" aria-labelledby="production-history">
        <h2 id="production-history">{ar ? "آخر طلبيات التصنيع" : "Recent production orders"}</h2>
        {batches.map(batch => {
          const downloadUrl = "/cliqo-control/items/qr-batch?batch=" + batch.id;
          return <details key={batch.id}>
            <summary>{date.format(batch.created_at)} · {tr.number(batch.quantity)} {ar ? "قطعة" : "units"} · <bdi>{batch.id.slice(0, 8).toUpperCase()}</bdi></summary>
            {batch.printable ? <div className="bulk-production-downloads">
              <a className="bulk-production-download" href={downloadUrl} download>{ar ? "ملفات القطع ZIP" : "Unit files ZIP"}</a>
              <a className="bulk-production-download" href={downloadUrl + "&format=cards-pdf"} download>{ar ? "كروت الشكر PDF" : "Thank-you cards PDF"}</a>
              <a className="bulk-production-download" href={downloadUrl + "&format=cards-preview"} download>{ar ? "صورة الكروت" : "Card sheet preview"}</a>
            </div> : <p>{ar ? "الدفعة تحتاج مراجعة في سجل القطع قبل إعادة الطباعة." : "Review the units before reprinting this batch."}</p>}
          </details>;
        })}
      </section>}
    </section>
  </AdminShell>;
}
