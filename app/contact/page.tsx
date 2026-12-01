import { getCopy } from '@/i18n/server';
import Link from "next/link";
import { CliqoLogo } from "../cliqo-logo";
import { SiteNav } from "../site-nav";
import { MarketingFooter } from "../marketing-footer";
import { getDb } from "@/lib/db";
import styles from "./contact.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const tr = await getCopy();
  return { title: tr("تواصل مع CliQo | CliQo"), description: tr("حالة الطلبات والدعم الرسمي لمنتجات CliQo.") };
}

export default async function ContactPage() {
  const tr = await getCopy();
  const ar = tr.locale === "ar";
  let support: { support_channel_ready: boolean; support_email: string | null; support_whatsapp: string | null } | null = null;
  try {
    const result = await getDb().query<{ support_channel_ready: boolean; support_email: string | null; support_whatsapp: string | null }>(
      `select support_channel_ready,support_email,support_whatsapp from app_private.checkout_config where id=true`,
    );
    support = result.rows[0] ?? null;
  } catch {
    support = null;
  }

  return <><SiteNav /><main className={styles.page}>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>CliQo · CONTACT</p>
      <h1>{tr("تواصل مع CliQo")}</h1>
      <p>{ar ? "عندك سؤال عن منتج أو طلب؟ تواصل مع كليكو." : "Have a question about a product or an order? Get in touch with CliQo."}</p>
    </section>
    <section className={styles.status}>
      <div className={styles.brand}><CliqoLogo width={150} /></div>
      <div>
        <span className={styles.pill}>{ar ? "خدمة العملاء" : "Customer support"}</span>
        <h2>{support?.support_whatsapp || (support?.support_channel_ready && support.support_email) ? (ar ? "إحنا معاك" : "We’re here to help") : (ar ? "قناة التواصل قيد التجهيز" : "Contact details are being prepared")}</h2>
        <p>{support?.support_whatsapp ? (ar ? "راسلنا على واتساب لو محتاج مساعدة في منتج أو طلب." : "Message us on WhatsApp for help with a product or order.") : (ar ? "تقدر تتصفح المنتجات وتشوف إجابات الأسئلة الشائعة." : "You can browse the products and read our frequently asked questions.")}</p>
        <div className={styles.actions}>
          {support?.support_channel_ready && support.support_email && <a className={styles.primary} href={`mailto:${support.support_email}`}>{tr("راسلنا بالبريد")}</a>}
          {support?.support_whatsapp && <a className={styles.secondary} href={`https://wa.me/${support.support_whatsapp}`} target="_blank" rel="noreferrer">{tr("تواصل عبر واتساب")} <bdi>+{support.support_whatsapp}</bdi></a>}
          {!support?.support_whatsapp && !(support?.support_channel_ready && support.support_email) && <><Link className={styles.primary} href="/products">{tr("تصفّح المنتجات")}</Link><Link className={styles.secondary} href="/faq">{tr("الأسئلة الشائعة")}</Link></>}
        </div>
      </div>
    </section>
  </main><MarketingFooter /></>;
}
