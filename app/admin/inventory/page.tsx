import {snapshotLabel} from "@/i18n/catalog";
import {optionLabel} from "@/i18n/catalog";
import { getCopy } from '@/i18n/server';
import { requireStaff } from "@/lib/admin";
import { getSmartItemQrTarget } from "@/lib/smart-item-qr";
import { getDb } from "@/lib/db";
import { catalogDesigns } from "@/lib/catalog-designs";
import { productPhotos } from "@/lib/product-photos";
import { AdminShell } from "../admin-shell";
import { ReceiveStockForm } from "./receive-stock-form";
import { StockAdjustmentForm } from "./stock-adjustment-form";
import { SkuManager } from "./sku-manager";
import { SmartItemsRegistry } from "../items/registry";
import './inventory-refine.css';

export async function generateMetadata() {
  const tr = await getCopy();
  return { title: tr("المخزون | CliQo Ops") };
}
export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const tr = await getCopy();

  const { supabase, staff } = await requireStaff(["owner", "admin"]);
  const [skusResult, balancesResult, movementsResult, familiesResult] = await Promise.all([
    supabase.from("product_skus").select("id,product_family_id,sku_code,display_name,options,state,price_minor,price_approved,sample_approved,fulfillment_approved,low_stock_badge_enabled,low_stock_badge_threshold").eq("checkout_test",false).order("sku_code").limit(200),
    supabase.from("inventory_balances").select("sku_id,on_hand,reserved,sku:product_skus!inner(checkout_test)").eq("sku.checkout_test",false).limit(100),
    supabase.from("inventory_movements").select("id,sku_id,kind,quantity,reason,created_at,sku:product_skus!inner(checkout_test)").eq("sku.checkout_test",false).order("created_at", { ascending: false }).limit(30),
    supabase.from("product_families").select("id,family_key,name_ar,name_en,has_nfc_qr,catalog_deleted_at").order("sort_order"),
  ]);
  if (skusResult.error || balancesResult.error || movementsResult.error || familiesResult.error) throw new Error("تعذر تحميل المخزون.");
  const skus = skusResult.data ?? [];
  const pendingBatches = staff.role === "owner" ? (await getDb().query<{ sku_id: string; batch_id: string; quantity: number; created_at: Date }>(`
    select sku_id,production_batch_id::text as batch_id,count(*)::int as quantity,min(created_at) as created_at
    from public.smart_items where production_batch_id is not null and state='unassigned'
      and production_planned_at is not null and owner_user_id is null and order_line_id is null and manual_handoff_reference is null
    group by sku_id,production_batch_id order by min(created_at) desc`)).rows : [];
  const printSkus = skus.map((sku) => {
    const family = familiesResult.data?.find((item) => item.id === sku.product_family_id);
    const options = sku.options as Record<string, string>;
    const designFamily = family?.family_key === "pvc-card" ? "card" : family?.family_key ?? "";
    const catalogDesign = catalogDesigns[designFamily]?.find((item) => item.face === options?.face && item.variant === options?.variant);
    const inventoryImage = catalogDesign?.images.find((image) => image.kind === "mockup")?.src
      ?? productPhotos[designFamily] ?? productPhotos.stand;
    const balance=(balancesResult.data??[]).find(item=>item.sku_id===sku.id);
    return { ...sku, hasNfcQr: family?.has_nfc_qr ?? false, onHand:balance?.on_hand??0, reserved:balance?.reserved??0, inventoryImage };
  });
  const legacyPlannedResult = staff.role === "owner" ? await getDb().query<{ sku_id: string; count: number }>(
    `select sku_id,count(*)::int as count from public.smart_items
      where state='unassigned' and production_planned_at is not null and production_batch_id is null
        and owner_user_id is null and order_line_id is null and manual_handoff_reference is null
      group by sku_id`,
  ) : { rows: [] as { sku_id: string; count: number }[] };
  const legacyPlannedBySku = Object.fromEntries(legacyPlannedResult.rows.map((row) => [row.sku_id, row.count]));
  const balances = new Map((balancesResult.data ?? []).map((balance) => [balance.sku_id, balance]));
  const stockAdjustmentSkus = printSkus.filter((sku) => sku.onHand > sku.reserved).map((sku) => ({
    id: sku.id, label: `${snapshotLabel(tr, sku.display_name)} · ${sku.sku_code} · ${sku.onHand - sku.reserved} ${tr("متاح")}`,
  }));
  return <AdminShell staffName={staff.display_name} staffRole={staff.role}><section className="ops-content">
    <div className="ops-heading"><div><p className="ops-eyebrow">{tr("المخزون والتجهيز")}</p><h1>{tr("المخزون")}</h1><p>{tr("تابع الكميات والمنتجات، أو ابدأ طلبية تصنيع جديدة.")}</p></div></div>
    <div className="orders-panel customer-panel" style={{padding: 20, marginBottom: 18}}><h2>{tr("ابحث عن كود تفعيل قطعة")}</h2><p>{tr("اكتب الـID المحفور على القطعة لمطابقته مع كود التفعيل الخاص بها.")}</p><form action="/cliqo-control/items/lookup" method="get" style={{display: "flex", flexWrap: "wrap", gap: 10}}><label htmlFor="piece-id">{tr("ID القطعة")}</label><input id="piece-id" name="id" dir="ltr" autoComplete="off" required maxLength={36} placeholder="ABCDEF123456"/><button type="submit" className="save-note">{tr("بحث")}</button></form></div>
    <div className="inventory-summary"><article><span>{tr("أصناف مسجلة")}</span><strong>{skus.length}</strong><small>{tr("ستاند · كوستر · كارت")}</small></article><article><span>{tr("قطع متاحة")}</span><strong>{(balancesResult.data ?? []).reduce((sum, row) => sum + Math.max(0, row.on_hand - row.reserved), 0)}</strong><small>{tr("المخزون الفعلي ناقص المحجوز")}</small></article><article><span>{tr("إجمالي القطع بالمخزون")}</span><strong>{(balancesResult.data ?? []).reduce((sum, row) => sum + row.on_hand, 0)}</strong><small>{tr("الرصيد المسجل لكل الأصناف")}</small></article><article><span>{tr("قطع محجوزة")}</span><strong>{(balancesResult.data ?? []).reduce((sum, row) => sum + row.reserved, 0)}</strong><small>{tr("مخصصة لطلبات العملاء")}</small></article></div>
    {staff.role === "owner" && <nav className="inventory-quick-actions" aria-label={tr("إجراءات المخزون السريعة")}>
      <a href="/cliqo-control/inventory/new-production">{tr("طلبية تصنيع جديدة")}</a>
      <a href="#stock-receipt">{tr("إضافة كمية يدويًا")}</a>
      <a href="#stock-adjustment">{tr("خصم أو تصحيح مخزون")}</a>
      <a href="#smart-items">{tr("سجل القطع وQR")}</a>
    </nav>}
    <p className="inventory-stock-note">{tr("المتاح = المخزون الفعلي − المحجوز. حفظ طلبية تصنيع أو استلام كمية يدويًا يزيد المخزون الفعلي فورًا. اعتماد السعر والعينة والتجهيز شرط منفصل لظهور الصنف للبيع.")}</p>
    {staff.role === "owner" && <SkuManager families={familiesResult.data ?? []} skus={printSkus} />}
    {staff.role === "owner" && <details id="stock-receipt" className="inventory-stock-section inventory-workflow-panel"><summary><span>＋</span><strong>{tr("إضافة كمية يدويًا")}</strong><small>{tr("للتصحيح أو الوحدات خارج طلبيات التصنيع الجديدة")}</small></summary><ReceiveStockForm skus={printSkus.filter((sku) => sku.state !== "paused").map((sku) => ({ id: sku.id, name: sku.display_name + " · " + sku.sku_code, image: sku.inventoryImage }))} pendingBatches={pendingBatches.map((batch) => ({ skuId: batch.sku_id, batchId: batch.batch_id, quantity: batch.quantity, createdAt: batch.created_at.toISOString() }))} legacyPendingBySku={legacyPlannedBySku} qrTarget={getSmartItemQrTarget()} /></details>}
    {staff.role === "owner" && <details id="stock-adjustment" className="inventory-workflow-panel inventory-adjustment-panel"><summary><span>−</span><strong>{tr("خصم أو تصحيح مخزون")}</strong><small>{tr("بتوثيق سبب التعديل")}</small></summary><StockAdjustmentForm skus={stockAdjustmentSkus} /></details>}
    <details className="inventory-details" open><summary>{tr("عرض نسخ المنتجات وحالة اعتمادها")}</summary><div className="orders-panel customer-panel"><div className="orders-toolbar"><div className="toolbar-title"><strong>{tr("نسخ المنتجات")}</strong><span>{skus.length}  {tr("مسجلة في هذه القائمة")}</span></div></div>
      <div className="table-scroll"><table className="orders-table inventory-table"><thead><tr><th>SKU</th><th>{tr("المنتج")}</th><th>{tr("الخيار")}</th><th>{tr("المتاح")}</th><th>{tr("محجوز")}</th><th>{tr("السعر")}</th><th>{tr("الحالة")}</th></tr></thead><tbody>
        {skus.map((sku) => {
          const balance = balances.get(sku.id);
          const approved = sku.state === "ready" && sku.price_approved && sku.sample_approved && sku.fulfillment_approved;
          const missing = [
            !sku.price_minor ? tr("أدخل السعر") : !sku.price_approved ? tr("اعتمد السعر") : "",
            !sku.sample_approved ? tr("اعتمد العينة") : "",
            !sku.fulfillment_approved ? tr("اعتمد التجهيز والتغليف") : "",
          ].filter(Boolean);
          const status = approved ? ((balance?.on_hand ?? 0) - (balance?.reserved ?? 0) > 0 ? tr("متاح للبيع") : tr("نفد المخزون · أضف كمية")) : missing[0];
          return <tr key={sku.id}><td dir="ltr" className="sku-cell">{sku.sku_code}</td><td><strong>{snapshotLabel(tr, sku.display_name)}</strong></td><td>{Object.values(sku.options ?? {}).map((value) => optionLabel(tr, String(value))).join(" · ") || "—"}</td><td>{Math.max(0,(balance?.on_hand ?? 0) - (balance?.reserved ?? 0))}</td><td>{balance?.reserved ?? 0}</td><td>{sku.price_minor ? tr("{value0} ج.م", {value0: (sku.price_minor / 100).toLocaleString(tr.numberLocale)}) : "—"}</td><td><span className={`stock-state ${approved ? "stock-state-ready" : "stock-state-pending"}`}>{status}</span>{missing.length > 1 && <small className="stock-next-step">{tr("أيضًا:")} {missing.slice(1).join("، ")}</small>}</td></tr>;
        })}
        {skus.length === 0 && <tr><td colSpan={7} className="empty-results">{tr("لسه مفيش SKU مسجلة.")}</td></tr>}
      </tbody></table></div><footer className="table-footer"><span>{tr("الكميات من قاعدة البيانات.")}</span></footer>
    </div></details>
    <details className="inventory-details"><summary>{tr("عرض آخر حركات المخزون")} · {movementsResult.data?.length ?? 0}</summary><div className="orders-panel customer-panel">
      <div className="table-scroll"><table className="orders-table"><thead><tr><th>SKU</th><th>{tr("الحركة")}</th><th>{tr("الكمية")}</th><th>{tr("السبب")}</th><th>{tr("التاريخ")}</th></tr></thead><tbody>
        {(movementsResult.data ?? []).map((movement) => <tr key={movement.id}><td dir="ltr">{skus.find((sku) => sku.id === movement.sku_id)?.sku_code ?? "—"}</td><td>{({ received: tr("استلام"), adjusted: tr("تعديل"), reserved: tr("حجز"), released: tr("تحرير"), consumed: tr("صرف"), damaged: tr("تالف") } as Record<string, string>)[movement.kind] ?? movement.kind}</td><td>{movement.quantity}</td><td>{movement.reason}</td><td>{new Intl.DateTimeFormat(tr.numberLocale, { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(movement.created_at))}</td></tr>)}
        {!movementsResult.data?.length && <tr><td colSpan={5} className="empty-results">{tr("لسه مفيش حركات مخزون.")}</td></tr>}
      </tbody></table></div>
    </div></details>
    {staff.role === "owner" && <details id="smart-items" className="inventory-workflow-panel inventory-registry-panel"><summary><span>▣</span><strong>{tr("سجل القطع وQR")}</strong><small>{tr("افتحه لمراجعة القطع الفريدة")}</small></summary><SmartItemsRegistry /></details>}
  </section></AdminShell>;
}
