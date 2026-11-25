import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";

const inviteLifetimeMinutes = 10;
const hashInvite = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createTestCheckoutInvite(ownerId: string) {
  const token = randomBytes(32).toString("base64url");
  await getDb().query(
    `insert into app_private.test_checkout_invites(created_by, token_hash, expires_at)
     values ($1, $2, now() + $3::integer * interval '1 minute')
     on conflict (created_by) do update set token_hash=excluded.token_hash, expires_at=excluded.expires_at`,
    [ownerId, hashInvite(token), inviteLifetimeMinutes],
  );
  return token;
}

export async function redeemTestCheckoutInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const { rowCount } = await getDb().query(
    `delete from app_private.test_checkout_invites i
     where i.token_hash=$1 and i.expires_at>now()
     and exists (
       select 1 from app_private.checkout_config
       where id and not sales_enabled and not cod_enabled and not card_enabled
       for share
     )
     and exists (
       select 1 from public.staff_members s
       where s.user_id=i.created_by and s.role='owner' and s.is_active
     )`,
    [hashInvite(token)],
  );
  return rowCount === 1;
}
