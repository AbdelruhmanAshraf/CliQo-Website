alter table public.smart_items
  add column if not exists production_stocked_at timestamptz;

-- Batches already received under the former workflow already increased stock.
-- Mark them so a retry cannot count them twice.
update public.smart_items
set production_stocked_at = coalesce(production_planned_at, created_at)
where production_batch_id is not null
  and state = 'ready'
  and production_stocked_at is null;

alter table public.product_skus
  add column if not exists low_stock_badge_enabled boolean not null default true,
  add column if not exists low_stock_badge_threshold integer not null default 3
    check (low_stock_badge_threshold between 1 and 50);

notify pgrst, 'reload schema';
