'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export function RelatedProductSlider({ children, ar, count }: { children: ReactNode; ar: boolean; count: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ index: 0, canGoBack: false, canGoForward: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = Math.max(0, el.scrollWidth - el.clientWidth);
      const offset = Math.abs(el.scrollLeft);
      const canGoBack = offset > 2;
      const canGoForward = offset < max - 2;
      const viewport = el.getBoundingClientRect();
      const edge = ar ? viewport.right : viewport.left;
      let closestIndex = 0;
      let closestDistance = Infinity;
      Array.from(el.children).forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(edge - (ar ? rect.right : rect.left));
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });
      const index = canGoBack && !canGoForward ? count - 1 : closestIndex;
      setPosition(current => current.index === index && current.canGoBack === canGoBack && current.canGoForward === canGoForward
        ? current : { index, canGoBack, canGoForward });
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [ar, count]);

  function goTo(index: number) {
    const el = track.current;
    const card = el?.children.item(index);
    if (!el || !card) return;
    const viewport = el.getBoundingClientRect();
    const target = card.getBoundingClientRect();
    const padding = parseFloat(getComputedStyle(el).scrollPaddingInlineStart) || 0;
    const left = ar ? target.right - viewport.right + padding : target.left - viewport.left - padding;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    el.scrollBy({ left, behavior });
  }

  const { index, canGoBack, canGoForward } = position;
  const scrollable = canGoBack || canGoForward;
  const Previous = ar ? LuChevronRight : LuChevronLeft;
  const Next = ar ? LuChevronLeft : LuChevronRight;
  const number = new Intl.NumberFormat(ar ? 'ar-EG' : 'en');

  return (
    <>
      <div ref={track} id="related-products-track" className="shop-related-track" role="group" tabIndex={scrollable ? 0 : undefined}
        aria-label={ar ? 'منتجات مقترحة' : 'Related products'}
        onKeyDown={event => {
          if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          const forward = ar ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
          if (forward ? canGoForward : canGoBack) {
            event.preventDefault();
            goTo(index + (forward ? 1 : -1));
          }
        }}>
        {children}
      </div>
      {scrollable && (
        <div className="shop-related-controls">
          <button type="button" disabled={!canGoBack} onClick={() => goTo(index - 1)} aria-controls="related-products-track"
            aria-label={ar ? 'المنتج السابق' : 'Previous product'}><Previous aria-hidden="true" /></button>
          <span dir="ltr">{number.format(index + 1)} / {number.format(count)}</span>
          <button type="button" disabled={!canGoForward} onClick={() => goTo(index + 1)} aria-controls="related-products-track"
            aria-label={ar ? 'المنتج التالي' : 'Next product'}><Next aria-hidden="true" /></button>
        </div>
      )}
    </>
  );
}
