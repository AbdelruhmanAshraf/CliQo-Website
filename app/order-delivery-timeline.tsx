import { getCopy } from "@/i18n/server";
import styles from "./dashboard/order-tracker.module.css";

export async function OrderDeliveryTimeline({ state }: { state: string }) {
  const tr = await getCopy();
  const ar = tr.locale === "ar";
  if (state === "cancelled") return <p>{ar ? "ملغي" : "Cancelled"}</p>;
  if (state === "returned") return <p>{ar ? "مرتجع" : "Returned"}</p>;
  const stages = ar ? ["تم الطلب", "تم الشحن", "خرج للتوصيل", "تم التسليم"]
    : ["Ordered", "Shipped", "Out for delivery", "Delivered"];
  const step = ({ shipped: 1, out_for_delivery: 2, delivered: 3 } as Record<string, number>)[state] ?? 0;
  return <ol className={styles.timeline} aria-label={ar ? "تتبع الطلب" : "Order tracking"}>
    {stages.map((label, index) => <li key={label} data-done={index <= step} aria-current={index === step ? "step" : undefined}>{label}</li>)}
  </ol>;
}
