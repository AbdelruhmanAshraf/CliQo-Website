create or replace function app_private.enqueue_order_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
  v_event_key text;
begin
  if new.email_snapshot is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_event_type := 'order_received';
    v_event_key := 'received:' || new.id::text;
  elsif new.buyer_user_id is not null and new.payment_method = 'cod' then
    if new.state = old.state or new.state::text not in ('shipped','out_for_delivery','delivered','cancelled','returned') then
      return new;
    end if;
    v_event_type := 'order_update';
    v_event_key := 'stage:' || new.id::text || ':' || new.state::text;
  elsif new.state is distinct from old.state
     or new.payment_state is distinct from old.payment_state then
    v_event_type := 'order_update';
    v_event_key := 'update:' || new.id::text || ':' || txid_current()::text || ':' ||
      new.state::text || ':' || new.payment_state::text;
  else
    return new;
  end if;

  insert into app_private.email_outbox (
    order_id, recipient, event_type, event_key, email_locale, payload
  ) values (
    new.id,
    new.email_snapshot,
    v_event_type,
    v_event_key,
    new.email_locale,
    jsonb_build_object(
      'reference', new.order_reference,
      'customer_name', new.customer_name_snapshot,
      'state', new.state::text,
      'payment_state', new.payment_state::text,
      'payment_method', new.payment_method::text,
      'subtotal_minor', new.subtotal_minor,
      'shipping_minor', new.shipping_minor,
      'total_minor', new.total_minor
    )
  ) on conflict (event_key) do nothing;

  return new;
end;
$$;
