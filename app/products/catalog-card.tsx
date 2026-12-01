import Image from 'next/image';
import Link from 'next/link';
import { LuPlus, LuStar } from 'react-icons/lu';
import type { CatalogProduct } from '@/lib/catalog';
import type { CatalogDesign } from '@/lib/catalog-designs';
import type { SaleSku } from '@/lib/sale-skus';
import { CartAddButton } from '../cart-add-button';

export function CatalogCard({ product, designs, skus, ar, testMode = false, related = false }: {
  product: CatalogProduct;
  designs: CatalogDesign[];
  skus: SaleSku[];
  ar: boolean;
  testMode?: boolean;
  related?: boolean;
}) {
  const t = (arabic: string, english: string) => ar ? arabic : english;
  const design = designs[0];
  const family = ar ? product.name : product.nameEn;
  const designName = ar ? design?.nameAr : design?.nameEn;
  const title = related || design?.face === 'default' || designName === family
    ? family
    : designName?.startsWith('كارت') || designName?.endsWith('Card')
    ? designName
    : [family, designName].filter(Boolean).join(' · ');
  const image = design?.images[0]?.src ?? product.images[0];
  const saleEnded = Boolean(product.saleEndsAt && Date.parse(product.saleEndsAt) <= Date.now());
  const eligible = skus.filter(sku => {
    if (saleEnded || (sku.options.design ?? 'T0') !== 'T0') return false;
    if (related) return true;
    return !sku.options.face || designs.some(item => sku.options.face === item.face
      && (!product.hasNfcQr || !sku.options.variant || sku.options.variant === item.variant));
  });
  const price = eligible.reduce<number | undefined>((lowest, sku) => Math.min(lowest ?? sku.priceEgp, sku.priceEgp), undefined);
  const varied = eligible.some(sku => sku.priceEgp !== price);
  const compare = testMode ? null : product.compareAtMinor;
  const discount = compare && price !== undefined && compare > price * 100
    ? Math.floor((1 - price * 100 / compare) * 100 + 1e-9)
    : 0;
  const onlySku = !related && eligible.length === 1 ? eligible[0] : undefined;
  const skuDesign = onlySku && (designs.find(item => (!onlySku.options.face || item.face === onlySku.options.face)
    && (!onlySku.options.variant || item.variant === onlySku.options.variant)) ?? design);
  const number = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-EG');
  const format = (amount: number) => `${number.format(amount)} ${t('ج.م', 'EGP')}`;
  // A count for one finish would misrepresent a card containing several finishes.
  const lowStockSku = !testMode && eligible.length === 1
    && eligible[0].lowStockBadgeEnabled && eligible[0].available > 0
    && eligible[0].available <= eligible[0].lowStockBadgeThreshold ? eligible[0] : undefined;
  const stockMessage = lowStockSku?.available === 1 ? t('آخر قطعة', 'Last one')
    : lowStockSku ? t(`متبقي ${lowStockSku.available} فقط`, `Only ${lowStockSku.available} left`) : '';
  const href = `/products/${product.slug}${design && !related ? `?design=${encodeURIComponent(design.id)}` : ''}`;
  const Heading = related ? 'h3' : 'h2';

  return (
    <article className="shop-card">
      <Link className="shop-card-link" href={href}>
        <div className="shop-card-photo">
          {image && <Image src={image} alt="" fill sizes="(max-width: 700px) 48vw, (max-width: 1020px) 32vw, 24vw" unoptimized={image.startsWith('http')} />}
          {discount > 0 && <span className="shop-card-discount" dir="auto">{t(`خصم ${number.format(discount)}٪`, `${discount}% off`)}</span>}
          {stockMessage && <span className="shop-card-stock-badge">{stockMessage}</span>}
        </div>
        <div className="shop-card-body">
          <Heading>{title}</Heading>
          <span className="shop-card-rating"><LuStar aria-hidden="true" />{t('لا توجد تقييمات بعد', 'No reviews yet')}</span>
          <div className="shop-card-price">
            {price !== undefined ? (
              <>
                <strong>{varied && `${t('من', 'From')} `}{format(price)}</strong>
                {compare && compare > price * 100 && <del>{format(compare / 100)}</del>}
              </>
            ) : <span>{saleEnded ? t('انتهى العرض', 'Sale ended') : t('غير متاح للطلب حاليًا', 'Currently unavailable')}</span>}
          </div>
        </div>
      </Link>
      <div className="shop-card-actions">
        <span />
        {onlySku ? (
          <CartAddButton variant="compact" skuId={onlySku.id} slug={product.slug} name={onlySku.displayName} priceEgp={onlySku.priceEgp}
            choices={skuDesign ? [skuDesign.nameAr, onlySku.options.variant ?? skuDesign.variant, 'T0'] : ['T0']}
            optionValues={skuDesign ? { face: skuDesign.face, variant: skuDesign.variant, ...onlySku.options, design: 'T0' } : { ...onlySku.options, design: 'T0' }} />
        ) : price !== undefined && !related ? (
          <Link href={`${href}#choose-design`} className="shop-card-add" aria-label={t(`اختار نسخة ${title}`, `Choose a finish for ${title}`)}><LuPlus aria-hidden="true" /></Link>
        ) : null}
      </div>
    </article>
  );
}
