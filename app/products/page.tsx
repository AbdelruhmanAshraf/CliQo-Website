import Image from 'next/image';
import Link from 'next/link';
import { LuArrowUpRight, LuX } from 'react-icons/lu';
import { getCopy } from '@/i18n/server';
import { getCatalogProducts, type CatalogProduct } from '@/lib/catalog';
import { designsForProduct, type CatalogDesign } from '@/lib/catalog-designs';
import { getSaleSkus } from '@/lib/sale-skus';
import { hasTestCheckoutSession } from '@/lib/test-checkout-session';
import { CatalogCard } from './catalog-card';
import { SiteNav } from '../site-nav';
import { MarketingFooter } from '../marketing-footer';
import { CatalogFilters } from './catalog-filters';
import { catalogFaces, catalogHref, catalogUses, matchesCatalog, type CatalogFacet } from './catalog-options';
import './shop-discovery.css';

type DesignCard = {
  product: CatalogProduct;
  designs: CatalogDesign[];
  facet: CatalogFacet;
};

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { locale } = await getCopy();
  return {
    title: locale === 'ar' ? 'المنتجات' : 'Products',
    description: locale === 'ar' ? 'منتجات CliQo الذكية وتصميماتها.' : 'CliQo smart products and designs.',
  };
}

function expandProducts(products: CatalogProduct[], ar: boolean): DesignCard[] {
  return products.flatMap(product => {
    const groups = new Map<string, CatalogDesign[]>();
    for (const design of designsForProduct(product)) {
      groups.set(design.group, [...(groups.get(design.group) ?? []), design]);
    }
    if (!groups.size) groups.set('', []);
    return Array.from(groups.values(), designs => {
      const design = designs[0];
      return {
        product,
        designs,
        facet: {
          family: product.slug,
          use: design?.categoryAr ?? product.category,
          useLabel: ar ? design?.categoryAr ?? product.category : design?.categoryEn ?? product.categoryEn,
          face: design?.group ?? '',
          faceLabel: ar ? design?.nameAr : design?.nameEn,
        },
      };
    });
  });
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const [{ locale }, products, params, testMode] = await Promise.all([getCopy(), getCatalogProducts(), searchParams, hasTestCheckoutSession()]);
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => ar ? arabic : english;
  const cards = expandProducts(products, ar);
  const facets = cards.map(card => card.facet);
  const families = products.map(product => ({ value: product.slug, label: ar ? product.name : product.nameEn }));
  const selectedFamily = families.find(option => option.value === params.family);
  const family = selectedFamily?.value ?? '';
  const selectedUse = catalogUses(facets, family).find(option => option.value === params.use);
  const use = selectedUse?.value ?? '';
  const selectedFace = catalogFaces(facets, family, use).find(option => option.value === params.face);
  const selection = { family, use, face: selectedFace?.value ?? '' };
  const filtered = cards.filter(card => matchesCatalog(selection, card.facet));
  const filteredProducts = Array.from(new Set(filtered.map(card => card.product.familyKey)));
  const saleSkus = new Map(await Promise.all(filteredProducts.map(async key => [key, await getSaleSkus(key)] as const)));
  const title = [selectedFamily?.label, selectedUse?.label].filter(Boolean).join(' · ') || t('تصميمات CliQo', 'CliQo designs');
  const quickFamilies = [{ value: '', label: t('كل القطع', 'All products') }, ...families];
  const showCollections = products.length > 1 && !family && !use && !selectedFace;

  return (
    <>
      <SiteNav />
      <main className="new-catalog shop-catalog">
        <nav className="store-breadcrumb" aria-label={t('مسار الصفحة', 'Breadcrumb')}>
          <Link href="/">{t('الرئيسية', 'Home')}</Link><span>/</span><strong>{t('المنتجات', 'Products')}</strong>
        </nav>
        <header className="shop-catalog-heading">
          <h1>{title}</h1>
          {!family && !use && <p>{t('اختار القطعة والتصميم المناسبين لاستخدامك.', 'Find the right product and design for what you do.')}</p>}
        </header>
        {showCollections ? (
          <nav className="shop-collection-links" aria-label={t('تصفّح حسب نوع القطعة', 'Browse by product type')}>
            {products.map(product => {
              const groupCards = cards.filter(card => card.product.slug === product.slug);
              const cover = groupCards.find(card => card.designs[0]?.face === 'all-in-one')?.designs[0]?.images[0]?.src ?? product.images[0];
              return (
                <Link key={product.slug} href={catalogHref({ family: product.slug })}>
                  <span className="shop-collection-thumbnail">
                    {cover && <Image src={cover} alt="" fill sizes="(max-width: 700px) 28vw, 120px" unoptimized={cover.startsWith('http')} />}
                  </span>
                  <span className="shop-collection-caption">
                    <strong>{ar ? product.name : product.nameEn}</strong>
                    <small>{groupCards.length} {t('تصميم', groupCards.length === 1 ? 'design' : 'designs')}</small>
                  </span>
                  <LuArrowUpRight aria-hidden="true" />
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav className="shop-family-tabs" aria-label={t('تصفّح حسب نوع القطعة', 'Browse by product type')}>
            {quickFamilies.map(option => {
              const keepUse = catalogUses(facets, option.value).some(item => item.value === use);
              const href = catalogHref({ family: option.value, use: keepUse ? use : '' });
              return (
                <Link key={option.value} href={href} scroll={false} aria-current={family === option.value ? 'true' : undefined}>
                  {option.label}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="shop-filter-bar">
          <span role="status">{filtered.length} {t('تصميم', filtered.length === 1 ? 'design' : 'designs')}</span>
          <CatalogFilters selection={selection} families={families} facets={facets} arabic={ar} />
        </div>
        {(selectedUse || selectedFace) && (
          <div className="shop-filter-chips" aria-label={t('الفلاتر المختارة', 'Active filters')}>
            {selectedUse && (
              <Link href={catalogHref({ family })} scroll={false} aria-label={t(`مسح فلتر ${selectedUse.label}`, `Remove ${selectedUse.label} filter`)}>
                {selectedUse.label}<LuX aria-hidden="true" />
              </Link>
            )}
            {selectedFace && (
              <Link href={catalogHref({ family, use })} scroll={false} aria-label={t(`مسح فلتر ${selectedFace.label}`, `Remove ${selectedFace.label} filter`)}>
                {selectedFace.label}<LuX aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
        {filtered.length ? (
          <div className="shop-card-grid">
            {filtered.map(card => <CatalogCard key={`${card.product.slug}-${card.facet.face}`} product={card.product} designs={card.designs} skus={saleSkus.get(card.product.familyKey) ?? []} ar={ar} testMode={testMode} />)}
          </div>
        ) : (
          <section className="shop-catalog-empty">
            <h2>{t('مفيش تصميمات في الاختيار ده', 'No designs in this selection')}</h2>
            <Link href="/products">{t('شوف كل المنتجات', 'Browse all products')}</Link>
          </section>
        )}
        {filtered.length > 0 && (
          <p className="shop-catalog-note">
            {t('الصور استرشادية. أكواد QR المصوّرة للمعاينة.', 'Images are illustrative. Pictured QR graphics are for preview.')}
          </p>
        )}
      </main>
      <MarketingFooter />
    </>
  );
}
