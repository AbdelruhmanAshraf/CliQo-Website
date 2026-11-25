"use client";
import { useCopy } from '@/i18n/client';


import { useState } from "react";
import { LuCheck, LuPlus } from "react-icons/lu";
import { useCart, type CustomDesign } from "./cart-provider";

export function CartAddButton({ skuId, slug, name, priceEgp, choices, customDesign, optionValues, variant }: { skuId: string; slug: string; name: string; priceEgp: number; choices: string[]; optionValues?: Record<string, string>; customDesign?: CustomDesign; variant?: "compact" }) {
  const tr = useCopy();

  const { addItem, items, ready } = useCart();
  const [added, setAdded] = useState(false);
  function add() {
    addItem({ skuId, slug, name, unitPriceEgp: priceEgp, choices, customDesign, optionValues });
    setAdded(true);
  }
  if (variant === "compact") {
    const inCart = items.some(item => item.skuId === skuId && !item.customDesign);
    const label = inCart ? tr("اتضافت للسلة ✓") : tr("أضف للسلة");
    return <button className="shop-card-add" type="button" disabled={!ready || inCart} onClick={add} aria-label={`${label} · ${name}`} title={label} aria-live="polite">
      {inCart ? <LuCheck aria-hidden="true" /> : <LuPlus aria-hidden="true" />}
    </button>;
  }
  return <button className="button button-primary add-to-cart" type="button" disabled={!ready} onClick={add} aria-live="polite">{added ? tr("اتضافت للسلة ✓") : customDesign ? tr("أضف التصميم للسلة") : tr("أضف للسلة")}<span>←</span></button>;
}
