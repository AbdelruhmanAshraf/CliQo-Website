create table app_private.admin_trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > created_at)
);

create index admin_trusted_devices_user_expiry_idx
  on app_private.admin_trusted_devices (user_id, expires_at);

revoke all on app_private.admin_trusted_devices from public, anon, authenticated;
