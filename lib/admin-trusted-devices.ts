import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";

export const ADMIN_TRUSTED_DEVICE_COOKIE = "cliqo-admin-trusted-device";
const trustedDeviceLifetimeSeconds = 90 * 24 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function getCookieToken() {
  const token = (await cookies()).get(ADMIN_TRUSTED_DEVICE_COOKIE)?.value;
  return token && tokenPattern.test(token) ? token : null;
}

export async function hasTrustedAdminDevice(userId: string) {
  const token = await getCookieToken();
  if (!token) return false;

  const db = getDb();
  const result = await db.query<{ id: string }>(
    `select id::text
     from app_private.admin_trusted_devices
     where user_id = $1 and token_hash = $2 and expires_at > now()
     limit 1`,
    [userId, hashToken(token)],
  );
  const device = result.rows[0];
  if (!device) return false;

  await db.query(
    `update app_private.admin_trusted_devices
     set last_used_at = now()
     where id = $1::uuid and last_used_at < now() - interval '5 minutes'`,
    [device.id],
  );
  return true;
}

export type TrustedAdminDevice = {
  id: string;
  device_name: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  is_current: boolean;
};

export async function listTrustedAdminDevices(userId: string): Promise<TrustedAdminDevice[]> {
  const token = await getCookieToken();
  const result = await getDb().query<TrustedAdminDevice>(
    `select id::text, device_name, created_at::text, last_used_at::text, expires_at::text,
            (token_hash = $2) as is_current
     from app_private.admin_trusted_devices
     where user_id = $1 and expires_at > now()
     order by (token_hash = $2) desc, last_used_at desc`,
    [userId, token ? hashToken(token) : null],
  );
  return result.rows;
}

export async function trustCurrentAdminDevice(deviceName: string) {
  const normalizedName = deviceName.trim().replace(/\s+/g, " ");
  if (normalizedName.length < 1 || normalizedName.length > 80) {
    throw new Error("اكتب اسمًا للجهاز من 1 إلى 80 حرفًا.");
  }

  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || typeof userId !== "string" || (auth.claims as Record<string, unknown>).aal !== "aal2") {
    throw new Error("يجب تأكيد رمز MFA قبل توثيق الجهاز.");
  }

  const db = getDb();
  const staffResult = await db.query(
    "select 1 from public.staff_members where user_id = $1 and is_active",
    [userId],
  );
  if (!staffResult.rowCount) throw new Error("الحساب غير مصرح له بلوحة الإدارة.");

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const previousToken = await getCookieToken();

  await db.query("delete from app_private.admin_trusted_devices where expires_at <= now() and user_id = $1", [userId]);
  if (previousToken) {
    await db.query(
      "delete from app_private.admin_trusted_devices where user_id = $1 and token_hash = $2",
      [userId, hashToken(previousToken)],
    );
  }
  const activeCount = await db.query<{ count: number }>(
    "select count(*)::int as count from app_private.admin_trusted_devices where user_id = $1 and expires_at > now()",
    [userId],
  );
  if ((activeCount.rows[0]?.count ?? 0) >= 10) {
    throw new Error("وصلت للحد الأقصى: 10 أجهزة موثوقة. ألغِ الثقة عن جهاز قديم أولًا.");
  }

  await db.query(
    `insert into app_private.admin_trusted_devices(user_id, device_name, token_hash, expires_at)
     values ($1, $2, $3, now() + interval '90 days')`,
    [userId, normalizedName, tokenHash],
  );

  (await cookies()).set(ADMIN_TRUSTED_DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/cliqo-control",
    maxAge: trustedDeviceLifetimeSeconds,
  });
}
