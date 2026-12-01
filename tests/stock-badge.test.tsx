import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { CartProvider } from "../app/cart-provider";
import { CatalogCard } from "../app/products/catalog-card";
import type { CatalogProduct } from "../lib/catalog";
import type { CatalogDesign } from "../lib/catalog-designs";
import type { SaleSku } from "../lib/sale-skus";
import messages from "../messages/en.json";

const product = { slug: "stand", name: "ستاند", nameEn: "Stand", images: [],
  hasNfcQr: true, saleEndsAt: null, compareAtMinor: null } as unknown as CatalogProduct;
const design = { id: "review", nameAr: "تقييم", nameEn: "Review", face: "review", variant: "white", images: [] } as unknown as CatalogDesign;
const sku: SaleSku = { id: "one", skuCode: "one", displayName: "Review", options: { face: "review", variant: "white", design: "T0" },
  priceEgp: 299, available: 1, lowStockBadgeEnabled: true, lowStockBadgeThreshold: 3 };

function card(skus: SaleSku[], options: { testMode?: boolean; related?: boolean } = {}) {
  return renderToStaticMarkup(<NextIntlClientProvider locale="en" timeZone="Africa/Cairo" messages={messages}><CartProvider>
    <CatalogCard product={product} designs={[design]} skus={skus} ar={false} {...options} />
  </CartProvider></NextIntlClientProvider>);
}

test("low-stock badge follows the owner setting and real threshold", () => {
  assert.match(card([sku]), /Last one/);
  assert.match(card([{ ...sku, available: 3 }]), /Only 3 left/);
  assert.doesNotMatch(card([{ ...sku, lowStockBadgeEnabled: false }]), /Last one|Only \d+ left/);
  assert.doesNotMatch(card([{ ...sku, available: 4 }]), /Last one|Only \d+ left/);
  assert.doesNotMatch(card([sku], { testMode: true }), /Last one|Only \d+ left/);
});

test("a related product with other variants does not imply the entire product is the last piece", () => {
  assert.doesNotMatch(card([sku, { ...sku, id: "two", available: 8 }], { related: true }), /Last one|Only \d+ left/);
});
