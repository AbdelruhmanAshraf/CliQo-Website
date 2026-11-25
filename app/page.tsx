import Image from 'next/image';
import Link from 'next/link';
import {LuArrowLeft, LuArrowRight, LuArrowUpRight} from 'react-icons/lu';
import {getCopy} from '@/i18n/server';
import {getCatalogProducts} from '@/lib/catalog';
import {designsForProduct} from '@/lib/catalog-designs';
import {SiteNav} from './site-nav';
import {MarketingFooter} from './marketing-footer';
import {catalogHref} from './products/catalog-options';
import {setupPaths, storefrontImage} from './store-setup';
import './products/shop-discovery.css';

export const dynamic='force-dynamic';
const familyOrder=['stand','coaster','card'];
const familyNotes = {
  stand: ['للكاونتر والاستقبال', 'For counters and receptions'],
  coaster: ['للطاولات', 'For tables'],
  card: ['للمقابلات والشغل', 'For meetings and work'],
} as const;

const shopUses = [
  { use: 'التقييمات', ar: 'تقييمات Google', en: 'Google reviews', image: 'goal-reviews' },
  { use: 'صفحة روابط', ar: 'صفحة روابط', en: 'Link page', image: 'goal-links' },
  { use: 'التواصل الاجتماعي', ar: 'حسابات التواصل', en: 'Social profiles', image: 'goal-social' },
  { use: 'الدفع للتاجر', ar: 'بيانات الدفع للتاجر', en: 'Merchant payment details', image: 'goal-payment' },
];

export default async function Home(){
  const tr=await getCopy();const ar=tr.locale==='ar';const pick=(arabic:string,english:string)=>ar?arabic:english;
  const products = await getCatalogProducts();
  const featuredFamilies = familyOrder.flatMap(slug => products.filter(product => product.slug === slug));
  const designsByFamily = new Map(products.map(product => [product.slug, designsForProduct(product)]));
  const cardAvailable = featuredFamilies.some(product => product.slug === 'card');
  const Forward = ar ? LuArrowLeft : LuArrowRight;
  const onlyPhoto = featuredFamilies[0]?.images[0];
  const availableUses = new Set(Array.from(designsByFamily.values()).flat().map(design => design.categoryAr));
  const useCases = shopUses.filter(item => availableUses.has(item.use));
  return <><SiteNav/><main className="campaign-home">
    <section className="shop-home-hero" aria-labelledby="shop-home-title">
      <figure className={cardAvailable ? 'shop-hero-visual' : 'shop-hero-visual shop-hero-visual--fallback'}>
        {cardAvailable ? (
          <picture>
            <source media="(max-width: 620px)" srcSet="/campaigns/home/hero-tap-portrait.webp" width={900} height={1125} />
            <img src="/campaigns/home/hero-tap-wide.webp" width={1740} height={744} fetchPriority="high" alt={pick('تصوّر لطريقة استخدام كارت كليكو الذكي مع الموبايل', 'Illustration of tapping a CliQo smart card with a phone')} />
          </picture>
        ) : onlyPhoto ? (
          <Image src={onlyPhoto} alt={ar ? featuredFamilies[0].name : featuredFamilies[0].nameEn} fill sizes="100vw" fetchPriority="high" unoptimized={onlyPhoto.startsWith('http')} />
        ) : <span className="campaign-empty-art" aria-hidden="true" />}
        {(cardAvailable || onlyPhoto) && <figcaption>{pick('تصوّر للاستخدام', 'Illustrative scene')}</figcaption>}
      </figure>
      <div className="shop-hero-copy">
        <div>
          <h1 id="shop-home-title">{pick('خلّي الوصول لنشاطك أسهل.', 'Make your business one tap away.')}</h1>
          <p>{pick('تقييمات Google وروابطك وبيانات التواصل، بلمسة أو مسحة.', 'Google reviews, links and contact details in a tap or a scan.')}</p>
        </div>
        <Link href="/products" className="shop-hero-button">
          {pick('تصفّح المنتجات', 'Browse products')} <Forward aria-hidden="true" />
        </Link>
      </div>
    </section>

    {featuredFamilies.length > 0 && (
      <section className="shop-home-families campaign-width" aria-labelledby="campaign-families-title">
        <div className="shop-home-heading">
          <h2 id="campaign-families-title">{pick('اختار القطعة اللي تناسبك', 'Find your smart product')}</h2>
          <Link href="/products">{pick('كل التصميمات', 'All designs')} <Forward aria-hidden="true" /></Link>
        </div>
        <div className="shop-category-grid">
          {featuredFamilies.map(product => {
            const notes = familyNotes[product.slug as keyof typeof familyNotes];
            const designs = designsByFamily.get(product.slug) ?? [];
            const image = designs.find(design => design.face === 'all-in-one')?.images[0]?.src ?? product.images[0];
            const count = new Set(designs.map(design => design.group)).size;
            return (
              <Link className={`shop-category shop-category--${product.slug}`} key={product.slug} href={catalogHref({family:product.slug})}>
                <div className="shop-category-image">
                  <Image src={image} alt="" fill sizes="(max-width: 620px) 65vw, (max-width: 1250px) 33vw, 435px" unoptimized={image.startsWith('http')} />
                </div>
                <div className="shop-category-label">
                  <div>
                    <p>{ar ? notes[0] : notes[1]}</p>
                    <h3>{ar ? product.name : product.nameEn}</h3>
                    {count > 0 && <span>{count} {pick('تصميم', count === 1 ? 'design' : 'designs')}</span>}
                  </div>
                  <span className="shop-category-arrow"><Forward aria-hidden="true" /></span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    )}
    {useCases.length > 0 && (
      <section className="shop-home-uses campaign-width" aria-labelledby="campaign-use-title">
        <div className="shop-home-heading"><h2 id="campaign-use-title">{pick('تسوّق حسب الهدف', 'Shop by goal')}</h2></div>
        <div className="shop-goal-grid">
          {useCases.map(({use, ar: labelAr, en, image}) => (
            <Link key={use} href={catalogHref({use})}>
              <span className="shop-goal-photo"><Image src={storefrontImage(image)} alt="" fill sizes="(max-width: 700px) 46vw, 280px" /></span>
              <span className="shop-goal-label"><strong>{pick(labelAr, en)}</strong><LuArrowUpRight aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>
    )}
    <section className="shop-home-setup campaign-width" aria-labelledby="campaign-setup-title">
      <div className="shop-home-heading">
        <h2 id="campaign-setup-title">{pick('اختار طريقة التجهيز', 'Choose how to set up your item')}</h2>
      </div>
      <div className="shop-home-setup-grid">
        {setupPaths.map(path => (
          <a href={`/how-it-works#${path.id}`} key={path.id}>
            <span className="shop-setup-photo"><Image src={storefrontImage(path.image)} alt="" fill sizes="(max-width: 700px) 130px, 390px" /></span>
            <span className="shop-setup-copy"><strong>{path.title[ar ? 0 : 1]}</strong><small>{path.summary[ar ? 0 : 1]}</small></span>
            <Forward aria-hidden="true" />
          </a>
        ))}
      </div>
      <Link href="/how-it-works" className="campaign-text-link">{pick('شوف التجربة خطوة بخطوة', 'See how it works')} <Forward aria-hidden="true" /></Link>
    </section>
    <section className="campaign-questions campaign-width" aria-labelledby="home-questions">
      <div className="shop-home-heading"><h2 id="home-questions">{pick('أسئلة قبل ما تختار', 'Before you choose')}</h2></div>
      <div className="campaign-question-list">
        <details>
          <summary>{pick('هل الزائر محتاج تطبيق أو حساب؟', 'Does the visitor need an app or account?')}</summary>
          <p>{pick('الزائر بيفتح الرابط من المتصفح بعد لمسة NFC أو مسحة QR. حساب كليكو لإدارة القطعة.', 'Visitors open the destination in their browser after tapping NFC or scanning the QR. Owners use a CliQo account to manage the item.')}</p>
        </details>
        <details>
          <summary>{pick('لو غيرت الرابط، هحتاج أطبع QR جديد؟', 'Do I need a new QR when my link changes?')}</summary>
          <p>{pick('الـQR المطبوع بيفتح رابط كليكو ثابت للقطعة. تقدر تغيّر وجهته من لوحة العميل حسب الاستخدام المطبوع عليها.', 'The printed QR points to a stable CliQo item URL. Change its destination in your dashboard within its printed use.')}</p>
        </details>
      </div>
    </section>
    </main><MarketingFooter/></>;
}
