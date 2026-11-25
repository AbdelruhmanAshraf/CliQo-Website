import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCopy } from "@/i18n/server";
import { testCheckoutEnabled } from "@/lib/test-checkout-session";
import { TestCheckoutInviteForm } from "./invite-form";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function TestCheckoutPage({ searchParams }: { searchParams: Promise<{ invalid?: string }> }) {
  if (!testCheckoutEnabled()) notFound();
  const [{ locale }, { invalid }] = await Promise.all([getCopy(), searchParams]);
  const ar = locale === "ar";
  return <main className="container" style={{ maxWidth: 640, margin: "48px auto", padding: "0 20px" }}>
    <h1>{ar ? "متجر كليكو للاختبار" : "CliQo test store"}</h1>
    <p>{ar ? "جرّب الطلب كضيف من غير دفع أو شحن فعلي." : "Test checkout as a guest without payment or delivery."}</p>
    {invalid
      ? <p role="alert">{ar ? "الرابط غير صالح أو اتستخدم. طلّع رابط جديد من لوحة الأوردرات." : "This link expired or was used. Generate a new one from the orders dashboard."}</p>
      : <TestCheckoutInviteForm ar={ar} />}
  </main>;
}
