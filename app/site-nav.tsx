'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LuMenu, LuShoppingBag, LuX } from 'react-icons/lu';
import { useCopy } from '@/i18n/client';
import { LanguageSwitcher } from './language-switcher';
import { useCart } from './cart-provider';
import { CliqoLogo } from './cliqo-logo';

export function SiteNav() {
  const tr = useCopy();
  const ar = tr.locale === 'ar';
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const cart = useCart();
  const accountHref = cart.signedIn ? '/dashboard' : '/login';
  const accountLabel = cart.signedIn ? (ar ? 'حسابي' : 'My account') : (ar ? 'دخول / إنشاء حساب' : 'Sign in / Sign up');
  const links = [
    ['/', tr('الرئيسية')],
    ['/products', tr('المنتجات')],
    ['/how-it-works', tr('كيف تعمل')],
    ['/faq', tr('الأسئلة الشائعة')],
    ['/contact', tr('تواصل معنا')],
    [accountHref, accountLabel],
    ['/activate', ar ? 'تفعيل قطعة' : 'Activate an item'],
  ];

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  return <>
    <div className="st-top-strip">
      <span>{tr('منتجات ذكية تربط نشاطك بعالمك الرقمي')}</span>
      <span lang="en" dir="ltr">One Click .. You’re There</span>
    </div>
    <header className="st-site-nav">
      <Link className="st-nav-brand" href="/" aria-label={tr('CliQo — الرئيسية')} onClick={() => setOpen(false)}>
        <CliqoLogo width={146} preload />
      </Link>
      <button ref={toggle} className="st-nav-toggle" type="button" aria-label={open ? tr('إغلاق القائمة') : tr('فتح القائمة')}
        aria-controls="site-main-links" aria-expanded={open} onClick={() => setOpen(value => !value)}>
        {open ? <LuX aria-hidden="true" /> : <LuMenu aria-hidden="true" />}
      </button>
      <nav className={open ? 'st-nav-links open' : 'st-nav-links'} id="site-main-links" aria-label={tr('التنقل الرئيسي')}>
        {links.map(([href, label], index) => (
          <Link key={href} href={href} className={index >= 5 ? 'st-nav-mobile-link' : undefined}
            aria-current={pathname === href ? 'page' : href !== '/' && pathname.startsWith(href + '/') ? 'location' : undefined}
            onClick={() => setOpen(false)}>{label}</Link>
        ))}
      </nav>
      <div className="st-nav-actions">
        <LanguageSwitcher />
        <Link className="st-nav-account" href={accountHref}>{accountLabel}</Link>
        <Link className="st-nav-cart" href="/cart" onClick={() => setOpen(false)}
          aria-label={cart.count ? tr('السلة، {value0} منتجات', {value0: cart.count}) : tr('السلة')}>
          <LuShoppingBag aria-hidden="true" />{cart.count > 0 && <span>{cart.count}</span>}
        </Link>
      </div>
    </header>
    {open && <div className="st-nav-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
  </>;
}
