-- The inventory page reads these badge settings through the authenticated
-- Supabase client. Catalog tables use column-level SELECT grants.
grant select (low_stock_badge_enabled, low_stock_badge_threshold)
  on public.product_skus to authenticated;

notify pgrst, 'reload schema';
