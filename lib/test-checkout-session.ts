import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getCheckoutUser } from "./checkout-user";
import { getDb } from "./db";

export const testCheckoutCookie = "cliqo-test-checkout";
export const testCheckoutLifetime = 4 * 60 * 60;
const sessionPattern = /^(\d{10})\.([A-Za-z0-9_-]{43})$/;

export function testCheckoutEnabled() {
  return process.env.CLIQO_ENABLE_TEST_CHECKOUT === "true"
    && (process.env.CLIQO_ORDER_ACCESS_SECRET?.length ?? 0) >= 32;
}

function signature(expiration: number) {
  return createHmac("sha256", process.env.CLIQO_ORDER_ACCESS_SECRET ?? "")
    .update(`cliqo-private-test-checkout:v1:${expiration}`).digest("base64url");
}

export function createTestCheckoutCookie() {
  if (!testCheckoutEnabled()) throw new Error("Test checkout is disabled");
  const expiration = Math.floor(Date.now() / 1000) + testCheckoutLifetime;
  return `${expiration}.${signature(expiration)}`;
}

export async function hasTestCheckoutSession() {
  if (!testCheckoutEnabled()) return false;
  const store = await cookies();
  const match = store.get(testCheckoutCookie)?.value.match(sessionPattern);
  if (!match) return false;
  const expiration = Number(match[1]);
  if (expiration <= Math.floor(Date.now() / 1000)) return false;
  if (!timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(expiration)))) return false;
  const user = await getCheckoutUser();
  if (!user || user.aal !== "aal2") return false;
  const result = await getDb().query(
    "select 1 from public.staff_members where user_id=$1 and is_active and role='owner'", [user.id],
  );
  return Boolean(result.rowCount);
}
