import { NextResponse } from "next/server";
import { redeemTestCheckoutInvite } from "@/lib/test-checkout-invite";
import { createTestCheckoutCookie, testCheckoutCookie, testCheckoutEnabled, testCheckoutLifetime } from "@/lib/test-checkout-session";

export async function POST(request: Request) {
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.url).origin;
  if (request.headers.get("origin") !== origin) return new Response(null, { status: 403 });
  if (!testCheckoutEnabled()) return new Response(null, { status: 404 });
  const form = await request.formData();
  const token = form.get("token");
  if (typeof token !== "string" || !await redeemTestCheckoutInvite(token)) {
    return NextResponse.redirect(new URL("/test-checkout?invalid=1", origin), 303);
  }
  const response = NextResponse.redirect(new URL("/products", origin), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(testCheckoutCookie, createTestCheckoutCookie(), {
    path: "/", httpOnly: true, sameSite: "lax",
    secure: origin.startsWith("https:"), maxAge: testCheckoutLifetime,
  });
  return response;
}
