"use client";

import { useEffect, useState } from "react";

export function TestCheckoutInviteForm({ ar }: { ar: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    setToken(window.location.hash.slice(1));
  }, []);
  if (token === null) return null;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return <p>{ar ? "افتح رابط الاختبار الكامل من لوحة الأوردرات." : "Open the complete test link from the orders dashboard."}</p>;
  }
  return <form action="/test-checkout/redeem" method="post">
    <input type="hidden" name="token" value={token} />
    <button className="button button-primary" type="submit">{ar ? "افتح متجر الاختبار" : "Open the test store"}</button>
  </form>;
}
