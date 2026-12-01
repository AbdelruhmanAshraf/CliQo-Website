alter type public.order_state add value if not exists 'out_for_delivery' after 'shipped';
