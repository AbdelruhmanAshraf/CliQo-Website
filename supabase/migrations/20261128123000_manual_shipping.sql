alter table public.orders add column shipment_tracking_number text
  check (shipment_tracking_number is null or char_length(shipment_tracking_number) between 1 and 80);

alter table app_private.checkout_config
  drop constraint checkout_cod_requires_carrier_check,
  drop constraint checkout_sales_requires_release_gates_check,
  add constraint checkout_cod_requires_carrier_check
    check (not cod_enabled or (carrier_name is not null and shipping_minor is not null)),
  add constraint checkout_sales_requires_release_gates_check
    check (not sales_enabled or (
      carrier_name is not null and shipping_minor is not null
      and (cod_enabled or (card_enabled and carrier_integration_ready))
      and policies_approved and support_channel_ready
      and transactional_email_ready and transactional_email_fingerprint is not null
    ));
