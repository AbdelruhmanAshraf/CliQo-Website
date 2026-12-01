import Image from 'next/image';
import Link from 'next/link';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { getCopy } from '@/i18n/server';
import { SiteNav } from '../site-nav';
import { MarketingFooter } from '../marketing-footer';
import { setupPaths, storefrontImage } from '../store-setup';
import './guide.css';

export async function generateMetadata() {
  const { locale } = await getCopy();
  return locale === 'ar'
    ? { title: 'كيف تعمل كليكو', description: 'اختار قطعتك، فعّلها، واعرف إزاي عميلك يفتح رابطك بلمسة أو مسحة.' }
    : { title: 'How CliQo works', description: 'Choose your item, activate it, and share your destination in a tap or scan.' };
}

export default async function HowItWorksPage() {
  const { locale } = await getCopy();
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => ar ? arabic : english;
  const Forward = ar ? LuArrowLeft : LuArrowRight;
  return (
    <>
      <SiteNav />
      <main className="cliqo-guide">
        <section className="guide-hero" aria-labelledby="guide-title">
          <div className="guide-image">
            <Image src={storefrontImage('guide-tap')} fill sizes="(max-width: 760px) 95vw, 560px" preload
              alt={t('تصوّر لموبايل قريب من ستاند كليكو', 'Illustration of a phone held near a CliQo stand')} />
          </div>
          <div className="guide-hero-copy">
            <h1 id="guide-title">{t('إزاي كليكو بتشتغل؟', 'How does CliQo work?')}</h1>
            <p>{t('عميلك يقرّب موبايله من القطعة أو يمسح الـQR بالكاميرا. الرابط اللي اخترته بيفتح على موبايله.', 'Your customer holds their phone near the item or scans its QR with their camera. The destination you chose opens on their phone.')}</p>
            <Link href="/products" className="guide-action">{t('تصفّح المنتجات', 'Browse products')} <Forward aria-hidden="true" /></Link>
          </div>
        </section>

        <section className="guide-section" aria-labelledby="guide-setup">
          <h2 id="guide-setup">{t('١. اختار القطعة وطريقة التجهيز', '1. Pick your item and setup')}</h2>
          <div className="guide-paths">
            {setupPaths.map(path => (
              <article key={path.id} id={path.id}>
                <div className="guide-image"><Image src={storefrontImage(path.image)} alt="" fill sizes="(max-width: 760px) 130px, 380px" /></div>
                <div><h3>{path.title[ar ? 0 : 1]}</h3><p>{path.detail[ar ? 0 : 1]}</p></div>
              </article>
            ))}
          </div>
        </section>
        <section className="guide-section guide-feature" aria-labelledby="guide-claim">
          <div className="guide-image">
            <Image src={storefrontImage('guide-activate')} alt={t('تصوّر لكود التفعيل المرفق مع القطعة', 'Illustration of the activation code included with the item')} fill sizes="(max-width: 760px) 95vw, 550px" />
          </div>
          <div>
            <h2 id="guide-claim">{t('٢. فعّل قطعتك بعد الاستلام', '2. Activate your item after delivery')}</h2>
            <p>{t('سجّل دخولك وأدخل كود التفعيل الخاص المكوّن من ٦ أرقام الموجود على ظهر كارت الشكر. للقالب الجاهز، اختار وجهتك واستخدم الدليل لبرمجة NFC.', 'Sign in and enter the private six-digit activation code on the back of the thank-you card. For a ready template, choose a destination and follow the guide to program NFC.')}</p>
            <div className="guide-links">
              <Link href="/activate">{t('فعّل قطعة', 'Activate an item')} <Forward aria-hidden="true" /></Link>
              <Link href="/guides">{t('دليل برمجة NFC', 'NFC programming guide')}</Link>
            </div>
          </div>
        </section>
        <section className="guide-section guide-feature" aria-labelledby="guide-share">
          <div className="guide-image"><Image src={storefrontImage('goal-links')} alt="" fill sizes="(max-width: 760px) 95vw, 550px" /></div>
          <div>
            <h2 id="guide-share">{t('٣. جرّبها وشاركها', '3. Test it and share it')}</h2>
            <p>{t('جرّب اللمسة أو المسحة على موبايلك. تقدر تعدّل الوجهة أو أزرار صفحة الروابط من لوحة العميل، والـQR المطبوع يفضل شغّال بنفس رابط القطعة.', 'Try tapping or scanning with your phone. Update your destination or link page buttons in the dashboard. The printed QR keeps the same item URL.')}</p>
            <div className="guide-links"><Link href="/dashboard">{t('افتح لوحة العميل', 'Open your dashboard')} <Forward aria-hidden="true" /></Link></div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </>
  );
}
