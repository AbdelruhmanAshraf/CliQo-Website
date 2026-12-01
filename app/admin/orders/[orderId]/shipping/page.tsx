import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStaff, type StaffRole } from "@/lib/admin";
import { getCopy } from "@/i18n/server";
import { getDb } from "@/lib/db";
import { activationCodeForPrint, activationHash, engravingId } from "@/lib/print-piece-identity";
import { AdminShell } from "../../../admin-shell";
import { orderStatusLabels, type OrderStatus } from "../../../data";
import { changeOrderStatus } from "../../actions";

export const dynamic = "force-dynamic";
const handlers: readonly StaffRole[] = ["owner", "admin", "operations", "fulfillment"];

export default async function ShippingPage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ orderId }, { error }, tr, { staff }] = await Promise.all([params, searchParams, getCopy(), requireStaff()]);
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(orderId)) notFound();
  const [orderResult, itemsResult] = await Promise.all([
    getDb().query<{
      order_reference: string; customer_name_snapshot: string; phone_snapshot: string;
      shipping_address: Record<string, string>; state: OrderStatus; total_minor: number; payment_method: string; shipment_tracking_number: string | null;
    }>("select order_reference,customer_name_snapshot,phone_snapshot,shipping_address,state,total_minor,payment_method,shipment_tracking_number from public.orders where id=$1", [orderId]),
    getDb().query<{ public_id: string; print_nonce: string | null; token_hash: string | null; name: string }>(
      "select i.public_id,t.print_nonce,t.token_hash,l.product_name_snapshot as name from public.smart_items i join public.order_lines l on l.id=i.order_line_id left join public.smart_item_activation_tokens t on t.smart_item_id=i.id where l.order_id=$1", [orderId],
    ),
  ]);
  const order = orderResult.rows[0];
  if (!order) notFound();
  const next = (["confirmed", "ready_to_ship"].includes(order.state) ? "shipped"
    : order.state === "shipped" ? "out_for_delivery" : order.state === "out_for_delivery" ? "delivered" : null) as OrderStatus | null;
  async function advance() {
    "use server";
    if (!next) return;
    const result = await changeOrderStatus(orderId, next, order.state);
    redirect(`/cliqo-control/orders/${orderId}/shipping${result.ok ? "" : "?error=state"}`);
  }
  async function saveTracking(form: FormData) {
    "use server";
    await requireStaff(handlers);
    const value = String(form.get("trackingNumber") ?? "").trim();
    if (value.length > 80) redirect(`/cliqo-control/orders/${orderId}/shipping?error=tracking`);
    await getDb().query("update public.orders set shipment_tracking_number=$2 where id=$1 and archived_at is null", [orderId, value || null]);
    redirect(`/cliqo-control/orders/${orderId}/shipping`);
  }
  return <AdminShell staffName={staff.display_name} staffRole={staff.role}><section className="ops-content">
    <header className="ops-heading"><div><h1>{tr("الشحن")} <bdi>{order.order_reference}</bdi></h1><p>{tr(orderStatusLabels[order.state])}</p></div><Link className="export-button" href="/cliqo-control/orders">{tr("رجوع للطلبات")}</Link></header>
    <section className="orders-panel shipping-panel">
      <h2>{tr("بيانات التوصيل")}</h2>
      <p>{order.customer_name_snapshot} · <bdi>{order.phone_snapshot}</bdi></p>
      <p>{[order.shipping_address.governorate, order.shipping_address.city, order.shipping_address.street].filter(Boolean).join("، ")}</p>
      <p>{tr("مبلغ التحصيل")} · {tr.money(order.payment_method === "cod" ? order.total_minor / 100 : 0)}</p>
      {order.payment_method === "test" && <p>{tr("طلب اختبار بدون شحن فعلي")}</p>}
      {handlers.includes(staff.role) && <form action={saveTracking}><label>{tr("رقم التتبع")} <input name="trackingNumber" maxLength={80} defaultValue={order.shipment_tracking_number ?? ""} /></label> <button className="export-button">{tr("حفظ")}</button></form>}
      {error && <p role="alert">{tr("تعذر تحديث حالة الشحنة. راجع الطلب وحاول مرة تانية.")}</p>}
      {next && handlers.includes(staff.role) && <form action={advance}><button className="export-button">{tr(orderStatusLabels[next])}</button></form>}
    </section>
    <section className="orders-panel shipping-panel" id="pieces">
      <h2>{tr("القطع وأكواد التفعيل")}</h2>
      {itemsResult.rows.map(item => {
        const code = item.print_nonce === null ? null : activationCodeForPrint(item.public_id, Number(item.print_nonce));
        return <details key={item.public_id}><summary>{item.name} · <bdi>{engravingId(item.public_id)}</bdi></summary>
          <p>{tr("اكتب الكود على ظهر كارت الشكر")} · <bdi>{code && activationHash(code) === item.token_hash ? code : "—"}</bdi></p>
        </details>;
      })}
    </section>
  </section></AdminShell>;
}
