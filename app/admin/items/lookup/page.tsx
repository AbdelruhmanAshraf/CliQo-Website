import Link from "next/link";
import { AdminShell } from "../../admin-shell";
import { getCopy } from "@/i18n/server";
import { requireStaff } from "@/lib/admin";
import { getDb } from "@/lib/db";
import { activationCodeForPrint, activationHash, engravingId } from "@/lib/print-piece-identity";

export const dynamic = "force-dynamic";

export default async function ItemCodeLookup({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { staff } = await requireStaff(["owner", "admin"]);
  const tr = await getCopy();
  const param = (await searchParams).id;
  const id = typeof param === "string" ? param.trim() : "";
  const normalized = id.replaceAll("-", "").toLowerCase();
  const valid = /^[0-9a-f]{12}$/.test(normalized) || /^[0-9a-f]{32}$/.test(normalized);
  let matches: { public_id: string; display_name: string; state: string; print_nonce: string | null; token_hash: string | null; consumed_at: string | null }[] = [];
  if (valid) {
    const result = await getDb().query<typeof matches[number]>(`
      select i.public_id::text,s.display_name,i.state::text,t.print_nonce::text,t.token_hash,t.consumed_at::text
      from public.smart_items i join public.product_skus s on s.id=i.sku_id
      left join public.smart_item_activation_tokens t on t.smart_item_id=i.id
      where not s.checkout_test and left(replace(i.public_id::text,'-',''),length($1))=$1
      limit 2`, [normalized]);
    matches = result.rows;
  }
  const item = matches.length === 1 ? matches[0] : null;
  let code: string | null = null;
  if (item?.print_nonce !== null && item?.print_nonce !== undefined && item.token_hash) {
    try {
      const candidate = activationCodeForPrint(item.public_id, Number(item.print_nonce));
      if (activationHash(candidate) === item.token_hash) code = candidate;
    } catch { /* The saved token cannot be reproduced with the current key. */ }
  }
  return <AdminShell staffName={staff.display_name} staffRole={staff.role}><section className="ops-content">
    <div className="ops-heading"><div><p className="ops-eyebrow">{tr("المخزون والتجهيز")}</p><h1>{tr("البحث عن كود التفعيل")}</h1><p>{tr("طابق الـID المحفور على القطعة مع كودها قبل التغليف.")}</p></div><Link href="/cliqo-control/inventory">{tr("العودة للمخزون")}</Link></div>
    <div className="orders-panel customer-panel" style={{padding: 20}}>
      <form method="get" style={{display: "flex", flexWrap: "wrap", gap: 10}}><label htmlFor="lookup-id">{tr("ID القطعة")}</label><input id="lookup-id" name="id" dir="ltr" autoComplete="off" defaultValue={id} maxLength={36} required placeholder="ABCDEF123456"/><button className="save-note" type="submit">{tr("بحث")}</button></form>
      {id && !valid && <p role="alert">{tr("اكتب الـID المحفور المكوّن من ١٢ حرفًا ورقمًا، أو الـID الكامل.")}</p>}
      {valid && matches.length === 0 && <p role="status">{tr("لم نجد قطعة بهذا الـID. راجع الحروف والأرقام وحاول تاني.")}</p>}
      {matches.length > 1 && <p role="alert">{tr("الـID المختصر يطابق أكثر من قطعة. استخدم الـID الكامل.")}</p>}
      {item && <div style={{marginTop: 20}}><p>{tr("المنتج")}: <strong>{item.display_name}</strong></p><p>{tr("ID القطعة")}: <bdi>{engravingId(item.public_id)}</bdi></p><p>{tr("كود التفعيل")}: <strong dir="ltr" style={{fontSize: 24, letterSpacing: ".15em"}}>{code ?? "—"}</strong></p>{!code && <p role="status">{tr("الكود الأصلي غير متاح للاسترجاع لهذه القطعة. راجع سجل القطعة قبل إعادة إصداره.")}</p>}{item.consumed_at && <p>{tr("تم استخدام كود التفعيل لهذه القطعة بالفعل.")}</p>}</div>}
    </div>
  </section></AdminShell>;
}
