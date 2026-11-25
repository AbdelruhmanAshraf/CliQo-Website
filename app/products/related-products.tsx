import { getCopy } from '@/i18n/server';
import type { CatalogProduct } from '@/lib/catalog';
import { designsForProduct } from '@/lib/catalog-designs';
import { getSaleSkus } from '@/lib/sale-skus';
import { hasTestCheckoutSession } from '@/lib/test-checkout-session';
import { CatalogCard } from './catalog-card';
import { RelatedProductSlider } from './related-product-slider';

export async function RelatedProducts({ products, current }: { products: CatalogProduct[]; current: string }) {
  const picks = products.filter(product => product.slug !== current && !product.deleted).slice(0, 4);
  if (!picks.length) return null;
  const [{ locale }, testMode, skus] = await Promise.all([
    getCopy(),
    hasTestCheckoutSession(),
    Promise.all(picks.map(product => getSaleSkus(product.familyKey))),
  ]);
  const ar = locale === 'ar';
  return (
    <section className="store-related-products shop-related-products" aria-labelledby="related-title">
      <h2 id="related-title">{ar ? 'ممكن يناسبك كمان' : 'You may also like'}</h2>
      <RelatedProductSlider key={current} ar={ar} count={picks.length}>
        {picks.map((product, index) => (
          <CatalogCard key={product.slug} product={product} designs={designsForProduct(product)}
            skus={skus[index]} ar={ar} testMode={testMode} related />
        ))}
      </RelatedProductSlider>
    </section>
  );
}
