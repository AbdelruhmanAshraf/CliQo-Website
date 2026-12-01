-- The owner may open manual COD while policy and support setup is pending.
-- Keep those readiness flags truthful and retain payment, shipping and email gates.
alter table app_private.checkout_config
  drop constraint checkout_sales_requires_release_gates_check,
  add constraint checkout_sales_requires_release_gates_check
    check (not sales_enabled or (
      carrier_name is not null and shipping_minor is not null
      and (cod_enabled or (card_enabled and carrier_integration_ready))
      and transactional_email_ready and transactional_email_fingerprint is not null
    ));
