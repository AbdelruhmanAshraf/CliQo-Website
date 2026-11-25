create table app_private.test_checkout_invites (
  created_by uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null
);

alter table app_private.test_checkout_invites enable row level security;
revoke all on table app_private.test_checkout_invites from public, anon, authenticated;
