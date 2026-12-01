import { OrderDeliveryTimeline } from "@/app/order-delivery-timeline";
import Link from "next/link";
import { getCopy } from "@/i18n/server";
import { getDb } from "@/lib/db";
import { catalogDesigns } from "@/lib/catalog-designs";
import { productPhotos } from "@/lib/product-photos";
import { engravingId } from "@/lib/print-piece-identity";
import styles from "./order-tracker.module.css";

export async function CustomerOrderTracker({ userId }: { userId: string }) {
  const tr = await getCopy();
  const ar = tr.locale === "ar";
  const { rows } = await getDb().query<{
    reference: string; state: string; name: string; family: string | null;
    face: string; variant: string; item_ids: string[]; shipment_tracking_number: string | null;
  }>(`
    select o.order_reference as reference,o.state::text,o.shipment_tracking_number,l.product_name_snapshot as name,
      f.family_key as family,l.options_snapshot->>'face' as face,l.options_snapshot->>'variant' as variant,
      array(select i.public_id::text from public.smart_items i join public.order_lines il on il.id=i.order_line_id
        where il.order_id=o.id order by i.created_at,i.id) as item_ids
    from public.orders o
    join lateral (select * from public.order_lines l where l.order_id=o.id order by l.created_at,l.id limit 1) l on true
    left join public.product_skus s on s.id=l.sku_id
    left join public.product_families f on f.id=s.product_family_id
    where o.buyer_user_id=$1 and o.payment_method<>'test'
    order by o.created_at desc limit 10
  `, [userId]);
  if (!rows.length) return null;
  return <section className={styles.orders}>
    <h2>{ar ? "طلباتك" : "Your orders"}</h2>
    {rows.map(order => {
      const family = order.family === "pvc-card" ? "card" : order.family ?? "";
      const image = catalogDesigns[family]?.find(d => d.face === order.face && d.variant === order.variant)?.images.find(i => i.kind === "mockup")?.src ?? productPhotos[family];
      return <article key={order.reference} className={styles.card}>
        {image && <img src={image} alt="" className={styles.image} />}
        <div className={styles.detail}>
          <h3>{order.name}</h3>
          <Link href={`/orders/${order.reference}`}>{ar ? "تفاصيل الطلب" : "Order details"} <bdi>{order.reference}</bdi></Link>
          <OrderDeliveryTimeline state={order.state} />
          {order.shipment_tracking_number && <p>{ar ? "رقم التتبع" : "Tracking number"} <bdi>{order.shipment_tracking_number}</bdi></p>}
          {order.item_ids.length > 0 && <details><summary>{ar ? "أرقام القطع" : "Piece IDs"}</summary><p>{order.item_ids.map(id => <bdi key={id}>{engravingId(id)} </bdi>)}</p></details>}
        </div>
      </article>;
    })}
  </section>;
}
