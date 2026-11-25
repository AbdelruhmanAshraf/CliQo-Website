import Link from 'next/link';
import { getCopy } from '@/i18n/server';
import { getPublishedPolicyKeys, STORE_POLICIES } from '@/lib/store-policies';
import { CliqoLogo } from './cliqo-logo';

export async function MarketingFooter() {
  const tr = await getCopy();
  const publishedPolicies = await getPublishedPolicyKeys(tr.locale);

  return (
    <footer className="st-footer">
      <div className="st-footer-main">
        <div className="st-footer-brand">
          <Link href="/" aria-label={tr('CliQo الرئيسية')}><CliqoLogo width={120} variant="light" /></Link>
          <strong lang="en" dir="ltr">One Click .. You’re There</strong>
        </div>
        <nav className="st-footer-links" aria-label={tr('التنقل السريع')}>
          <Link href="/products">{tr('المنتجات')}</Link>
          <Link href="/how-it-works">{tr('كيف تعمل')}</Link>
          <Link href="/activate">{tr('تفعيل قطعة')}</Link>
          <Link href="/faq">{tr('الأسئلة الشائعة')}</Link>
          <Link href="/contact">{tr('اتصل بنا')}</Link>
        </nav>
      </div>
      <div className="st-footer-bottom">
        <span>© {new Date().getFullYear()} {tr('CliQo | كليكو')}</span>
        {publishedPolicies.length === 4 && (
          <div className="st-footer-policies">
            {STORE_POLICIES.filter(policy => publishedPolicies.includes(policy.key)).map(policy => (
              <Link key={policy.key} href={`/policies/${policy.key}`}>{tr(policy.title)}</Link>
            ))}
          </div>
        )}
      </div>
    </footer>
  );
}
